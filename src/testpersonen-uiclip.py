#!/usr/bin/env python3
"""LeifUI Live-Tester – trainiertes Qualitätsmodell UIClip (Wu u. a., UIST 2024, MIT-Lizenz).

Bewertet Bildschirmfotos mit einem auf 2,3 Mio. Oberflächen trainierten CLIP-Modell:
- qualitaet: 0–1, Wahrscheinlichkeit für „gut gestaltet“ statt „schlecht gestaltet“ bei gleicher Beschreibung
  (Bewertungsverfahren wie im Modell-Steckbrief, Fenster über das ganze Bild gemittelt).
- tipps: Designfehler, zu denen das Bild deutlich besser passt als zu „schlecht gestaltet“ allein
  (vereinfacht nach der Tipp-Anwendung im Paper; nur als Hinweis).

Aufruf (vom Node-Teil testpersonen-modell.mjs):
  python testpersonen-uiclip.py auftrag.json   →  JSON auf stdout
auftrag.json: [{"bild": "pfad.png", "beschreibung": "kurzer englischer Text"}]
Läuft auf der CPU (auf Wunsch CUDA, wenn LEIFUI_GERAET=cuda gesetzt ist). Lädt beim ersten Mal
biglab/uiclip_jitteredwebsites-2-224-paraphrased (≈ 605 MB) und den CLIP-Prozessor in den Hugging-Face-Cache.
"""
import json
import os
import sys

import torch
from PIL import Image
from transformers import CLIPModel, CLIPProcessor

MODELL = "biglab/uiclip_jitteredwebsites-2-224-paraphrased"
PROZESSOR = "openai/clip-vit-base-patch32"
GROESSE = 224
SKALA = 100
GERAET = os.environ.get("LEIFUI_GERAET", "cpu")

# Fehlerarten, wie sie in den künstlich verschlechterten Trainingsbildern vorkommen (englisch, weil das Modell englisch ist).
FEHLER = {
    "bad text contrast": "schwacher Textkontrast",
    "text too small": "zu kleine Schrift",
    "bad alignment": "schlechte Ausrichtung",
    "cluttered layout": "überladenes Layout",
    "inconsistent spacing": "uneinheitliche Abstände",
    "too many colors": "zu viele Farben",
    "overlapping elements": "überlappende Elemente",
    "poor visual hierarchy": "unklare visuelle Hierarchie",
    "too much empty space": "zu viel leerer Raum",
    "inconsistent button styles": "uneinheitliche Knöpfe",
}


def merkmale(x):
    """transformers ≥ 5 liefert ein Objekt statt eines Tensors; die projizierten Merkmale stehen in pooler_output."""
    if isinstance(x, torch.Tensor):
        return x
    for name in ("image_embeds", "text_embeds", "pooler_output"):
        wert = getattr(x, name, None)
        if wert is not None:
            return wert
    raise TypeError(f"unbekannte Modellausgabe: {type(x).__name__}")


def vorskalieren(bild):
    v = bild.width / bild.height
    return bild.resize((int(v * GROESSE), GROESSE)) if v > 1 else bild.resize((GROESSE, int(GROESSE / v)))


def fenster(bild):
    """Quadratische Fenster über die lange Seite, wie im Modell-Steckbrief."""
    bild = vorskalieren(bild)
    b, h = bild.size
    q, lang = min(b, h), max(b, h)
    anzahl = max(1, -(-lang // q))
    schritt = (lang - q) / (anzahl - 1) if anzahl > 1 else 0
    aus = []
    for i in range(anzahl):
        o = int(round(i * schritt))
        aus.append(bild.crop((0, o, q, o + q)) if h > b else bild.crop((o, 0, o + q, q)))
    return aus


def main():
    auftrag = json.load(open(sys.argv[1], encoding="utf-8"))
    modell = CLIPModel.from_pretrained(MODELL).eval().to(GERAET)
    prozessor = CLIPProcessor.from_pretrained(PROZESSOR)

    def texte(liste):
        e = prozessor(text=liste, return_tensors="pt", padding=True, truncation=True).to(GERAET)
        with torch.no_grad():
            t = merkmale(modell.get_text_features(**e))
        return t / t.norm(dim=-1, keepdim=True)

    ergebnis = []
    for a in auftrag:
        try:
            teile = fenster(Image.open(a["bild"]).convert("RGB"))
            e = prozessor(images=teile, return_tensors="pt").to(GERAET)
            with torch.no_grad():
                bild = merkmale(modell.get_image_features(**e)).mean(dim=0, keepdim=True)
            bild = bild / bild.norm(dim=-1, keepdim=True)
            d = a.get("beschreibung") or "app screen"
            gut, schlecht = texte([f"ui screenshot. well-designed. {d}", f"ui screenshot. poor design. {d}"])
            q = (SKALA * torch.stack([bild[0] @ gut, bild[0] @ schlecht])).softmax(dim=0)[0].item()
            basis = (bild[0] @ schlecht).item()
            fehler = texte([f"ui screenshot. poor design. {f}. {d}" for f in FEHLER])
            werte = (fehler @ bild[0]).tolist()
            tipps = sorted(({"fehler": FEHLER[f], "wert": round((w - basis) * SKALA, 2)} for f, w in zip(FEHLER, werte)), key=lambda x: -x["wert"])
            ergebnis.append({"bild": a["bild"], "qualitaet": round(q, 3), "tipps": [t for t in tipps if t["wert"] > 0][:3]})
        except Exception as fehler:  # ein kaputtes Bild soll den Rest nicht aufhalten
            ergebnis.append({"bild": a.get("bild"), "fehler": str(fehler)})
    json.dump(ergebnis, sys.stdout, ensure_ascii=False)


if __name__ == "__main__":
    main()
