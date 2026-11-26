# BINGO BEEF – 1-gegen-1-Bingo in Echtzeit

Zwei Personen spielen auf zwei Geräten gegeneinander. Reines PHP + HTML/CSS/JS, keine Datenbank, kein Node, keine externen Dienste.

## Hosting-Voraussetzungen

- Apache mit PHP **8.0 oder neuer** (getestet mit PHP 8.3), z. B. GoDaddy cPanel Shared Hosting
- Keine Datenbank, keine Rewrite-Regeln, keine Änderung an übergeordneten `.htaccess`-Dateien
- PHP darf in einen Ordner schreiben (Standard bei cPanel)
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

Abgelaufene Räume (6 Stunden ohne Aktivität, einstellbar mit `BB_ROOM_TTL` in `config.php`) werden automatisch gelöscht.

## Dateien

| Datei/Ordner | Zweck |
|---|---|
| `index.php` | Startseite, Setup-Prüfung |
| `api.php` | JSON-Endpunkt (wird ca. 1× pro Sekunde abgefragt) |
| `config.php` | Einstellungen (Speicherpfad, Raum-Lebensdauer) |
| `lib/` | Spiellogik und Speicher (per `.htaccess` gesperrt, zusätzlich ohne Direktausgabe) |
| `assets/` | CSS, JavaScript, Schriften, Icon |

## Spielablauf in Kürze

Raum erstellen → Link oder Code teilen → beide „Bereit!“ → alle 5 s eine Kugel → nach je 5 Ziehungen 12 s Shop (verdeckte Käufe) → Kopfgeld wählen → wer zuerst 2 Linien hat, gewinnt → Revanche im selben Raum.

## Hinweise

- Sounds starten erst nach der ersten Berührung; Stummschalter oben rechts bzw. unten rechts.
- „Bewegung reduzieren“ (iOS/macOS) schaltet die Animationen auf dezent.
- Schriften: „Press Start 2P“ und „Rubik“, beide unter SIL Open Font License, lokal eingebunden.
