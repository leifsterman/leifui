// LeifUI Baustein E – Menschliche Paarurteile erfassen, Stabilität messen, für Lernschicht exportieren (reine Logik).

/** Fügt ein geprüftes Paarurteil zur Liste hinzu (unveränderlich, gibt neues Array zurück). */
export function urteilEintragen(liste = [], { sieger, verlierer, gleich = false, ziel = "", geraet = "handy", grund = "", zeit = new Date().toISOString() } = {}) {
  const a = String(sieger || "").trim();
  const b = String(verlierer || "").trim();
  if (!a || !b) throw new Error("Sieger und Verlierer dürfen nicht leer sein.");
  if (a === b) throw new Error("Sieger und Verlierer müssen zwei verschiedene Varianten sein.");
  const eintrag = {
    id: (liste?.length || 0) + 1,
    zeit,
    sieger: a,
    verlierer: b,
    gleich: Boolean(gleich),
    ziel: String(ziel || "").trim(),
    geraet: String(geraet || "handy").trim(),
    grund: String(grund || "").trim(),
  };
  return [...(liste || []), eintrag];
}

/** Berechnet Umfang, eindeutige Paare, Wiederholungen und menschliche Selbststabilität. */
export function urteileStatistik(liste = []) {
  const map = new Map();
  for (const e of liste) {
    const key = [e.sieger, e.verlierer].sort().join("||");
    const arr = map.get(key) || [];
    arr.push(e);
    map.set(key, arr);
  }
  let wiederholt = 0, stabil = 0;
  for (const arr of map.values()) {
    if (arr.length < 2) continue;
    wiederholt++;
    const erster = arr[0].gleich ? "gleich" : arr[0].sieger;
    if (arr.every((x) => (x.gleich ? "gleich" : x.sieger) === erster)) stabil++;
  }
  return {
    gesamt: liste.length,
    eindeutigePaare: map.size,
    wiederholt,
    stabil,
    stabilitaet: wiederholt ? stabil / wiederholt : null,
  };
}

/** Filtert stabile Paare mit eindeutigem Sieger (ohne „gleich“ und ohne widersprüchliche Wiederholung) für leifui trainieren. */
export function stabilePaare(liste = [], { ziel = null } = {}) {
  const gefiltert = ziel ? liste.filter((e) => !e.ziel || e.ziel === ziel) : liste;
  const map = new Map();
  for (const e of gefiltert) {
    const key = [e.sieger, e.verlierer].sort().join("||");
    const arr = map.get(key) || [];
    arr.push(e);
    map.set(key, arr);
  }
  const aus = [];
  for (const arr of map.values()) {
    if (arr.some((x) => x.gleich)) continue;
    const gewinner = new Set(arr.map((x) => x.sieger));
    if (gewinner.size !== 1) continue;
    const letzter = arr.at(-1);
    aus.push({ id: letzter.id, sieger: letzter.sieger, verlierer: letzter.verlierer, ziel: letzter.ziel });
  }
  return aus;
}
