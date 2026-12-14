// LeifUI Vergleich: frei zugängliche Web-Apps (ohne Anmeldung), an denen dieselben Kernaufgaben gemessen
// werden wie im eigenen Katalog. Jede App beschreibt nur Wege (wie ein Kenner die Aufgabe am kürzesten löst)
// und ein Erfolgskriterium; gemessen wird mit dem Bedien-Rekorder (bedienung-browser.mjs).
//
// Aufnahme-Regeln für eine App:
// - ohne Konto und ohne Anmeldung nutzbar (keine Zugangsdaten im Werkzeug),
// - die Aufgabe ist dort eine Kernfunktion (kein Umweg über Einstellungen),
// - Wege nutzen nur, was ein Mensch sieht (Rollen, Beschriftungen), keine versteckten Kürzel.
// Die Oberfläche wird auf Deutsch geöffnet (locale de-DE); Beschriftungen in den Wegen sind deshalb deutsch.

/** Kernaufgaben, die mehrere Apps gemeinsam haben. Gleiche ids wie im Leifplanner-Katalog. */
export const VERGLEICH_AUFGABEN = {
  "aufgabe-anlegen": { ziel: "Eine Aufgabe „Milch kaufen“ für heute anlegen", erfolg: "Offene Aufgabe „Milch kaufen“ in der Liste für heute", haeufigkeit: "taeglich", kritisch: true },
  "aufgabe-abhaken": { ziel: "Die Aufgabe „Mathe lernen“ als erledigt markieren", erfolg: "„Mathe lernen“ ist erledigt", haeufigkeit: "taeglich", kritisch: true },
};

// Super Productivity verliert Zeichen, wenn sofort nach dem Öffnen der Eingabe getippt wird; die
// Vorbereitung (nicht gemessen) wartet deshalb kurz.
const spAnlegen = async (page, titel) => {
  await page.getByRole("button", { name: "Neue Aufgabe hinzufügen" }).click();
  await page.waitForTimeout(500);
  await page.keyboard.type(titel, { delay: 40 });
  await page.keyboard.press("Enter");
  await page.locator("task").filter({ hasText: titel }).first().waitFor();
  await page.keyboard.press("Escape");
};

export const VERGLEICH_APPS = [
  {
    id: "super-productivity",
    name: "Super Productivity",
    url: "https://app.super-productivity.com/",
    hosts: ["app.super-productivity.com"],
    art: "Aufgabenplaner, quelloffen, speichert lokal, ohne Konto",
    bereit: (page) => page.getByRole("button", { name: "Neue Aufgabe hinzufügen" }).waitFor({ timeout: 20000 }),
    aufgaben: {
      "aufgabe-anlegen": {
        hinweis: "startet in der Ansicht „Heute“ und plant neue Aufgaben dort ohne Zusatz für heute ein",
        wege: {
          ideal: async (r, page) => {
            await r.tippe(page.getByRole("button", { name: "Neue Aufgabe hinzufügen" }));
            await r.eingeben(page.locator("textarea").first(), "Milch kaufen");
            await r.taste("Enter");
          },
        },
        erfolg: async (page) => (await page.locator("task:not(.isDone)").filter({ hasText: "Milch kaufen" }).count()) > 0,
      },
      "aufgabe-abhaken": {
        vorbereiten: (page) => spAnlegen(page, "Mathe lernen"),
        wege: {
          ideal: async (r, page) => {
            await r.tippe(page.locator("task").filter({ hasText: "Mathe lernen" }).first().getByRole("checkbox", { name: /erledigt/ }));
          },
        },
        erfolg: async (page) => (await page.locator("task.isDone").filter({ hasText: "Mathe lernen" }).count()) > 0,
      },
    },
  },
  {
    id: "todomvc-react",
    name: "TodoMVC (React)",
    url: "https://todomvc.com/examples/react/dist/",
    hosts: ["todomvc.com"],
    art: "Referenz-Aufgabenliste, auf das Nötigste reduziert",
    bereit: (page) => page.locator(".new-todo").waitFor({ timeout: 20000 }),
    aufgaben: {
      "aufgabe-anlegen": {
        hinweis: "kennt kein Datum, „für heute“ ist dort nicht abbildbar",
        wege: {
          ideal: async (r, page) => {
            await r.eingeben(page.locator(".new-todo"), "Milch kaufen");
            await r.taste("Enter");
          },
        },
        erfolg: async (page) => (await page.locator(".todo-list li:not(.completed)").filter({ hasText: "Milch kaufen" }).count()) > 0,
      },
      "aufgabe-abhaken": {
        vorbereiten: async (page) => {
          await page.locator(".new-todo").fill("Mathe lernen");
          await page.locator(".new-todo").press("Enter");
          await page.locator(".new-todo").blur();
        },
        wege: {
          ideal: async (r, page) => {
            await r.tippe(page.locator(".todo-list li").filter({ hasText: "Mathe lernen" }).locator(".toggle"));
          },
        },
        erfolg: async (page) => (await page.locator(".todo-list li.completed").filter({ hasText: "Mathe lernen" }).count()) > 0,
      },
    },
  },
];

/** Alle Hosts, die für einen Vergleichslauf erreichbar sein müssen (für Netz-Freigaben). */
export const vergleichHosts = (apps = VERGLEICH_APPS) => [...new Set(apps.flatMap((a) => a.hosts))];
