// WORTGITTER – ein Wort pro Tag, fünf Buchstaben, sechs Versuche.
//
// Der Name „Wordle" ist Marke der New York Times; Regeln sind frei, Name und
// Aussehen nicht. Deshalb eigener Name, eigene Farben, eigene Wortlisten.
//
// Alles läuft im Browser. Das Wort des Tages steht damit theoretisch im
// Quelltext – wer nachschaut, betrügt sich selbst; ein Server nur dafür wäre
// die Sache nicht wert.

import { GUELTIG, LOESUNGEN } from "./woerter.js";
import { starteSprache, t } from "./sprache.js";
import { WOERTER } from "./texte.js";

// Vor allem, was zeichnet. Deutsch steht im HTML und in den Aufrufen hier.
// **Die Woerter selbst bleiben deutsch** - das Spiel besteht aus ihnen, eine
// tuerkische Fassung braeuchte eine eigene Wortliste (doku/sprachen.md).
starteSprache(WOERTER);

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

const S = { wort: WORT, uebung: false, zeilen: [], eingabe: "", fertig: false, gewonnen: false };

// ---------------------------------------------------------------- Speicher
//
// Zwei Stände nebeneinander, und das ist Absicht. Das Wort des Tages ist für
// alle dasselbe und zählt für die Serie – davon gibt es genau eins pro Tag.
// Wer trotzdem weiterspielen will, bekommt Übungswörter (Bugreport 9: „neues
// Spiel anfangen Knopf fehlt"). Die laufen unter eigenem Schlüssel, damit ein
// Übungswort den Tagesstand nicht überschreibt – und sie zählen nicht mit,
// sonst wäre die Serie beliebig hochspielbar und damit nichts mehr wert.
const SKEY = "wortgitter-stand";
const UKEY = "wortgitter-uebung";

