import test from "node:test";
import assert from "node:assert/strict";
import { paarungen, bradleyTerry, rangliste, hinweiseJeVariante, rennenBericht, rennenGalerieHtml, achsenProfil, komponentenAnzahl, schweizerPaarungen } from "../src/varianten-regeln.mjs";
import { rennen } from "../src/varianten.mjs";

test("Varianten: Bradley-Terry gewichtet Stärke der Gegner bei unvollständigen Paarungen", () => {
  // 0 schlägt 1, 1 schlägt 2, 2 schlägt 3 – obwohl 1 und 2 je 50 % Quote haben, steht 1 klar vor 2
  const erg = [
    { a: 0, b: 1, urteil: "erste" },
    { a: 1, b: 2, urteil: "erste" },
    { a: 2, b: 3, urteil: "erste" },
  ];
  const bt = bradleyTerry(4, erg);
  assert.ok(bt[0] > bt[1] && bt[1] > bt[2] && bt[2] > bt[3], `erwartet absteigend, bekommen ${bt}`);
  const r = rangliste(["top", "gut", "mittel", "schwach"], erg);
  assert.deepEqual(r.map((x) => x.name), ["top", "gut", "mittel", "schwach"]);
});

test("Varianten: Paarungen – alle gegen alle bis 6, sonst begrenzter Grad, wiederholbar", () => {
  assert.equal(paarungen(5).length, 10);
  const p = paarungen(12, { gegner: 4 }); const grad = Array(12).fill(0); for (const [a, b] of p) { grad[a]++; grad[b]++; }
  assert.ok(grad.every((g) => g <= 4) && Math.min(...grad) >= 2); assert.deepEqual(p, paarungen(12, { gegner: 4 }));
  assert.ok(p.every(([a, b]) => a !== b));
});

test("Varianten: Rangliste", () => {
  const r = rangliste(["a", "b", "c"], [{ a: 0, b: 1, urteil: "erste" }, { a: 0, b: 2, urteil: "erste" }, { a: 1, b: 2, urteil: "zweite" }]);
  assert.deepEqual(r.map((x) => x.name), ["a", "c", "b"]); assert.equal(r[0].quote, 1);
  const g = rangliste(["a", "b"], [{ a: 0, b: 1, urteil: "unsicher" }]); assert.equal(g[0].quote, 0.5); assert.equal(g[0].unsicher, 1);
});

test("Varianten: Hinweise werden der richtigen Variante zugeordnet und entdoppelt", () => {
  const h = (bild, stelle) => ({ bild, stelle, problem: "p", vorschlag: "v" });
  const m = hinweiseJeVariante(["x", "y"], [{ a: 0, b: 1, l1: { hinweise: [h("A", "oben"), h("B", "unten")] }, l2: { hinweise: [h("A", "unten"), h("B", "oben")] } }]);
  assert.equal(m.get("x").length, 1); assert.equal(m.get("x")[0].stelle, "oben"); assert.equal(m.get("y")[0].stelle, "unten");
  assert.match(rennenBericht(rangliste(["x", "y"], []), m, { ziel: "z", paare: 1 }), /Varianten-Rennen/);
});

test("Varianten: Teillauf wertet ungespielte Varianten als null und sortiert sie nach hinten", () => {
  const erg = [
    { a: 0, b: 1, urteil: "erste" },
    { a: 1, b: 2, urteil: "erste" },
  ];
  // Indizes 3 und 4 haben 0 Spiele und dürfen weder Stärke 100 noch Platz 1 bekommen.
  const bt = bradleyTerry(5, erg);
  assert.equal(bt[3], null);
  assert.equal(bt[4], null);
  assert.ok(bt[0] > bt[1] && bt[1] > bt[2]);

  const r = rangliste(["sieger", "mitte", "verlierer", "ungespieltA", "ungespieltB"], erg);
  assert.deepEqual(r.slice(0, 3).map((x) => x.name), ["sieger", "mitte", "verlierer"]);
  assert.deepEqual(r.slice(3).map((x) => x.staerke), [null, null]);

  const bericht = rennenBericht(r, new Map(), { ziel: "adhs", paare: 10, gespielt: 2, abgebrochenGrund: "Limit erreicht" });
  assert.match(bericht, /Teillauf \(2 von 10 Paarungen geprüft – Limit erreicht\)/);
  assert.match(bericht, /\| 4 \| ungespieltA \| – \| ungeprüft \|/);
});

test("Varianten: rennenGalerieHtml bettet Base64-Bilder ein, escaped HTML und baut Lightbox", () => {
  const r = rangliste(["<script>x</script>", "sauber"], [{ a: 0, b: 1, urteil: "zweite" }]);
  const hinweise = new Map([["sauber", [{ stelle: "<b>CTA</b>", problem: "klein", vorschlag: "48px" }]]]);
  const bilder = new Map([["sauber", "data:image/png;base64,AAAA"]]);
  const html = rennenGalerieHtml(r, hinweise, bilder, { ziel: "ADHS-Fokus", paare: 1 });
  assert.match(html, /data:image\/png;base64,AAAA/);
  assert.doesNotMatch(html, /<script>x<\/script>/);
  assert.match(html, /&lt;script&gt;x&lt;\/script&gt;/);
  assert.match(html, /id="lb"/);
  assert.match(html, /ArrowRight/);
});

