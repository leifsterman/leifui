// LeifUI Visual Replay – reine Logik: eigenständige Neo-Brutalismus-HTML-Zeitleiste (replay.html)
// mit Screenshot-Filmstreifen, Klickpfad, ARIA-Vorschau und 1-Klick-Fix-Prompts für KI-Agenten.

const esc = (s) => String(s ?? "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#39;");

/** Erzeugt einen konkreten Copy-Paste-Fix-Prompt für Claude Code, Codex oder Gemini CLI. */
export function fixPromptFuerBefund(befund, { url = "" } = {}) {
  const stellen = (befund?.stellen || []).map((s) => `${s.text ? `„${s.text}“` : s.selektor || "?"}${s.ort ? ` (${s.ort})` : ""}`).slice(0, 4);
  const z = [
    `Behebe in der Oberfläche folgenden Befund [${befund?.schwere || "mittel"} / ${befund?.art || "ui"}]:`,
    `Problem: ${befund?.text || "Unbekannt"}`,
    ...(url ? [`Seite: ${url}`] : []),
    ...(stellen.length ? [`Stellen: ${stellen.join(", ")}`] : []),
    ...(befund?.vorschlag ? [`Ziel/Vorschlag: ${befund.vorschlag}`] : []),
    "Prüfe die Änderung danach mit `leifui pruefen` und bestätige das Ergebnis.",
  ];
  return z.join("\n");
}

/** Erzeugt ein eigenständiges, XSS-sicheres HTML-Replay aus dem Erkunder-Ergebnis. */
export function replayHtml(ergebnis, { titel = "LeifUI Erkunder-Replay" } = {}) {
  const bs = ergebnis?.bildschirme || [];
  const schritte = ergebnis?.schritte || [];
  const befunde = ergebnis?.befunde || [];
  const sackgassen = ergebnis?.graph?.sackgassen || [];

  const karten = bs.map((b, i) => {
    const pfad = (b.weg || []).map((w) => w.text || w.rolle || "?").join(" → ") || "Start";
    const imgName = b.bild ? String(b.bild).split(/[\\/]/).pop() : "";
    const ariaText = b.aria || "";
    return `<article class="karte">
      <div class="kopf"><span class="nr">#${i + 1}</span><b>${esc(b.titel || b.url || "Bildschirm")}</b></div>
      <div class="meta">${esc(b.url || "")}</div>
      <div class="pfad">Pfad: ${esc(pfad)} · ${(b.steuerelemente || []).length} Elemente</div>
      ${imgName ? `<img src="${esc(imgName)}" alt="Bildschirm ${i + 1}" loading="lazy">` : ""}
      ${ariaText ? `<details><summary>ARIA-Snapshot (${ariaText.split("\n").length} Zeilen)</summary><pre>${esc(ariaText)}</pre></details>` : ""}
    </article>`;
  }).join("\n");

  const befundListe = befunde.map((b, i) => {
    const prompt = fixPromptFuerBefund(b, { url: ergebnis?.start || "" });
    return `<li class="befund ${esc(b.schwere || "mittel")}">
      <div><b>[${esc(b.schwere || "mittel")}] ${esc(b.art || "")}</b>: ${esc(b.text || "")}</div>
      ${b.vorschlag ? `<div class="vor">→ ${esc(b.vorschlag)}</div>` : ""}
      <button type="button" class="kopieren" data-idx="${i}">Fix-Prompt kopieren</button>
      <textarea class="sr" id="fp-${i}" hidden>${esc(prompt)}</textarea>
    </li>`;
  }).join("\n");

  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titel)}</title>
<style>
:root{--papier:#fff8e7;--tinte:#111;--gelb:#ffd93d;--rosa:#ff99c8;--blau:#6bc5ff;--gruen:#7ee081;--rot:#ff5c5c;--rand:3px solid var(--tinte);--schatten:4px 4px 0 var(--tinte)}
*{box-sizing:border-box}
body{margin:0;background:var(--papier);color:var(--tinte);font:15px/1.45 system-ui,-apple-system,sans-serif;padding:20px}
header{background:var(--gelb);border:var(--rand);box-shadow:var(--schatten);padding:14px 18px;margin-bottom:20px;display:flex;flex-wrap:wrap;gap:12px;align-items:center}
header h1{margin:0;font-size:22px}
.stats{display:flex;gap:10px;flex-wrap:wrap;margin-left:auto}
.pill{background:#fff;border:var(--rand);padding:4px 10px;font-weight:700}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:16px;margin-bottom:24px}
.karte{background:#fff;border:var(--rand);box-shadow:var(--schatten);padding:12px;display:flex;flex-direction:column;gap:8px}
.kopf{display:flex;gap:8px;align-items:center}.nr{background:var(--tinte);color:var(--gelb);padding:2px 7px;font-weight:800}
.meta,.pfad{font-size:13px;word-break:break-word}
.karte img{width:100%;height:auto;border:var(--rand);background:#eee}
pre{background:var(--tinte);color:#d7ffd9;padding:8px;font:12px/1.35 ui-monospace,Consolas,monospace;overflow:auto;max-height:220px;margin:6px 0 0}
ul.befunde{list-style:none;padding:0;margin:0;display:grid;gap:10px}
.befund{background:#fff;border:var(--rand);box-shadow:var(--schatten);padding:12px;display:grid;gap:6px}
.befund.hoch{border-left:10px solid var(--rot)}
.befund.mittel{border-left:10px solid var(--gelb)}
button.kopieren{justify-self:start;background:var(--rosa);border:var(--rand);box-shadow:3px 3px 0 var(--tinte);padding:6px 12px;font-weight:700;cursor:pointer;min-height:44px}
</style>
</head>
<body>
<header>
  <h1>${esc(titel)}</h1>
  <div class="stats">
    <span class="pill">${bs.length} Bildschirme</span>
    <span class="pill">${schritte.length} Schritte</span>
    <span class="pill">${sackgassen.length} Sackgassen</span>
    <span class="pill">${befunde.length} Befunde</span>
  </div>
</header>
<h2>Befunde &amp; 1-Klick-Fix-Prompts</h2>
<ul class="befunde">${befundListe || '<li class="befund">Keine Befunde gefunden.</li>'}</ul>
<h2 style="margin-top:24px">Bildschirme &amp; Klickpfad</h2>
<section class="grid">${karten}</section>
<script>
document.querySelectorAll("button.kopieren").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const txt = document.getElementById("fp-" + btn.dataset.idx)?.value || "";
    try { await navigator.clipboard.writeText(txt); btn.textContent = "Kopiert!"; setTimeout(() => { btn.textContent = "Fix-Prompt kopieren"; }, 1800); }
    catch { btn.textContent = "Bitte manuell kopieren"; }
  });
});
</script>
</body>
</html>`;
}
