# BINGO BEEF 2 – „Kugel-Draft“, das Bingo-Taktikduell

Zwei Personen spielen auf zwei Geräten rundenweise gegeneinander, ohne Zeitlimit. Reines PHP + HTML/CSS/JS, keine Datenbank, kein Node, keine externen Dienste.

## Hosting-Voraussetzungen

- Apache mit PHP **8.0 oder neuer** (getestet mit PHP 8.3), z. B. GoDaddy cPanel Shared Hosting
- Keine Datenbank, keine Rewrite-Regeln, keine Änderung an übergeordneten `.htaccess`-Dateien
- PHP darf in einen Ordner schreiben (Standard bei cPanel)
- Update von Version 1: einfach alle Dateien überschreiben. Alte Räume aus Version 1 sind nicht kompatibel und laufen automatisch ab.
- Für die Notlösung „Speicher im App-Ordner“ zusätzlich: `.htaccess`-Sperren müssen greifen (AllowOverride) und PHP braucht cURL oder `allow_url_fopen` für die Selbstprüfung

## Upload

1. ZIP entpacken (oder im cPanel-Dateimanager hochladen und dort „Extract“ wählen) – **direkt in deinen bestehenden Unterordner**, z. B. `public_html/projekte/spiele/bingo-beef/`. `index.php` muss danach direkt in diesem Ordner liegen.
2. Die Adresse des Ordners im Browser öffnen, z. B. `https://example.com/projekte/spiele/bingo-beef/`.
3. Beim ersten Aufruf richtet die App den privaten Speicher ein (siehe unten). Erscheint die Startseite mit „Privaten Raum erstellen“, ist alles bereit.

Die App verwendet nur relative Pfade und funktioniert deshalb in beliebig tief verschachtelten Unterordnern. Einladungslinks werden aus der aktuellen Adresse gebildet (`…/bingo-beef/?r=RAUMCODE`).

## Privater Speicherordner

Spielertokens und Raumzustände werden als Dateien gespeichert – **nie** an einem öffentlich abrufbaren Ort. Reihenfolge:

1. **Automatisch ausserhalb des Webroots (empfohlen, cPanel-Standard):** Die App legt `/home/DEINUSER/bingo-beef-data/<Installations-ID>/` an (neben `public_html`, nicht darin). Nichts zu tun.
2. **Eigener Pfad:** In `config.php` eintragen:
   ```php
   define('BB_DATA_DIR', '/home/DEINUSER/bingo-beef-data');
   ```
   Den Ordner vorher im cPanel-Dateimanager **ausserhalb** von `public_html` anlegen (Rechte 755 oder 700).
3. **Notlösung im App-Ordner:** Geht beides nicht, nutzt die App `./data/`, sperrt ihn per `.htaccess` und **prüft per HTTP-Abruf einer Testdatei**, ob die Sperre wirklich greift. Nur wenn der Abruf blockiert wird (z. B. 403), werden Daten gespeichert.

Kann kein privater Speicher eingerichtet werden, zeigt die Startseite einen **Setup-Fehler** mit Grund und Lösungsschritten. Es werden dann keine Tokens oder Raumzustände gespeichert.

Abgelaufene Räume (7 Tage ohne Aktivität, einstellbar mit `BB_ROOM_TTL` in `config.php`) werden automatisch gelöscht. So sind auch Fernduelle über mehrere Tage möglich.

## Dateien

| Datei/Ordner | Zweck |
|---|---|
| `index.php` | Startseite, Setup-Prüfung |
| `api.php` | JSON-Endpunkt (wird ca. 1× pro Sekunde abgefragt, im Hintergrund seltener) |
| `config.php` | Einstellungen (Speicherpfad, Raum-Lebensdauer) |
| `lib/` | Spiellogik und Speicher (per `.htaccess` gesperrt, zusätzlich ohne Direktausgabe) |
| `assets/` | CSS, JavaScript, Schriften, Icon |

## Spielablauf in Kürze

1. Raum erstellen → Link oder Code teilen → beide „Bereit!“.
2. Jede Runde liegen 4 Kugeln aus. Ihr nehmt abwechselnd je 2 (A–B–B–A, wer weniger Linien hat, beginnt).
3. Jede Kugel wird entweder **gesetzt** (Zahl steht auf deiner Karte) oder als **Chip** (B/I/N/G/O, max. 5) behalten. Genommene Kugeln sind für den Gegner weg.
4. Danach wählen beide **verdeckt** eine Aktion oder passen; gleichzeitiges Aufdecken:
   - Bunker (B): Schutz vor Eis/Bombe bis Ende der nächsten Runde
   - Eis (I): Gegnerfeld zählt 2 Runden für keine Linie
   - Nachlegen (N): nächste Runde 5 Kugeln, du wählst zuerst
   - Joker (G + 1 Chip): beliebiges eigenes Feld markieren
   - Tausch (O): zwei benachbarte unmarkierte Zahlen tauschen
   - Bombe (3 verschiedene Chips): Gegnermarkierung löschen, Kugel zurück in den Sack
5. **Sieg:** 2 fertige Linien **oder Chip-BINGO** (5 Chips in der Reihenfolge B-I-N-G-O). Das wird nach jedem Zug sofort geprüft.
   - Wer zuerst so weit ist, hat BINGO – der Gegner bekommt aber noch **einen letzten Zug** (eine Kugel, danach Joker/Tausch), um gleichzuziehen. Schafft er es, entscheiden mehr Linien, sonst unentschieden.
   - Kann jemand gar nicht mehr gewinnen (keine 2 Linien mehr erreichbar – auch nicht per Joker/Tausch – und kein Chip-BINGO möglich), endet das Match sofort.
   - Ist der Sack leer, entscheiden mehr Linien, dann die längere Chip-Reihe, dann mehr Chips.
6. Revanche im selben Raum; der Serienstand wird mitgezählt.

**Tutorial:** Auf der Startseite „Tutorial mit Kalle“ – das Maskottchen Kalle führt Schritt für Schritt durch eine Übungspartie gegen den Bot Robo-Rudi (setzen, wegschnappen, Chips, Eis, Aufdecken) und gibt danach Hinweise in spannenden Momenten. Danach kann man beliebig oft gegen Rudi weiterspielen.

**Viereck & Rubbellos:** Bilden 4 gestempelte Felder ein Quadrat (2×2, das freie Mittelfeld zählt mit), gibt es ein Rubbellos. Oben erscheint ein Los-Knopf; beim Freirubbeln mit dem Finger kommen 3 zufällige Chips heraus (maximal 5 Chips, der Rest verfällt). Jedes Quadrat zählt nur einmal.

**Jackpot:** 3 gleiche Buchstaben auf einem Rubbellos = eine Gratis-Bombe (Bombe ohne Chips).

**Reaktionen:** Über den 😀-Knopf schickst du 5 Emojis oder 5 Sprüche, die sofort beim Gegner aufploppen.

Deine Chips (mit B-I-N-G-O-Fortschritt) siehst du immer im Kopf deiner Karte und im Aktionsfenster.

Optionen im Spiel: **Auto-Setzen** (passende Zahlen automatisch setzen), **Tipps** (Vorschlag für die beste Kugel), **Kugelsack-Übersicht**, **Anstupsen**.

## Hinweise

- Sounds starten erst nach der ersten Berührung; Stummschalter oben rechts.
- „Bewegung reduzieren“ (iOS/macOS) schaltet die Animationen auf dezent.
- Schriften: „Press Start 2P“ und „Rubik“, beide unter SIL Open Font License, lokal eingebunden.
