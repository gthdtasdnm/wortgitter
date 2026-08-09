// WORTGITTER – ein Wort pro Tag, fünf Buchstaben, sechs Versuche.
//
// Der Name „Wordle" ist Marke der New York Times; Regeln sind frei, Name und
// Aussehen nicht. Deshalb eigener Name, eigene Farben, eigene Wortlisten.
//
// Alles läuft im Browser. Das Wort des Tages steht damit theoretisch im
// Quelltext – wer nachschaut, betrügt sich selbst; ein Server nur dafür wäre
// die Sache nicht wert.

import { GUELTIG, LOESUNGEN } from "./woerter.js";

const $ = (id) => document.getElementById(id);
const el = (t, c, x) => {
  const n = document.createElement(t);
  if (c) n.className = c;
  if (x != null) n.textContent = x;
  return n;
};

const VERSUCHE = 6;
const LAENGE = 5;

/** Tagesnummer seit dem Start – gleiche Zahl für alle, ohne Zeitzonenzauber. */
function heuteNr() {
  const d = new Date();
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}

const TAG = heuteNr();
const WORT = LOESUNGEN[TAG % LOESUNGEN.length];

const S = { zeilen: [], eingabe: "", fertig: false, gewonnen: false };

// ---------------------------------------------------------------- Speicher
const SKEY = "wortgitter-stand";
function laden() {
  try {
    const g = JSON.parse(localStorage.getItem(SKEY) ?? "null");
    if (g && g.tag === TAG) {
      S.zeilen = g.zeilen ?? [];
      S.fertig = !!g.fertig;
      S.gewonnen = !!g.gewonnen;
    }
  } catch { /* kaputter Eintrag: dann eben von vorn */ }
}
const sichern = () =>
  localStorage.setItem(SKEY, JSON.stringify({
    tag: TAG, zeilen: S.zeilen, fertig: S.fertig, gewonnen: S.gewonnen,
  }));

function statistik(gewonnen, versuche) {
  const st = JSON.parse(localStorage.getItem("wortgitter-stat") ?? '{"gespielt":0,"gewonnen":0,"serie":0,"beste":0}');
  st.gespielt++;
  if (gewonnen) {
    st.gewonnen++;
    st.serie++;
    st.beste = Math.max(st.beste, st.serie);
    st.letzte = versuche;
  } else st.serie = 0;
  localStorage.setItem("wortgitter-stat", JSON.stringify(st));
  return st;
}

// ---------------------------------------------------------------- Bewerten
/**
 * Bewertet einen Versuch. Doppelte Buchstaben brauchen zwei Durchgänge: erst
 * die Treffer an der richtigen Stelle abziehen, sonst wird ein zweites E
 * gelb, obwohl das Wort nur ein E hat.
 */
function bewerte(versuch) {
  const rest = {};
  const wert = new Array(LAENGE).fill("weg");
  for (let i = 0; i < LAENGE; i++) {
    if (versuch[i] === WORT[i]) wert[i] = "treffer";
    else rest[WORT[i]] = (rest[WORT[i]] ?? 0) + 1;
  }
  for (let i = 0; i < LAENGE; i++) {
    if (wert[i] === "treffer") continue;
    if (rest[versuch[i]] > 0) { wert[i] = "drin"; rest[versuch[i]]--; }
  }
  return wert;
}

function absenden() {
  if (S.fertig) return;
  const v = S.eingabe.toUpperCase();
  if (v.length !== LAENGE) return melde("Fünf Buchstaben.");
  if (!GUELTIG.has(v)) return melde("Kenne ich nicht.");
  S.zeilen.push({ wort: v, wert: bewerte(v) });
  S.eingabe = "";
  if (v === WORT) {
    S.fertig = true;
    S.gewonnen = true;
    statistik(true, S.zeilen.length);
  } else if (S.zeilen.length >= VERSUCHE) {
    S.fertig = true;
    statistik(false, 0);
  }
  sichern();
  zeichne();
}

let melder = null;
function melde(text) {
  $("hint").textContent = text;
  clearTimeout(melder);
  melder = setTimeout(() => zeichne(), 1800);
}

// ---------------------------------------------------------------- Zeichnen
const TASTEN = ["QWERTZUIOPÜ", "ASDFGHJKLÖÄ", "⏎YXCVBNM⌫"];

function buchstabenstand() {
  const st = {};
  const rang = { weg: 0, drin: 1, treffer: 2 };
  for (const z of S.zeilen) {
    z.wort.split("").forEach((b, i) => {
      const w = z.wert[i];
      if (!st[b] || rang[w] > rang[st[b]]) st[b] = w;
    });
  }
  return st;
}

