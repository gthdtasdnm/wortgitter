# Wortgitter 🟩

Ein Wort pro Tag, fünf Buchstaben, sechs Versuche – **für alle dasselbe**. Ganz
im Browser. Kein Server, kein Konto, keine Verbindung.

Der Name „Wordle" ist Marke der New York Times; Regeln sind frei, Name und
Aussehen nicht. Deshalb eigener Name, eigene Farben, eigene Wortlisten.

---

## Die Regeln

- **Grün:** Buchstabe steht richtig.
- **Gelb:** kommt vor, aber woanders.
- **Grau:** kommt nicht vor.

Doppelte Buchstaben werden korrekt gezählt: hat das Wort nur ein E, wird auch
nur ein E eingefärbt.

Der Stand bleibt im `localStorage` dieses Browsers, samt Serie. Nichts davon
geht an einen Server.

## Das Wort des Tages steht im Quelltext

Es gibt keinen Server – also liegt die Wortliste im Browser, und mit ihr das
Wort des Tages. Wer nachschaut, kann das tun; er betrügt nur sich selbst. Ein
Server nur zum Verstecken eines Wortes wäre die Sache nicht wert.

Das ist eine **bewusste Entscheidung**, kein Versehen. Damit sie nicht wie eines
aussieht, steht sie seit dem 09.08.2026 auch in der Hilfe im Spiel und nicht nur
im Quelltext.

Welches Wort dran ist, hängt an einer Tagesnummer – gleiche Zahl für alle, ohne
Zeitzonenzauber.

## Zwei Listen, und der Unterschied ist Absicht

| Liste | Größe | Wofür |
|---|---|---|
| `GUELTIG` | 9 076 Wörter | daran wird ein **Versuch** nur geprüft |
| `LOESUNGEN` | 281 Wörter | daraus kommt das **Wort des Tages** |

`GUELTIG` sind alle fünfbuchstabigen Wörter aus derselben CC0-Wortliste, die
schon Wortleger benutzt (`enz/german-wordlist`). `LOESUNGEN` ist von Hand
gewählt: das Wort des Tages soll eines sein, das man kennt, und in einer Liste
mit tausenden Ortsnamen und Beugungsformen ist das nicht garantiert.

## `woerter.js` ist erzeugt

Die Datei ist 86 KB groß und **nicht von Hand geschrieben**. Sie gehört
trotzdem ins Repo – sonst ließe sich das Spiel aus dem Repo allein nicht
aufbauen. Der Erzeugungsweg, damit sie sich nachbauen lässt:

```bash
# 1. woerter5.txt: fünfbuchstabige Wörter aus der CC0-Liste des Wortlegers,
#    großgeschrieben, doppelte raus. Umlaute bleiben Umlaute.
cd /var/www/html
grep -E '^[A-Za-zÄÖÜäöüß]{5}$' wortleger/woerter.txt \
  | sed 'y/abcdefghijklmnopqrstuvwxyzäöü/ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ/' \
  | sort -u > wortgitter/woerter5.txt

# 2. GUELTIG daraus als Set in woerter.js schreiben.
#    LOESUNGEN bleibt unangetastet – siehe Warnung unten.
```

Das ist der Weg, aus dem die Datei im Repo entstanden ist: der Befehl liefert
sie **byteweise identisch** wieder. `sed` und nicht `tr`, weil `tr` byteweise
arbeitet und Umlaute dabei zerlegt.

`woerter5.txt` (9 076 Zeilen) liegt daneben und ist die Zwischenstufe. Beide
Dateien sind im Repo.

**Achtung beim Nachbauen:** `LOESUNGEN` nicht überschreiben. Die Liste ist
handverlesen; automatisch erzeugt landen dort Ortsnamen und Beugungsformen, und
das Wort des Tages ist dann keins mehr, auf das man kommen kann.

## Prüfen

Wortgitter hat keine eigene Rechenprobe: das Spiel ist die Wortliste, und die
ist erzeugt. Geprüft wird es im Browser, zusammen mit den anderen Spielen ohne
Server:

```bash
cd /root/werkzeug-screenshots && node pruefe-statisch.mjs
```

Die Wortliste selbst wird von `werkzeug/pruefe-wortleger.mjs` mitgeprüft – sie
stammt aus derselben Quelle.

## Dateien

| Datei | Was |
|---|---|
| `app.js` | Gitter, Tastatur, Färbung, Stand, Serie |
| `woerter.js` | **erzeugt**: `GUELTIG` (9 076) und `LOESUNGEN` (281) |
| `woerter5.txt` | Zwischenstufe der Erzeugung, 9 076 Zeilen |
| `index.html` | die Seite |
| `style.css` | Lobby-Basis, gemeinsamer Rahmen, darunter das Eigene |

## Betrieb

Kein Dienst, kein Port. Apache liefert `/wortgitter/` als statische Dateien aus.
