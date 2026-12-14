import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { auftragZusammenfassen, auftraegeOrdnen, statusAktualisieren } from "../leifui/src/auftraege-regeln.mjs";
import { auftraegeLaden, auftragLesen, auftragMarkieren } from "../leifui/src/auftraege.mjs";

test("Aufträge: Markdown parsen, ordnen und Status aktualisieren", () => {
  const md = "# Änderungswunsch\n\nWunsch: Knopf größer machen\n\nQuelle: http://localhost\n- Selektor: `button.save`\n\nBild: .leifui/auftraege/1.png";
  const a1 = auftragZusammenfassen("2026-12-13T10", md, null);
  const a2 = auftragZusammenfassen("2026-12-13T11", "Wunsch: Farbe dunkler", { erledigt: true, notiz: "angepasst" });
  assert.equal(a1.wunsch, "Knopf größer machen");
  assert.equal(a1.selektor, "button.save");
  assert.equal(a1.status, "offen");
  assert.equal(a2.status, "erledigt");

  const geordnet = auftraegeOrdnen([a2, a1]);
  assert.deepEqual(geordnet.map((x) => x.id), ["2026-12-13T10", "2026-12-13T11"]);
  assert.equal(auftraegeOrdnen([a2, a1], { nurOffen: true }).length, 1);

  const st = statusAktualisieren({}, "2026-12-13T10.md", { erledigt: true, notiz: "ok" });
  assert.equal(st["2026-12-13T10"].erledigt, true);
});

test("Aufträge: Dateisystem-Postfach laden, lesen und abhaken", async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "leifui-auftraege-"));
  try {
    const dir = path.join(tmp, ".leifui", "auftraege");
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "a1.md"), "Wunsch: Abstand 16 px\n- Selektor: `main > p`");
    await writeFile(path.join(dir, "a2.md"), "Wunsch: Kontrast erhöhen\n- Selektor: `button.ok`");

    let liste = await auftraegeLaden(tmp);
    assert.equal(liste.length, 2);
    assert.equal(liste[0].id, "a2");

    const eins = await auftragLesen("a1", tmp);
    assert.equal(eins.wunsch, "Abstand 16 px");

    await auftragMarkieren("a2", { erledigt: true, notiz: "Farbe #111" }, tmp);
    const offen = await auftraegeLaden(tmp, { nurOffen: true });
    assert.deepEqual(offen.map((x) => x.id), ["a1"]);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});
