// LeifUI Live-Tester – Schutz vor hängenden Läufen. Stürzt eine Seite in Chromium ab („Page crashed“),
// bleiben offene Playwright-Aufrufe anderer Seiten oft für immer hängen, und der Tester endete erst am
// äußeren Zeitlimit. Der Wächter meldet den ersten Absturz sofort; Aufträge laufen mit eigenem Zeitlimit.

/** Lässt `versprechen` höchstens `ms` laufen; danach Fehler mit `text`. ms ≤ 0 oder fehlend: ohne Limit. */
export function mitZeitlimit(versprechen, ms, text = `Zeitlimit ${Math.round(ms / 1000)} s überschritten`) {
  if (!(ms > 0)) return Promise.resolve(versprechen);
  let uhr;
  const ablauf = new Promise((_, nein) => { uhr = setTimeout(() => nein(new Error(text)), ms); });
  return Promise.race([versprechen, ablauf]).finally(() => clearTimeout(uhr));
}

/** Aufräumen, das nie hängen darf (z. B. page.close() nach einem Absturz): Fehler und Zeitlimit werden geschluckt. */
export const sanftSchliessen = (f, ms = 5000) => mitZeitlimit(Promise.resolve().then(f), ms).catch(() => {});

/**
 * Wächter für einen Browser: beobachtet alle Seiten aller Kontexte (auch später angelegte) auf „crash“
 * und den Browser auf „disconnected“. `abbruch` wird beim ersten Absturz mit einer Fehlermeldung abgelehnt.
 */
export function absturzWaechter() {
  const abgestuerzt = [];
  let ablehnen, fertig = false;
  const abbruch = new Promise((_, nein) => { ablehnen = nein; });
  abbruch.catch(() => {}); // nur über rennen() ausgewertet
  const melden = (text) => {
    if (fertig) return;
    abgestuerzt.push(text);
    if (abgestuerzt.length === 1) ablehnen(new Error(text));
  };
  const seiteBeobachten = (page) => page.on("crash", () => {
    let url = ""; try { url = page.url(); } catch { /* Seite schon weg */ }
    melden(`Seite in Chromium abgestürzt (Page crashed)${url ? `: ${url}` : ""}`);
  });
  const kontextBeobachten = (kontext) => { kontext.on("page", seiteBeobachten); for (const p of kontext.pages?.() || []) seiteBeobachten(p); return kontext; };
  return {
    abgestuerzt,
    abbruch,
    /** Hängt sich an den Browser: jeder neue Kontext und jede neue Seite wird beobachtet. */
    beobachten(browser) {
      const neu = browser.newContext.bind(browser);
      browser.newContext = async (...a) => kontextBeobachten(await neu(...a));
      browser.on?.("disconnected", () => melden("Chromium wurde unerwartet beendet"));
      return browser;
    },
    /** Wie mitZeitlimit, bricht aber zusätzlich beim ersten Absturz sofort ab. */
    rennen(versprechen, ms, text) { return abgestuerzt.length ? abbruch : mitZeitlimit(Promise.race([versprechen, abbruch]), ms, text); },
    /** Vor dem regulären browser.close(): danach ist „disconnected“ kein Absturz mehr. */
    ende() { fertig = true; },
    get kaputt() { return abgestuerzt.length > 0; },
  };
}
