// LeifUI Datenschutz- und Geheimnisprüfung (Baustein I3): reine Logik für lokale Prüfung & PR-CI.

const VERBOTENE_DATEIEN = [
  { re: /\.(png|jpe?g|webp|gif|sqlite|db)$/i, grund: "Binärbild oder Datenbank (keine Screenshots oder lokale DBs ins Repo)" },
  { re: /(^|\/)(\.env(\..+)?|auth\.json|credentials\.json|[^/]+\.(pem|key|p12|pfx))$/i, grund: "Anmeldedaten oder Schlüsseldatei" },
];

const TEXT_MUSTER = [
  { id: "secret-sk", re: /\bsk-[a-zA-Z0-9]{16,}\b/, grund: "API-Schlüssel (sk-…)" },
  { id: "secret-gh", re: /\b(?:gh[op]_[a-zA-Z0-9]{16,}|github_pat_[a-zA-Z0-9_]{20,})\b/, grund: "GitHub-Token" },
  { id: "secret-google", re: /\bAIza[0-9A-Za-z\-_]{30,}\b/, grund: "Google-API-Schlüssel" },
  { id: "secret-aws", re: /\bAKIA[0-9A-Z]{16}\b/, grund: "AWS-Access-Key" },
  { id: "secret-privkey", re: /BEGIN [A-Z ]*PRIVATE KEY/, grund: "Privater Schlüsselblock" },
  { id: "pfad-win", re: /[A-Za-z]:\\Users\\(?!<user>|User\\?[<"]|beispiel)[A-Za-z0-9._-]+\\/i, grund: "Persönlicher Windows-Benutzerpfad" },
  { id: "pfad-unix", re: /(?:^|[\s"'`(])(?:\/Users|\/home)\/(?!<user>|runner|beispiel|user\b|lena\b)[a-zA-Z0-9._-]+\//, grund: "Persönlicher Unix-Benutzerpfad" },
  { id: "privat-mail", re: /(?:@gmail\.|@web\.|@gmx\.|leiflauffer)/i, grund: "Persönliche E-Mail oder privater Paketbezeichner" },
];

/** Prüft einen relativen Dateipfad gegen unerlaubte Binär-, Bild- und Schlüsseldateien. */
export function pfadPruefen(relPfad) {
  const norm = String(relPfad || "").replace(/\\/g, "/");
  const treffer = [];
  for (const r of VERBOTENE_DATEIEN) {
    if (r.re.test(norm)) treffer.push({ pfad: norm, zeile: 0, art: "datei", grund: r.grund });
  }
  return treffer;
}

/** Prüft den Textinhalt einer Datei zeilenweise auf Secrets, private Pfade und E-Mails. */
export function textPruefen(relPfad, inhalt = "") {
  const norm = String(relPfad || "").replace(/\\/g, "/");
  // Die eigene Musterdefinition nicht als Fund melden.
  if (norm.endsWith("src/datenschutz-regeln.mjs")) return [];
  const treffer = [];
  const zeilen = String(inhalt || "").split(/\r?\n/);
  for (let i = 0; i < zeilen.length; i++) {
    const z = zeilen[i];
    for (const m of TEXT_MUSTER) {
      if (m.re.test(z)) {
        treffer.push({ pfad: norm, zeile: i + 1, art: m.id, grund: m.grund });
      }
    }
  }
  return treffer;
}

/** Fasst Treffer als Ergebnis und Markdown-Bericht zusammen. */
export function datenschutzBericht(treffer = []) {
  const liste = [...(treffer || [])];
  const bestanden = liste.length === 0;
  const z = [
    "# LeifUI Datenschutz-Prüfung",
    "",
    bestanden ? "Bestanden: 0 verdächtige Dateien, Pfade oder Schlüssel gefunden." : `Fehlgeschlagen: ${liste.length} Fund(e):`,
  ];
  if (!bestanden) {
    z.push("");
    for (const t of liste) z.push(`- \`${t.pfad}${t.zeile ? `:${t.zeile}` : ""}\` (${t.art}): ${t.grund}`);
  }
  return { bestanden, anzahl: liste.length, treffer: liste, md: z.join("\n") };
}