function zeichne() {
  const stat = JSON.parse(localStorage.getItem("wortgitter-stat") ?? "null");
  $("stand").innerHTML = stat
    ? `Serie <b>${stat.serie}</b> · ${stat.gewonnen}/${stat.gespielt}`
    : `Versuch <b>${S.zeilen.length + (S.fertig ? 0 : 1)}</b>/${VERSUCHE}`;

  const b = $("buehne");
  b.innerHTML = "";

  const gitter = el("div", "wgitter");
  for (let r = 0; r < VERSUCHE; r++) {
    const zeile = el("div", "wzeile");
    const fertig = S.zeilen[r];
    for (let i = 0; i < LAENGE; i++) {
      const k = el("div", "wk");
      if (fertig) {
        k.textContent = fertig.wort[i];
        k.classList.add(fertig.wert[i]);
      } else if (r === S.zeilen.length && S.eingabe[i]) {
        k.textContent = S.eingabe[i];
        k.classList.add("getippt");
      }
      zeile.append(k);
    }
    gitter.append(zeile);
  }
  b.append(gitter);

  if (S.fertig) {
    const box = el("div", "fertigbox");
    box.append(el("h2", null, S.gewonnen ? "Gefunden!" : WORT));
    box.append(el("p", "hintline", S.gewonnen
      ? `${S.zeilen.length} von ${VERSUCHE} Versuchen. Morgen gibt es ein neues Wort.`
      : "Heute nicht. Morgen gibt es ein neues Wort."));
    const teilen = el("button", "btn", "Ergebnis kopieren");
    teilen.onclick = async () => {
      const bild = S.zeilen
        .map((z) => z.wert.map((w) => (w === "treffer" ? "🟩" : w === "drin" ? "🟨" : "⬛")).join(""))
        .join("\n");
      const text = `Wortgitter ${S.gewonnen ? S.zeilen.length : "X"}/${VERSUCHE}\n${bild}\ninf-zeus.de/wortgitter/`;
      try {
        await navigator.clipboard.writeText(text);
        melde("Kopiert.");
      } catch { melde(text); }
    };
    box.append(teilen);
    b.append(box);
  }

  const stand = buchstabenstand();
  const tast = el("div", "tastatur");
  for (const reihe of TASTEN) {
    const r = el("div", "treihe");
    for (const t of reihe) {
      const k = el("button", "tk" + (stand[t] ? " " + stand[t] : "") + (t.length > 1 || "⏎⌫".includes(t) ? " weit" : ""), t);
      k.onclick = () => {
        if (t === "⌫") S.eingabe = S.eingabe.slice(0, -1);
        else if (t === "⏎") return absenden();
        else if (S.eingabe.length < LAENGE && !S.fertig) S.eingabe += t;
        zeichne();
      };
      r.append(k);
    }
    tast.append(r);
  }
  b.append(tast);

  if (!S.fertig) $("hint").textContent = "Ein Wort pro Tag – für alle dasselbe.";
}

addEventListener("keydown", (e) => {
  if (e.key === "Enter") return absenden();
  if (e.key === "Backspace") { S.eingabe = S.eingabe.slice(0, -1); return zeichne(); }
  const b = e.key.toUpperCase();
  if (b.length === 1 && /[A-ZÄÖÜ]/.test(b) && S.eingabe.length < LAENGE && !S.fertig) {
    S.eingabe += b;
    zeichne();
  }
});

$("helpList").innerHTML = [
  "<b>Ein Wort mit fünf Buchstaben</b>, sechs Versuche. Jeden Tag ein neues – und für alle dasselbe.",
  "<b>Grün:</b> Buchstabe steht richtig. <b>Gelb:</b> kommt vor, aber woanders. <b>Grau:</b> kommt nicht vor.",
  "<b>Doppelte Buchstaben</b> werden korrekt gezählt: hat das Wort nur ein E, wird auch nur ein E eingefärbt.",
  "<b>Geprüft wird gegen dieselbe CC0-Wortliste wie bei Wortleger</b> – gelöst wird aber nur mit Wörtern, die man kennt.",
  "<b>Dein Stand bleibt in diesem Browser</b>, samt Serie. Nichts davon geht an einen Server.",
  "<b>Es gibt keinen Server.</b> Das Spiel läuft ganz bei dir – und damit steht das Wort des Tages im Quelltext dieser Seite. Wer nachschaut, kann das tun; es betrügt nur sich selbst. Ein Server nur zum Verstecken eines Wortes wäre die Sache nicht wert.",
].map((h) => `<li>${h}</li>`).join("");
$("helpBtn").onclick = () => { $("help").hidden = false; };
$("helpClose").onclick = () => { $("help").hidden = true; };

laden();
zeichne();