function laden() {
  try {
    const u = JSON.parse(localStorage.getItem(UKEY) ?? "null");
    if (u && typeof u.wort === "string" && u.wort.length === LAENGE) {
      S.uebung = true;
      S.wort = u.wort;
      S.zeilen = u.zeilen ?? [];
      S.fertig = !!u.fertig;
      S.gewonnen = !!u.gewonnen;
      return;
    }
  } catch { /* kaputter Eintrag: dann eben das Tageswort */ }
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
  localStorage.setItem(
    S.uebung ? UKEY : SKEY,
    JSON.stringify(S.uebung
      ? { wort: S.wort, zeilen: S.zeilen, fertig: S.fertig, gewonnen: S.gewonnen }
      : { tag: TAG, zeilen: S.zeilen, fertig: S.fertig, gewonnen: S.gewonnen }),
  );

/** Übungswort: irgendeins aus der Liste, nur nicht das von heute. */
function uebungAn() {
  let w = WORT;
  while (w === WORT) w = LOESUNGEN[Math.floor(Math.random() * LOESUNGEN.length)];
  S.uebung = true;
  S.wort = w;
  S.zeilen = [];
  S.eingabe = "";
  S.fertig = false;
  S.gewonnen = false;
  sichern();
  zeichne();
}

/** Zurück zum Wort des Tages – der Übungsstand wird dabei weggeworfen. */
function tageswort() {
  localStorage.removeItem(UKEY);
  S.uebung = false;
  S.wort = WORT;
  S.zeilen = [];
  S.eingabe = "";
  S.fertig = false;
  S.gewonnen = false;
  laden();
  zeichne();
}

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
    if (versuch[i] === S.wort[i]) wert[i] = "treffer";
    else rest[S.wort[i]] = (rest[S.wort[i]] ?? 0) + 1;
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
  if (v.length !== LAENGE) return melde(t("wg.fuenf", {}, "Fünf Buchstaben."));
  if (!GUELTIG.has(v)) return melde(t("wg.unbekannt", {}, "Kenne ich nicht."));
  S.zeilen.push({ wort: v, wert: bewerte(v) });
  S.eingabe = "";
  // Übungswörter zählen nicht für die Serie – sonst wäre sie beliebig
  // hochspielbar und damit nichts mehr wert.
  if (v === S.wort) {
    S.fertig = true;
    S.gewonnen = true;
    if (!S.uebung) statistik(true, S.zeilen.length);
  } else if (S.zeilen.length >= VERSUCHE) {
    S.fertig = true;
    if (!S.uebung) statistik(false, 0);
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
  $("stand").innerHTML = S.uebung
    ? `${t("wg.uebung", {}, "Übung")} · ${t("wg.versuch", {}, "Versuch")} <b>${
      Math.min(S.zeilen.length + (S.fertig ? 0 : 1), VERSUCHE)
    }</b>/${VERSUCHE}`
    : stat
      ? `${t("wg.serie", {}, "Serie")} <b>${stat.serie}</b> · ${stat.gewonnen}/${stat.gespielt}`
      : `${t("wg.versuch", {}, "Versuch")} <b>${
        S.zeilen.length + (S.fertig ? 0 : 1)
      }</b>/${VERSUCHE}`;
  zeichneAktionen();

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
    box.append(el("h2", null, S.gewonnen ? t("wg.gefunden", {}, "Gefunden!") : S.wort));
    box.append(el("p", "hintline", S.uebung
      ? (S.gewonnen
        ? t("wg.uebungGewonnen", { n: S.zeilen.length, von: VERSUCHE },
          `${S.zeilen.length} von ${VERSUCHE} Versuchen. Übung – zählt nicht für die Serie.`)
        : t("wg.uebungDaneben", {}, "Daneben. Übung – zählt nicht für die Serie."))
      : S.gewonnen
      ? t("wg.tagGewonnen", { n: S.zeilen.length, von: VERSUCHE },
        `${S.zeilen.length} von ${VERSUCHE} Versuchen. Morgen gibt es ein neues Wort.`)
      : t("wg.tagDaneben", {}, "Heute nicht. Morgen gibt es ein neues Wort.")));
    // Geteilt wird nur das Tageswort: nur dort haben alle dasselbe gespielt,
    // und nur dort sagt die Zahl der Versuche etwas aus.
    if (!S.uebung) {
      const teilen = el("button", "btn", t("wg.kopieren", {}, "Ergebnis kopieren"));
      teilen.onclick = async () => {
        const bild = S.zeilen
          .map((z) => z.wert.map((w) => (w === "treffer" ? "🟩" : w === "drin" ? "🟨" : "⬛")).join(""))
          .join("\n");
        const text = `Wortgitter ${S.gewonnen ? S.zeilen.length : "X"}/${VERSUCHE}\n${bild}\ninf-zeus.de/wortgitter/`;
        try {
          await navigator.clipboard.writeText(text);
          melde(t("wg.kopiert", {}, "Kopiert."));
        } catch { melde(text); }
      };
      box.append(teilen);
    }
    const weiter = el("button", "btn primary",
      S.uebung ? t("wg.nochEins", {}, "Noch eins") : t("wg.neuesWort", {}, "Neues Wort"));
    weiter.onclick = uebungAn;
    box.append(weiter);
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

  if (!S.fertig) {
    $("hint").textContent = S.uebung
      ? t("wg.uebungHint", {}, "Übungswort – zählt nicht für die Serie.")
      : t("wg.tagHint", {}, "Ein Wort pro Tag – für alle dasselbe.");
  }
}

/**
 * Die Knopfleiste unter dem Gitter. Sie steht immer da, nicht erst am Ende:
 * wer ein Wort nicht lösen will, soll nicht erst sechsmal raten müssen, um
 * weiterspielen zu können (Bugreport 9).
 */
function zeichneAktionen() {
  const box = $("aktionen");
  box.innerHTML = "";
  const neu = el("button", "btn",
    S.uebung ? t("wg.naechstes", {}, "Nächstes Wort") : t("wg.neuesWort", {}, "Neues Wort"));
  neu.onclick = uebungAn;
  box.append(neu);
  if (S.uebung) {
    const zurueck = el("button", "btn ghost", t("wg.zumTageswort", {}, "Zum Wort des Tages"));
    zurueck.onclick = tageswort;
    box.append(zurueck);
  }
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

const HILFE = [
  ["wg.h1", "<b>Ein Wort mit fünf Buchstaben</b>, sechs Versuche. Jeden Tag ein neues – und für alle dasselbe."],
  ["wg.h2", "<b>Grün:</b> Buchstabe steht richtig. <b>Gelb:</b> kommt vor, aber woanders. <b>Grau:</b> kommt nicht vor."],
  ["wg.h3", "<b>Doppelte Buchstaben</b> werden korrekt gezählt: hat das Wort nur ein E, wird auch nur ein E eingefärbt."],
  ["wg.h4", "<b>Geprüft wird gegen dieselbe CC0-Wortliste wie bei Wortleger</b> – gelöst wird aber nur mit Wörtern, die man kennt."],
  // Backticks, nicht Anführungszeichen: „…" beendet einen "…"-String zu früh.
  ["wg.h5", `<b>Weiterspielen geht immer:</b> <i>Neues Wort</i> gibt ein Übungswort – so viele, wie du willst. Sie zählen nicht für die Serie, sonst wäre die nichts mehr wert. <i>Zum Wort des Tages</i> bringt dich zurück.`],
  ["wg.h6", "<b>Dein Stand bleibt in diesem Browser</b>, samt Serie. Nichts davon geht an einen Server."],
  ["wg.h7", "<b>Es gibt keinen Server.</b> Das Spiel läuft ganz bei dir – und damit steht das Wort des Tages im Quelltext dieser Seite. Wer nachschaut, kann das tun; es betrügt nur sich selbst. Ein Server nur zum Verstecken eines Wortes wäre die Sache nicht wert."],
  ["wg.h8", "<b>Gespielt wird auf Deutsch.</b> Die Wörter sind der Inhalt dieses Spiels – eine andere Sprache bräuchte eine eigene Wortliste. Die Oberfläche drumherum gibt es dreisprachig."],
];

const zeichneHilfe = () => {
  $("helpList").innerHTML = HILFE.map(([k, d]) => `<li>${t(k, {}, d)}</li>`).join("");
};
zeichneHilfe();

document.addEventListener("sprachwechsel", () => { zeichneHilfe(); zeichne(); });
$("helpBtn").onclick = () => { $("help").hidden = false; };
$("helpClose").onclick = () => { $("help").hidden = true; };

laden();
zeichne();
