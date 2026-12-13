// LeifUI Semantischer Layout-Diff (reine Logik, angelehnt an Visual-AI-Diffs ohne Pixelrauschen):
// Erkennt verschwundene, abgeschnittene, überlappende, geschrumpfte und deutlich verschobene Elemente.

function normalisieren(snap = {}) {
  const roh = snap?.steuerelemente || snap?.ziele || snap?.boxen || [];
  const vw = Number(snap?.vw) || 1280;
  const vh = Number(snap?.vh) || 800;
  const el = roh
    .filter((e) => e && Number.isFinite(Number(e.x)) && Number.isFinite(Number(e.y)) && Number(e.w) > 0 && Number(e.h) > 0)
    .map((e, i) => {
      const sel = String(e.selektor || e.rolle || e.tag || `el-${i}`).trim();
      const txt = String(e.text || e.name || "").replace(/\s+/g, " ").trim().slice(0, 40);
      return {
        key: `${sel}|${txt.toLowerCase()}`,
        label: txt ? `${sel} („${txt}“)` : sel,
        x: Math.round(Number(e.x)),
        y: Math.round(Number(e.y)),
        w: Math.round(Number(e.w)),
        h: Math.round(Number(e.h)),
      };
    });
  return { vw, vh, el };
}

function ueberlappt(a, b, minPx = 4) {
  const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return ox > minPx && oy > minPx;
}

/** Vergleicht zwei Layout-Snapshots semantisch und meldet strukturelle Regressionen. */
export function layoutDiff(vorherSnap, nachherSnap, { versatzSchwelle = 12, schrumpfFaktor = 0.75 } = {}) {
  const v = normalisieren(vorherSnap);
  const n = normalisieren(nachherSnap);
  const nachMap = new Map(n.el.map((e) => [e.key, e]));
  const vorMap = new Map(v.el.map((e) => [e.key, e]));
  const regresse = [];

  // Vorher bestehende Überlappungen nicht als neue Regression melden
  const altPaare = new Set();
  for (let i = 0; i < v.el.length; i++) {
    for (let j = i + 1; j < v.el.length; j++) {
      if (ueberlappt(v.el[i], v.el[j])) altPaare.add([v.el[i].key, v.el[j].key].sort().join("||"));
    }
  }

  for (const a of v.el) {
    const b = nachMap.get(a.key);
    if (!b) {
      regresse.push({ art: "verschwunden", schwere: "hoch", element: a.label, detail: `Element fehlt im neuen Stand (war ${a.w}×${a.h} bei ${a.x},${a.y}).` });
      continue;
    }
    if (b.w < a.w * schrumpfFaktor && b.w < 24 || b.h < a.h * schrumpfFaktor && b.h < 24) {
      regresse.push({ art: "geschrumpft", schwere: "mittel", element: a.label, detail: `Größe von ${a.w}×${a.h} auf ${b.w}×${b.h} px geschrumpft.` });
    }
    const dx = b.x - a.x, dy = b.y - a.y;
    if (Math.abs(dx) >= versatzSchwelle || Math.abs(dy) >= versatzSchwelle) {
      regresse.push({ art: "verschoben", schwere: "niedrig", element: a.label, detail: `Position um (${dx >= 0 ? "+" : ""}${dx}, ${dy >= 0 ? "+" : ""}${dy}) px verschoben.` });
    }
  }

  for (const b of n.el) {
    if (b.x < 0 || b.x + b.w > n.vw) {
      regresse.push({ art: "abgeschnitten", schwere: "hoch", element: b.label, detail: `Ragt aus Sichtfeld (x=${b.x}, rechts=${b.x + b.w} > ${n.vw} px).` });
    }
  }

  for (let i = 0; i < n.el.length; i++) {
    for (let j = i + 1; j < n.el.length; j++) {
      const a = n.el[i], b = n.el[j];
      if (a.key === b.key || !vorMap.has(a.key) || !vorMap.has(b.key)) continue;
      const pk = [a.key, b.key].sort().join("||");
      if (!altPaare.has(pk) && ueberlappt(a, b)) {
        regresse.push({ art: "ueberlappt", schwere: "hoch", element: `${a.label} ↔ ${b.label}`, detail: "Elemente überlappen sich neu um mehr als 4 px." });
      }
    }
  }

  const stat = {
    verschwunden: regresse.filter((r) => r.art === "verschwunden").length,
    abgeschnitten: regresse.filter((r) => r.art === "abgeschnitten").length,
    ueberlappt: regresse.filter((r) => r.art === "ueberlappt").length,
    geschrumpft: regresse.filter((r) => r.art === "geschrumpft").length,
    verschoben: regresse.filter((r) => r.art === "verschoben").length,
  };
  const hoch = regresse.some((r) => r.schwere === "hoch");
  return { bestanden: !hoch, verglichen: v.el.length, regresse, statistik: stat };
}

/** Markdown-Bericht für den semantischen Layout-Diff. */
export function layoutDiffBericht(diff, { vorherName = "vorher", nachherName = "nachher" } = {}) {
  const s = diff.statistik || {};
  const z = [
    `# LeifUI Semantischer Layout-Diff (${vorherName} → ${nachherName})`,
    "",
    `Stand: **${diff.bestanden ? "bestanden (keine schweren Layout-Brüche)" : "Regression erkannt"}** · ${diff.verglichen} Elemente verglichen`,
    `- Verschwunden: ${s.verschwunden || 0} · Abgeschnitten: ${s.abgeschnitten || 0} · Überlappt: ${s.ueberlappt || 0} · Geschrumpft: ${s.geschrumpft || 0} · Verschoben: ${s.verschoben || 0}`,
  ];
  if (diff.regresse.length) {
    z.push("", "| Schwere | Art | Element | Detail |", "|---|---|---|---|");
    for (const r of diff.regresse) z.push(`| ${r.schwere} | ${r.art} | ${r.element} | ${r.detail} |`);
  }
  return z.join("\n");
}
