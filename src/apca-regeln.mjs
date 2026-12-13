// LeifUI APCA-W3 (0.0.98G-4g) – wahrnehmungsbasierter Kontrast (Lc) für moderne Bildschirme und Dark Mode.
// Ergänzt WCAG 2.2 (rechtliche Basis) um Polarität (hell auf dunkel vs. dunkel auf hell), Schriftgröße und Schriftgewicht.
// Quelle: Andrew Somers, Accessible Perceptual Contrast Algorithm (APCA / SAPC, W3C Silver/WCAG 3 Arbeitsstand).

const sRco = 0.2126729, sGco = 0.7151522, sBco = 0.0721750;
const mainTRC = 2.4;
const blkThrs = 0.022, blkClmp = 1.414, deltaYmin = 0.0005;
const normBG = 0.56, normTXT = 0.57, revBG = 0.65, revTXT = 0.62;
const scaleBoW = 1.14, scaleWoB = 1.14, loBoWoffset = 0.027, loWoBoffset = 0.027, loClip = 0.1;

/** Parst #rgb, #rrggbb, rgb(r,g,b) oder [r,g,b] (0–255) in [r, g, b], sonst null. */
export function farbeParsen(eingabe) {
  if (Array.isArray(eingabe) && eingabe.length >= 3) {
    const rgb = eingabe.slice(0, 3).map(Number);
    return rgb.every((c) => Number.isFinite(c) && c >= 0 && c <= 255) ? rgb : null;
  }
  const s = String(eingabe || "").trim();
  let m = s.match(/^#([0-9a-f]{3})$/i);
  if (m) return [...m[1]].map((c) => parseInt(c + c, 16));
  m = s.match(/^#([0-9a-f]{6})$/i);
  if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  m = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])].map((c) => Math.max(0, Math.min(255, Math.round(c))));
  return null;
}

/** Relativer Bildschirm-Luminanzwert Y nach APCA-W3 (mit Schwarz-Soft-Clamp). */
export function apcaLuminanz(rgb) {
  const [r, g, b] = rgb;
  let y = sRco * (r / 255) ** mainTRC + sGco * (g / 255) ** mainTRC + sBco * (b / 255) ** mainTRC;
  if (y < blkThrs) y += (blkThrs - y) ** blkClmp;
  return y;
}

/**
 * Berechnet den gerichteten APCA-Kontrast Lc (-108 bis +106).
 * Positiv = dunkler Text auf hellem Grund (BoW), negativ = heller Text auf dunklem Grund (WoB).
 */
export function apcaLc(textFarbe, grundFarbe) {
  const t = farbeParsen(textFarbe), g = farbeParsen(grundFarbe);
  if (!t || !g) return null;
  const yTxt = apcaLuminanz(t), yBg = apcaLuminanz(g);
  if (Math.abs(yBg - yTxt) < deltaYmin) return 0;
  if (yBg > yTxt) {
    const sapc = (yBg ** normBG - yTxt ** normTXT) * scaleBoW;
    return sapc < loClip ? 0 : Math.round((sapc - loBoWoffset) * 1000) / 10;
  }
  const sapc = (yBg ** revBG - yTxt ** revTXT) * scaleWoB;
  return sapc > -loClip ? 0 : Math.round((sapc + loWoBoffset) * 1000) / 10;
}

/**
 * Empfohlener APCA-Mindestwert |Lc| nach Schriftgröße (CSS-px) und Schriftgewicht (100–900).
 * Orientiert an der APCA-Bronze-/Silver-Lookup-Tabelle für Fließtext und Bedienelemente.
 */
export function apcaMindestLc(schriftPx = 16, gewicht = 400) {
  const px = Number(schriftPx) || 16;
  const w = Number(gewicht) || 400;
  const fett = w >= 600;
  const duenn = w <= 300;
  let basis;
  if (px >= 36) basis = fett ? 45 : 45;
  else if (px >= 24) basis = fett ? 45 : 60;
  else if (px >= 18) basis = fett ? 60 : 75;
  else if (px >= 16) basis = fett ? 60 : 75;
  else if (px >= 14) basis = fett ? 75 : 90;
  else basis = 90;
  if (duenn && px < 36) basis = Math.min(90, basis + 15);
  return basis;
}

/**
 * Prüft ein Text-/Hintergrund-Paar mit APCA und liefert Befund-taugliches Ergebnis.
 */
export function apcaPruefen({ text, grund, schriftPx = 16, gewicht = 400, mindest = null }) {
  const lc = apcaLc(text, grund);
  if (lc == null) return null;
  const betrag = Math.round(Math.abs(lc) * 10) / 10;
  const ziel = mindest ?? apcaMindestLc(schriftPx, gewicht);
  const polaritaet = lc > 0 ? "dunkel-auf-hell" : lc < 0 ? "hell-auf-dunkel" : "gleich";
  const bestanden = betrag >= ziel;
  const hinweis = bestanden
    ? ""
    : `APCA-Kontrast Lc ${betrag} liegt unter dem empfohlenen Wert Lc ${ziel} für ${schriftPx} px / Gewicht ${gewicht} (${polaritaet}).`;
  return { lc, betrag, mindest: ziel, bestanden, polaritaet, hinweis };
}
