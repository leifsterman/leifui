// LeifUI Designziel-Profile (TRAINING-KONZEPT.md, Baustein F) – reine Logik ohne Dateien und Netz.
// Unterstützt einzelne Profile („ultra-minimal“) und gewichtete Mischungen („ultra-minimal:0.7,verspielt:0.3“).

/** Parst eine Profilangabe wie „ultra-minimal“ oder „ultra-minimal:70,verspielt:30“ in [{ id, gewicht }]. */
export function zielAngabeParsen(angabe = "") {
  const teile = String(angabe || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!teile.length) return [];
  const roh = teile.map((t) => {
    const [idRaw, gewRaw] = t.split(":").map((x) => x.trim());
    const id = idRaw.toLowerCase();
    const g = gewRaw == null || gewRaw === "" ? 1 : Number(gewRaw.replace("%", ""));
    if (!id || !Number.isFinite(g) || g <= 0) throw new Error(`Ungültige Designziel-Angabe „${t}“.`);
    return { id, gewicht: g };
  });
  const summe = roh.reduce((s, x) => s + x.gewicht, 0);
  return roh.map((x) => ({ id: x.id, anteil: x.gewicht / summe }));
}

/** Mischt ein oder mehrere Profile anhand ihrer Anteile (Summe = 1) zu einem wirksamen Zielprofil. */
export function zielMischen(eintraege) {
  if (!eintraege?.length) throw new Error("Mindestens ein Designziel-Profil nötig.");
  const summe = eintraege.reduce((s, e) => s + (e.anteil ?? 1), 0);
  const norm = eintraege.map((e) => ({ profil: e.profil, anteil: (e.anteil ?? 1) / summe }));
  if (norm.length === 1) {
    const p = norm[0].profil;
    return { ...p, anteile: [{ id: p.id, anteil: 1 }], grenzen: { ...(p.grenzen || {}) }, rubrikGewichte: { ...(p.rubrikGewichte || {}) } };
  }
  const grenzenKeys = [...new Set(norm.flatMap((x) => Object.keys(x.profil.grenzen || {})))];
  const grenzen = {};
  for (const k of grenzenKeys) {
    let w = 0, a = 0;
    for (const x of norm) if (Number.isFinite(x.profil.grenzen?.[k])) { w += x.profil.grenzen[k] * x.anteil; a += x.anteil; }
    if (a > 0) grenzen[k] = k === "weissraumMin" ? Math.round((w / a) * 100) / 100 : Math.round(w / a);
  }
  const rubrikKeys = [...new Set(norm.flatMap((x) => Object.keys(x.profil.rubrikGewichte || {})))];
  const rubrikGewichte = {};
  for (const k of rubrikKeys) {
    let w = 0, a = 0;
    for (const x of norm) { const v = x.profil.rubrikGewichte?.[k]; if (Number.isFinite(v)) { w += v * x.anteil; a += x.anteil; } }
    if (a > 0) rubrikGewichte[k] = Math.round((w / a) * 100) / 100;
  }
  const stile = [...new Set(norm.flatMap((x) => x.profil.stile || []))];
  const beschr = norm.map((x) => `${Math.round(x.anteil * 100)} % ${x.profil.name} (${x.profil.beschreibung})`).join(" + ");
  const hinweis = norm.map((x) => x.profil.hinweis).filter(Boolean).join(" ");
  return {
    id: norm.map((x) => `${x.profil.id}:${Math.round(x.anteil * 100)}`).join("+"),
    name: norm.map((x) => `${Math.round(x.anteil * 100)} % ${x.profil.name}`).join(" + "),
    beschreibung: beschr,
    stile,
    grenzen,
    rubrikGewichte,
    hinweis,
    anteile: norm.map((x) => ({ id: x.profil.id, anteil: x.anteil })),
  };
}

/** Wendet die Gewichte und Hinweise eines Zielprofils auf eine geladene Rubrik an (gibt Kopie zurück). */
export function rubrikFuerZiel(rubrik, zielProfil) {
  if (!rubrik || !zielProfil) return rubrik;
  const gew = zielProfil.rubrikGewichte || {};
  const kriterien = (rubrik.kriterien || []).map((k) => ({
    ...k,
    gewicht: Number.isFinite(gew[k.id]) ? gew[k.id] : k.gewicht,
  }));
  return {
    ...rubrik,
    zielprofil: zielProfil.id,
    hinweis: zielProfil.hinweis || rubrik.hinweis || "",
    kriterien,
  };
}

/** Kompakte Textübersicht der verfügbaren Zielprofile für CLI und MCP. */
export function zieleFormatieren(profile) {
  const z = ["Verfügbare Designziel-Profile (Nutzung: --zielprofil <id> oder <id1>:70,<id2>:30)", ""];
  for (const p of profile) {
    const g = p.grenzen || {};
    z.push(`- ${p.id.padEnd(16)} ${p.name}: ${p.beschreibung}`);
    z.push(`  ${"".padEnd(16)} Handy ≤ ${g.maxElementeHandy ?? "?"} Elem. · Weißraum ≥ ${g.weissraumMin != null ? Math.round(g.weissraumMin * 100) + " %" : "?"} · Schrift ≥ ${g.schriftMinPx ?? "?"} px · Ziel ≥ ${g.zielMinPx ?? "?"} px · APCA ≥ Lc ${g.apcaLcMin ?? "?"}`);
  }
  return z.join("\n");
}
