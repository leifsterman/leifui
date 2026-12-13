// LeifUI Bedienbarkeit – Rekorder für Playwright: bedient eine Seite über Koordinaten wie ein Daumen
// und schreibt jede Aktion ins Protokoll (Ort, Ziel, Wirkung). Die Kennzahlen rechnet bedienung-regeln.mjs.
//
//   import { bedienRekorder, kontextFuer } from "leifui/src/bedienung-browser.mjs";
//   const r = await bedienRekorder(page, { geraet: "handy" });
//   await r.tippe(page.getByRole("button", { name: "Neue Aufgabe" }));
//   await r.eingeben(page.getByLabel("Titel"), "Milch kaufen");
//   await r.taste("Enter");
//   const k = r.kennzahlen();          // Taps, Daumenweg, Umgreifen, KLM …
//
// Wichtig: Der Rekorder scrollt nie heimlich. Liegt ein Ziel außerhalb des Bildschirms, wischt er sichtbar
// dorthin und zählt den Weg als Scrollen. Getippt wird der daumennächste sichere Punkt des Ziels (tapPunkt).
import { kennzahlen, geraetMm, kontextFuer, tapPunkt } from "./bedienung-regeln.mjs";

export { kontextFuer };

// Läuft in der Seite: Zähler für DOM-Änderungen und eine Signatur der sichtbaren Bedienelemente.
const SEITEN_HELFER = () => {
  if (window.__leifuiBed) return;
  const st = { mut: 0 };
  new MutationObserver((l) => { st.mut += l.length; }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  const sichtbar = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && s.visibility !== "hidden" && s.display !== "none"; };
  const name = (e) => (e.getAttribute("aria-label") || e.innerText || e.value || e.title || e.getAttribute("placeholder") || "").trim().replace(/\s+/g, " ").slice(0, 60);
  window.__leifuiBed = {
    st,
    signatur: () => [...document.querySelectorAll('a[href],button,input,select,textarea,[role="button"],[role="tab"],[role="menuitem"],[role="checkbox"],[contenteditable="true"]')]
      .filter(sichtbar).slice(0, 80).map((e) => `${e.tagName}:${name(e)}`),
    zielAn: (x, y) => {
      let e = document.elementFromPoint(x, y);
      const bedien = e?.closest?.('a[href],button,input,select,textarea,label,[role="button"],[role="tab"],[role="menuitem"],[role="checkbox"],[tabindex]');
      e = bedien || e;
      if (!e) return null;
      const r = e.getBoundingClientRect();
      return { name: name(e), rolle: e.getAttribute("role") || e.tagName.toLowerCase(), w: Math.round(r.width), h: Math.round(r.height), bedienbar: Boolean(bedien) };
    },
  };
};

/** Jaccard-Ähnlichkeit zweier Signaturen (0 = ganz anders, 1 = gleich). */
export function aehnlichkeit(a = [], b = []) {
  const A = new Set(a), B = new Set(b);
  const schnitt = [...A].filter((x) => B.has(x)).length;
  const vereinigt = new Set([...A, ...B]).size;
  return vereinigt ? schnitt / vereinigt : 1;
}

/** Anteil der Bedienelemente nach der Aktion, die vorher nicht da waren (z. B. ein Blatt öffnet sich über der Seite). */
export function neuAnteil(vorher = [], nachher = []) {
  if (!nachher.length) return 0;
  const A = new Set(vorher);
  return nachher.filter((x) => !A.has(x)).length / nachher.length;
}

/** Wirkung einer Aktion aus Zustand vorher/nachher: ansicht (neue Seite, Ansicht, Blatt oder Schritt), aenderung, keine. */
export function wirkungAus(vorher, nachher, { schwelle = 0.5, neuSchwelle = 0.3 } = {}) {
  if (vorher.url !== nachher.url) return "ansicht";
  if (aehnlichkeit(vorher.signatur, nachher.signatur) < schwelle) return "ansicht";
  if (neuAnteil(vorher.signatur, nachher.signatur) >= neuSchwelle) return "ansicht";
  if (nachher.mut > vorher.mut || (nachher.fokus ?? "") !== (vorher.fokus ?? "")) return "aenderung";
  return "keine";
}

/**
 * Rekorder für eine offene Seite.
 * @param {import("@playwright/test").Page} page
 * @param {object} o
 * @param {string|object} [o.geraet]  Gerät aus GERAETE_MM (Viewport sollte passen, siehe kontextFuer)
 * @param {"rechts"|"links"} [o.hand]
 * @param {number} [o.warteMs]  Wartezeit nach jeder Aktion, bis Animationen und Netz ruhen
 */