test("Varianten: rennen bricht bei Quota-Fehler sauber ab und setzt per bereits fort", async () => {
  const vars = ["v1", "v2", "v3", "v4"].map((name) => ({ name, bild: `${name}.png` }));
  let aufrufe = 0;
  const teil = await rennen(vars, {
    parallel: 1,
    rubrikName: "rubrik",
    vergleicher: async () => {
      aufrufe++;
      if (aufrufe === 1) return { urteil: "erste", l1: { sieger: "A", hinweise: [] }, l2: { sieger: "B", hinweise: [] } };
      throw new Error("claude Fehler: You've hit your limit");
    },
  });
  assert.equal(aufrufe, 2); // sofort abgebrochen statt alle 6 Paare zu verfeuern
  assert.match(teil.abgebrochenGrund, /hit your limit/);
  assert.equal(teil.gespielt, 1);
  assert.equal(teil.paare, 6);

  let fortAufrufe = 0;
  const komplett = await rennen(vars, {
    parallel: 2,
    rubrikName: "rubrik",
    bereits: teil.ergebnisse,
    vergleicher: async () => {
      fortAufrufe++;
      return { urteil: "erste", l1: { sieger: "A", hinweise: [] }, l2: { sieger: "B", hinweise: [] } };
    },
  });
  assert.equal(fortAufrufe, 5); // 1 Paar bereits erledigt, 5 verbleibend
  assert.equal(komplett.gespielt, 6);
  assert.equal(komplett.abgebrochenGrund, null);
});

test("Varianten: Achsen-Profil, Komponenten, Schweizer-Rennen und Anbieter-Fallback", async () => {
  const erg = [
    {
      a: 0, b: 1, urteil: "erste",
      l1: { sieger: "A", hinweise: [], kriterien: [{ id: "aufgeraeumt", besser: "A" }, { id: "charakter", besser: "B" }] },
      l2: { sieger: "B", hinweise: [], kriterien: [{ id: "aufgeraeumt", besser: "B" }, { id: "charakter", besser: "A" }] },
    },
  ];
  const ac = achsenProfil(["ruhig", "verspielt"], erg);
  assert.equal(ac.get("ruhig").ruhe, 100);
  assert.equal(ac.get("ruhig").charakter, 0);
  assert.equal(ac.get("verspielt").charakter, 100);

  assert.equal(komponentenAnzahl(4, [{ a: 0, b: 1 }, { a: 2, b: 3 }]), 2);
  assert.equal(komponentenAnzahl(4, [{ a: 0, b: 1 }, { a: 1, b: 2 }, { a: 2, b: 3 }]), 1);

  const r1 = schweizerPaarungen(6, []);
  assert.equal(r1.length, 3);
  const r2 = schweizerPaarungen(6, [{ a: 0, b: 1, urteil: "erste" }, { a: 2, b: 3, urteil: "zweite" }]);
  assert.ok(r2.length >= 2);
  assert.ok(!r2.some(([a, b]) => (a === 0 && b === 1) || (a === 2 && b === 3)));

  // Fallback von claude (Limit) -> codex
  const vars = ["v1", "v2", "v3"].map((name) => ({ name, bild: `${name}.png` }));
  const anbieterSeen = [];
  const fb = await rennen(vars, {
    parallel: 1,
    anbieter: "claude,codex",
    ohneGeschmack: true,
    kern: "Kartenstapel",
    vergleicher: async (_a, _b, opt) => {
      anbieterSeen.push(opt.anbieter);
      if (opt.anbieter === "claude") throw new Error("claude Fehler: You've hit your limit");
      return { urteil: "erste", l1: { sieger: "A", hinweise: [], kriterien: [] }, l2: { sieger: "B", hinweise: [], kriterien: [] } };
    },
  });
  assert.ok(anbieterSeen.includes("claude") && anbieterSeen.includes("codex"));
  assert.equal(fb.gespielt, 3);
  assert.equal(fb.abgebrochenGrund, null);
  assert.deepEqual(fb.genutzteAnbieter, ["codex"]);

  // Schweizer-Modus reduziert Aufrufe planmäßig
  const vars8 = Array.from({ length: 8 }, (_, i) => ({ name: `d${i}`, bild: `d${i}.png` }));
  const sw = await rennen(vars8, {
    parallel: 2,
    schweizer: true,
    runden: 2,
    ohneGeschmack: true,
    zielprofil: "ultra-minimal",
    vergleicher: async () => ({ urteil: "erste", l1: { sieger: "A", hinweise: [] }, l2: { sieger: "B", hinweise: [] } }),
  });
  assert.equal(sw.gespielt, 8);
  assert.match(sw.profilBiasHinweis, /aufgeraeumt/);

  const gal = rennenGalerieHtml(fb.rang, fb.hinweise, new Map(), { ziel: "Test", paare: 3, kern: ["Kartenstapel"] });
  assert.match(gal, /data-sort="charakter"/);
  assert.match(gal, /Kartenstapel/);
});
