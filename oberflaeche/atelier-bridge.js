// LeifUI Atelier – Simulation im Entwurf: Seiten wechseln, Menüs, Auswahl, Abhaken, Einträge anlegen, Bereich wählen.
// Einziges Skript in einem Entwurf. Alles Klickbare steht als data-Angabe im HTML (ATELIER-KONZEPT.md, „Simulation“).
(() => {
  const eltern = window.parent !== window ? window.parent : null;
  const melden = (daten) => eltern?.postMessage(daten, "*");
  const alle = (s, w = document) => [...w.querySelectorAll(s)];
  const seiten = alle("[data-bildschirm]").map((e) => e.dataset.bildschirm);
  const verlauf = [];
  // Nur innerhalb des Entwurfs scrollen: scrollIntoView würde die Oberfläche außen herum mitbewegen.
  const hinscrollen = (e, mitte) => {
    for (let h = e.parentElement; h; h = h.parentElement) {
      const wurzel = h === document.documentElement || h === document.body;
      if (!wurzel && !(h.scrollHeight > h.clientHeight && /auto|scroll/.test(getComputedStyle(h).overflowY))) continue;
      const q = e.getBoundingClientRect(), r = wurzel ? { top: 0, bottom: innerHeight } : h.getBoundingClientRect();
      const weg = mitte ? (q.top + q.bottom - r.top - r.bottom) / 2 : q.bottom > r.bottom ? q.bottom - r.bottom : q.top < r.top ? q.top - r.top : 0;
      if (wurzel) { window.scrollBy(0, weg); break; }
      h.scrollTop += weg;
    }
  };
  let offen = [];
  let waehlen = false, marken = [], kasten = null, schild = null;

  // ---- Seiten
  const aktuelle = () => document.body.dataset.seite;
  function zeigeSeite(id, { merken = true } = {}) {
    if (!seiten.includes(id)) { hinweis("Diese Seite ist noch nicht entworfen."); melden({ typ: "atelier:fehlt", seite: id }); return; }
    if (merken && aktuelle() && aktuelle() !== id) verlauf.push(aktuelle());
    offen.slice().forEach(schliessen);
    document.body.dataset.seite = id;
    for (const e of alle("[data-bildschirm]")) e.hidden = e.dataset.bildschirm !== id;
    for (const e of alle("[data-geh]")) { if (e.dataset.geh === id) e.setAttribute("aria-current", "page"); else e.removeAttribute("aria-current"); }
    window.scrollTo(0, 0);
    markenZeichnen();
    melden({ typ: "atelier:seite", seite: id, zurueck: verlauf.length > 0 });
  }
  function zurueck() { const z = verlauf.pop(); if (z) zeigeSeite(z, { merken: false }); }

  // ---- Blätter, Menüs, Dialoge
  const zielVon = (s) => { try { return s ? document.querySelector(s) : null; } catch { return null; } };
  function oeffnen(e, knopf) {
    e.hidden = false; e.__vorher = knopf; offen.push(e);
    alle("[data-schalter]").filter((k) => zielVon(k.dataset.schalter) === e).forEach((k) => k.setAttribute("aria-expanded", "true"));
    e.querySelector("input,textarea,select,button")?.focus({ preventScroll: true });
  }
  function schliessen(e) {
    e.hidden = true; offen = offen.filter((x) => x !== e);
    alle("[data-schalter]").filter((k) => zielVon(k.dataset.schalter) === e).forEach((k) => k.setAttribute("aria-expanded", "false"));
    e.__vorher?.focus?.({ preventScroll: true });
  }

  let hinweisUhr = null;
  function hinweis(text) {
    let h = document.getElementById("__atelier_hinweis");
    if (!h) { h = document.createElement("div"); h.id = "__atelier_hinweis"; h.setAttribute("role", "status"); document.documentElement.append(h); }
    h.textContent = text; h.dataset.an = "1"; clearTimeout(hinweisUhr); hinweisUhr = setTimeout(() => { delete h.dataset.an; }, 2200);
  }

  function anlegen(knopf) {
    const liste = zielVon(knopf.dataset.anlegen);
    const rahmen = knopf.closest("[data-bereich]") || document.body;
    const feld = rahmen.querySelector("input:not([type=checkbox]):not([type=radio]),textarea");
    const text = (feld?.value || "").trim();
    if (!liste) return;
    if (!text) { feld?.focus(); return; }
    const muster = liste.querySelector(":scope > :has([data-text])") || liste.firstElementChild;
    if (!muster) return;
    const neu = muster.cloneNode(true);
    for (const e of [neu, ...alle("[id]", neu)]) e.removeAttribute("id");
    for (const e of [neu, ...alle("[aria-checked]", neu)]) if (e.hasAttribute("aria-checked")) e.setAttribute("aria-checked", "false");
    const platz = neu.matches("[data-text]") ? neu : neu.querySelector("[data-text]");
    if (platz) platz.textContent = text; else neu.textContent = text;
    liste.append(neu); feld.value = "";
    hinscrollen(neu);
    const blatt = knopf.closest("[role=dialog]") || offen.find((o) => o.contains(knopf));
    if (blatt && offen.includes(blatt)) schliessen(blatt);
  }

  function bedienen(e) {
    const k = e.target.closest("[data-geh],[data-schalter],[data-wahl],[data-haken],[data-anlegen],a[href]");
    if (!k) return;
    if (k.matches("a[href]")) e.preventDefault();
    if (k.dataset.wahl !== undefined) {
      const gruppe = alle("[data-wahl]").filter((x) => x.dataset.wahl === k.dataset.wahl && x.closest("[data-bildschirm]") === k.closest("[data-bildschirm]"));
      gruppe.forEach((x) => x.setAttribute("aria-pressed", String(x === k)));
    }
    if (k.dataset.haken !== undefined) k.setAttribute("aria-checked", String(k.getAttribute("aria-checked") !== "true"));
    if (k.dataset.anlegen !== undefined) anlegen(k);
    if (k.dataset.schalter !== undefined) { const z = zielVon(k.dataset.schalter); if (z) { if (z.hidden) oeffnen(z, k); else schliessen(z); } }
    if (k.dataset.geh !== undefined) { if (k.dataset.geh === "zurueck") zurueck(); else zeigeSeite(k.dataset.geh); }
  }

  // ---- Bereich wählen
  const sichtbarer = (name) => alle(`[data-bereich="${CSS.escape(String(name || ""))}"]`).find((x) => x.closest("[data-bildschirm]")?.hidden !== true) || null;
  const bereichVon = (t) => t?.closest?.("[data-bereich]");
  const bereichName = (e) => ({ bereich: e.dataset.bereich, seite: e.closest("[data-bildschirm]")?.dataset.bildschirm || (e.dataset.bereich === "navigation" ? "alle" : aktuelle()) });
  function rahmenZeigen(e, fest) {
    if (!kasten) {
      kasten = document.createElement("div"); kasten.id = "__atelier_kasten"; schild = document.createElement("span"); kasten.append(schild); document.documentElement.append(kasten);
    }
    if (!e) { kasten.style.display = "none"; return; }
    const r = e.getBoundingClientRect();
    Object.assign(kasten.style, { display: "block", left: `${Math.max(0, r.left)}px`, top: `${Math.max(0, r.top)}px`, width: `${Math.min(innerWidth, r.width)}px`, height: `${Math.min(innerHeight - Math.max(0, r.top), r.height)}px` });
    kasten.dataset.fest = fest ? "1" : ""; schild.textContent = e.dataset.bereich;
  }
  let gewaehlt = null;
  addEventListener("pointermove", (e) => { if (waehlen) rahmenZeigen(bereichVon(e.target) || gewaehlt, !bereichVon(e.target)); }, true);
  addEventListener("scroll", () => { if (gewaehlt) rahmenZeigen(gewaehlt, true); }, { passive: true });

  addEventListener("click", (e) => {
    if (!waehlen) return bedienen(e);
    e.preventDefault(); e.stopPropagation();
    const b = bereichVon(e.target);
    if (!b) return;
    gewaehlt = b; rahmenZeigen(b, true);
    const r = b.getBoundingClientRect();
    melden({ typ: "atelier:bereich", ...bereichName(b), stelle: { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }, groesse: { b: Math.round(r.width), h: Math.round(r.height) } });
  }, true);
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") { if (offen.length) schliessen(offen.at(-1)); else melden({ typ: "atelier:esc" }); }
    if (e.key === "Enter" && !waehlen && e.target.matches?.("input:not([type=checkbox])")) { const k = (e.target.closest("[data-bereich]") || document).querySelector("[data-anlegen]"); if (k) { e.preventDefault(); anlegen(k); } }
  });

  // ---- Kommentare als nummerierte Punkte
  function markenZeichnen() {
    alle(".__atelier_marke").forEach((m) => m.remove());
    for (const m of marken) {
      const e = alle(`[data-bereich="${CSS.escape(m.bereich || "")}"]`).find((x) => x.closest("[data-bildschirm]")?.hidden !== true);
      if (!e || (m.seite && m.seite !== "alle" && m.seite !== aktuelle())) continue;
      const r = e.getBoundingClientRect(), p = document.createElement("button");
      p.type = "button"; p.className = "__atelier_marke"; p.textContent = m.nr; p.title = m.text || ""; p.setAttribute("aria-label", `Kommentar ${m.nr}`);
      const fest = getComputedStyle(e).position === "fixed";
      Object.assign(p.style, { position: fest ? "fixed" : "absolute", left: `${r.left + (fest ? 0 : scrollX) + r.width * (m.stelle?.x ?? 96) / 100}px`, top: `${r.top + (fest ? 0 : scrollY) + r.height * (m.stelle?.y ?? 6) / 100}px` });
      p.addEventListener("click", (ev) => { ev.stopPropagation(); ev.preventDefault(); melden({ typ: "atelier:marke", id: m.id }); }, true);
      document.documentElement.append(p);
    }
  }
  addEventListener("resize", markenZeichnen);

  addEventListener("message", (e) => {
    if (!eltern || e.source !== eltern || typeof e.data?.typ !== "string") return;
    const d = e.data;
    if (d.typ === "atelier:geh") { if (d.seite !== aktuelle()) zeigeSeite(d.seite); }
    else if (d.typ === "atelier:zurueck") zurueck();
    else if (d.typ === "atelier:waehlen") { waehlen = Boolean(d.an); document.documentElement.toggleAttribute("data-atelier-waehlen", waehlen); if (!waehlen && !gewaehlt) rahmenZeigen(null); }
    else if (d.typ === "atelier:rahmen") { gewaehlt = d.bereich ? sichtbarer(d.bereich) : null; if (gewaehlt || !waehlen) rahmenZeigen(gewaehlt, true); }
    else if (d.typ === "atelier:marken") { marken = Array.isArray(d.marken) ? d.marken : []; markenZeichnen(); }
    else if (d.typ === "atelier:zeige") {
      const b = sichtbarer(d.bereich);
      if (b) { hinscrollen(b, true); if (gewaehlt) rahmenZeigen(gewaehlt, true); }
    }
  });

  const stil = document.createElement("style");
  stil.textContent = `
#__atelier_hinweis{position:fixed;left:50%;bottom:96px;transform:translate(-50%,8px);background:#111;color:#fff;font:600 14px/1.3 system-ui,sans-serif;padding:10px 14px;border-radius:6px;opacity:0;pointer-events:none;transition:opacity .15s,transform .15s;z-index:2147483647;max-width:80vw;text-align:center}
#__atelier_hinweis[data-an]{opacity:1;transform:translate(-50%,0)}
#__atelier_kasten{position:fixed;display:none;pointer-events:none;z-index:2147483645;outline:3px solid #111;outline-offset:-3px;box-shadow:inset 0 0 0 6px #ffd93d}
#__atelier_kasten span{position:absolute;right:0;top:0;background:#111;color:#ffd93d;font:700 13px/1 system-ui,sans-serif;padding:6px 8px}
html[data-atelier-waehlen],html[data-atelier-waehlen] *{cursor:crosshair!important}
.__atelier_marke{width:28px;height:28px;margin:-14px 0 0 -14px;border-radius:50%;border:2px solid #111;background:#ffd93d;color:#111;font:700 14px/24px system-ui,sans-serif;padding:0;text-align:center;z-index:2147483644;cursor:pointer}`;
  document.head.append(stil);

  zeigeSeite(seiten[0], { merken: false });
  melden({ typ: "atelier:bereit", seiten });
})();