export async function bedienRekorder(page, { geraet = "handy", hand = "rechts", warteMs = 350 } = {}) {
  const g = geraetMm(geraet);
  const vp = page.viewportSize();
  if (vp && (vp.width !== g.breitePx || vp.height !== g.hoehePx)) {
    throw new Error(`Viewport ${vp.width}×${vp.height} passt nicht zu Gerät „${g.id}“ (${g.breitePx}×${g.hoehePx}). Kontext mit kontextFuer("${g.id}") anlegen.`);
  }
  const protokoll = [];
  const start = Date.now();
  await page.addInitScript(SEITEN_HELFER);
  await page.evaluate(SEITEN_HELFER);
  const helfer = async () => { await page.evaluate(SEITEN_HELFER).catch(() => {}); };
  const zustand = async () => {
    await helfer();
    const z = await page.evaluate(() => {
      const f = document.activeElement;
      return { mut: window.__leifuiBed.st.mut, signatur: window.__leifuiBed.signatur(), fokus: f && f !== document.body ? `${f.tagName}#${f.id}:${f.getAttribute("aria-label") || f.name || ""}` : "" };
    }).catch(() => ({ mut: 0, signatur: [], fokus: "" }));
    return { ...z, url: page.url() };
  };
  const ruhen = async () => { await page.waitForLoadState("domcontentloaded").catch(() => {}); await page.waitForTimeout(warteMs); };
  const touch = Boolean(await page.evaluate(() => "ontouchstart" in window || navigator.maxTouchPoints > 0).catch(() => false));
  const notiere = (a) => { protokoll.push({ ...a, zeit: Date.now() - start }); return a; };

  /** Bringt ein Ziel sichtbar in den Bildschirm; dabei nötiges Wischen wird als Scrollen protokolliert. */
  async function sichtbarMachen(locator) {
    // Wie ein Mensch: warten, bis das Ziel erscheint (Animationen, spät gerenderte Leisten).
    await locator.waitFor({ state: "visible", timeout: 5000 }).catch(() => {});
    let box = await locator.boundingBox();
    if (!box) throw new Error("Ziel ist nicht sichtbar (keine Fläche).");
    const hoehe = g.hoehePx;
    if (box.y >= 0 && box.y + box.height <= hoehe) return box;
    const vorherY = box.y;
    await locator.scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    box = await locator.boundingBox();
    notiere({ typ: "scroll", dy: Math.round(vorherY - box.y), wirkung: "aenderung", grund: "Ziel außerhalb des Bildschirms" });
    return box;
  }

  async function tippeAuf(x, y, name = null) {
    const vorher = await zustand();
    const ziel = await page.evaluate(([px, py]) => window.__leifuiBed.zielAn(px, py), [x, y]).catch(() => null);
    if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
    await ruhen();
    const nachher = await zustand();
    return notiere({ typ: "tap", x: Math.round(x), y: Math.round(y), ziel: { ...(ziel || {}), name: name || ziel?.name || "" }, wirkung: wirkungAus(vorher, nachher) });
  }

  const api = {
    geraet: g,
    protokoll: () => protokoll.map((a) => ({ ...a })),
    /** Tippt auf ein Ziel (Locator) oder einen Punkt { x, y } in CSS-px. */
    async tippe(ziel, { name = null } = {}) {
      if (ziel && typeof ziel.boundingBox === "function") {
        const box = await sichtbarMachen(ziel);
        const p = tapPunkt(box, g, hand);
        return tippeAuf(p.x, p.y, name);
      }
      if (!(Number.isFinite(ziel?.x) && Number.isFinite(ziel?.y))) throw new Error("tippe: Locator oder { x, y } angeben.");
      return tippeAuf(ziel.x, ziel.y, name);
    },
    /** Schreibt Text in ein Feld. Getippt wird nur, wenn das Feld noch nicht den Fokus hat (wie ein Mensch). */
    async eingeben(feld, text) {
      const hatFokus = await feld.evaluate((e) => e === document.activeElement).catch(() => false);
      if (!hatFokus) await api.tippe(feld);
      const vorher = await zustand();
      await page.keyboard.type(String(text));
      await ruhen();
      return notiere({ typ: "eingabe", text: String(text), zeichen: String(text).length, wirkung: wirkungAus(vorher, await zustand()) });
    },
    /** Eine Taste der Bildschirmtastatur (z. B. Enter). */
    async taste(name) {
      const vorher = await zustand();
      await page.keyboard.press(name);
      await ruhen();
      return notiere({ typ: "taste", taste: name, wirkung: wirkungAus(vorher, await zustand()) });
    },
    /** Wischt um dy CSS-px (positiv = nach unten weiterlesen). */
    async wische(dy) {
      const vorher = await zustand();
      await page.mouse.move(g.breitePx / 2, g.hoehePx / 2);
      await page.mouse.wheel(0, dy);
      await ruhen();
      return notiere({ typ: "scroll", dy: Math.round(dy), wirkung: wirkungAus(vorher, await zustand()) });
    },
    /** Zurück-Geste bzw. Systemtaste. */
    async zurueck() {
      const vorher = await zustand();
      await page.goBack().catch(() => {});
      await ruhen();
      return notiere({ typ: "zurueck", wirkung: wirkungAus(vorher, await zustand()) });
    },
    /** Kennzahlen des bisherigen Protokolls. */
    kennzahlen(o = {}) { return kennzahlen(protokoll, { geraet: g, hand, ...o }); },
  };
  return api;
}
