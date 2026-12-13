// Test-Hilfe für den LeifUI Live-Tester: echtes Playwright, aber jede Seite stürzt kurz nach dem Öffnen
// in Chromium ab (wie Duolingo, 12/2026). Einbinden mit LEIFPLANNER_PLAYWRIGHT_MODULE=<diese Datei>.
// LEIFUI_ABSTURZ_MS: Verzögerung bis zum Absturz (Standard 1500 ms).
// LEIFUI_ABSTURZ_HAENGT=1: danach antworten Seitenaufrufe nie mehr (so blieb der Tester bei Duolingo hängen).
import { chromium as echt } from "@playwright/test";

const verzoegerung = Number(process.env.LEIFUI_ABSTURZ_MS || 1500);
const haengt = process.env.LEIFUI_ABSTURZ_HAENGT === "1";
const nie = () => new Promise(() => {});
const HAENGENDE = ["evaluate", "screenshot", "waitForTimeout", "waitForLoadState", "goto", "close", "content", "setViewportSize"];
export const chromium = {
  async launch(optionen) {
    const browser = await echt.launch(optionen);
    const neu = browser.newContext.bind(browser);
    browser.newContext = async (...a) => {
      const kontext = await neu(...a);
      kontext.on("page", (page) => {
        if (haengt) page.once("crash", () => { for (const m of HAENGENDE) page[m] = nie; });
        setTimeout(() => { page.goto("chrome://crash").catch(() => {}); }, verzoegerung);
      });
      return kontext;
    };
    return browser;
  },
};
