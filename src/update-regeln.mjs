// LeifUI Baustein I4 – Versionsvergleich & Update-Hinweis (reine Logik, führt niemals fremden Code automatisch aus).

/** Parst Semver „v1.2.3“ oder „1.2.3“ in [major, minor, patch]. */
export function semverParsen(v = "") {
  const m = String(v || "").trim().match(/^v?(\d+)\.(\d+)\.(\d+)/i);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** Vergleicht zwei Semver-Versionen (-1 = a < b, 0 = gleich, 1 = a > b). */
export function semverVergleich(a, b) {
  const pa = semverParsen(a), pb = semverParsen(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 3; i++) {
    if (pa[i] < pb[i]) return -1;
    if (pa[i] > pb[i]) return 1;
  }
  return 0;
}

/** Formatiert das Update-Ergebnis samt sicherer manueller Aktualisierungsanleitung. */
export function updateStatus({ aktuell, neueste, url = "", hinweise = "" } = {}) {
  const cmp = semverVergleich(aktuell, neueste);
  const verfuegbar = cmp < 0;
  const text = verfuegbar
    ? `Neue Version ${neueste} verfügbar (installiert: ${aktuell}).`
    : `LeifUI ist aktuell (${aktuell}${neueste ? `, neueste Veröffentlichung: ${neueste}` : ""}).`;
  return {
    verfuegbar,
    aktuell,
    neueste: neueste || aktuell,
    url,
    hinweise: String(hinweise || "").slice(0, 600),
    text,
    befehl: verfuegbar ? "git pull && npm install" : "",
  };
}
