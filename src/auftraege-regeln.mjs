// LeifUI Auftrags-Postfach (reine Logik): Klick-Wünsche aus leifui ui zusammenfassen, ordnen und abhaken.

/** Extrahiert Kerndaten aus einer .leifui/auftraege/*.md Datei samt Status. */
export function auftragZusammenfassen(id, markdown = "", statusEintrag = null) {
  const zeile = (re) => String(markdown || "").match(re)?.[1]?.trim() || "";
  return {
    id,
    wunsch: zeile(/^Wunsch:\s*(.+)$/m) || "(kein Text)",
    quelle: zeile(/^Quelle:\s*(.+)$/m),
    selektor: zeile(/^- Selektor:\s*`?([^`\r\n]+)`?$/m),
    bild: zeile(/^Bild:\s*(.+)$/m),
    status: statusEintrag?.erledigt ? "erledigt" : "offen",
    notiz: statusEintrag?.notiz || "",
    erledigtAm: statusEintrag?.zeit || null,
  };
}

/** Sortiert Aufträge (offen vor erledigt, neueste ID zuerst) und filtert optional nur offene. */
export function auftraegeOrdnen(liste = [], { nurOffen = false } = {}) {
  const gefiltert = nurOffen ? liste.filter((a) => a.status === "offen") : [...liste];
  return gefiltert.sort((a, b) => {
    if (a.status !== b.status) return a.status === "offen" ? -1 : 1;
    return String(b.id).localeCompare(String(a.id));
  });
}

/** Aktualisiert die Status-Map unveränderlich für einen Auftrag. */
export function statusAktualisieren(statusMap = {}, id, { erledigt = true, notiz = "", zeit = new Date().toISOString() } = {}) {
  const cleanId = String(id || "").replace(/\.md$/i, "").trim();
  if (!cleanId) throw new Error("Auftrags-ID fehlt.");
  return {
    ...(statusMap || {}),
    [cleanId]: { erledigt: Boolean(erledigt), notiz: String(notiz || "").trim(), zeit },
  };
}
