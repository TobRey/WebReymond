# Backend – das eigene Redaktionssystem

Die DJ-Website mit eigenem Redaktionssystem: Anmeldung unter `/login`,
Baukasten mit Drag-and-Drop, Dashboard für alle Einstellungen. Alles im
gleichen Stil wie die Website – schwarz, weiss, dunkel.

Kein WordPress, keine Datenbank, keine Fremdbibliothek. Nur PHP-Dateien und
zwei JSON-Dateien mit den Inhalten. Läuft auf jedem einfachen Webhosting.

---

## In einer Minute ausprobieren

```bash
cd sites/cms
php -S localhost:8000 index.php
```

Dann im Browser:

| Adresse | Was |
|---|---|
| `http://localhost:8000/` | die Website |
| `http://localhost:8000/live` | Live-Seite mit Chat |
| `http://localhost:8000/login` | Anmeldung |
| `http://localhost:8000/editor` | Baukasten |
| `http://localhost:8000/dashboard` | Einstellungen |

**Zugang beim ersten Start:** `djatze` / `Marihuana420!!`
→ Bitte nach dem ersten Anmelden im Dashboard unter **Konto** ändern.

---

## Der Baukasten

Nach dem Anmelden landest du direkt im Editor. Die Seite in der Mitte ist die
echte Seite – kein Nachbau. Was du siehst, ist genau das, was Besucher sehen.

**Werkzeugleiste oben** (und nur oben, damit die Breite der Seite unangetastet
bleibt):

| Bedienelement | Wirkung |
|---|---|
| Seitenauswahl | zwischen Start, Musik, Kontakt wechseln |
| **+ Elemente** | Bausteine einblenden – hineinziehen oder anklicken |
| Bildschirm-Symbole | Desktop, iPad, Handy |
| Pfeil zurück | letzte Änderung rückgängig (auch Strg + Z) |
| Auge | Vorschau in einem neuen Tab |
| **Speichern** | sichert die Seite (auch Strg + S) |
| Zahnrad | Dashboard mit allen Einstellungen |
| Pfeil nach oben | Leiste ausblenden – sie kommt über den Griff oben zurück |

**Am Abschnitt selbst** erscheint links oben eine kleine Leiste, sobald die
Maus darüber ist: verschieben (Griff), nach oben, nach unten, verdoppeln,
Einstellungen, löschen.

**Text ändern:** direkt auf der Seite anklicken und tippen. Escape oder ein
Klick daneben übernimmt.

**Einstellungen eines Abschnitts** öffnen sich rechts als schwebendes
Fenster – es schiebt die Seite nicht zur Seite. Drei Reiter:

- **Inhalt** – Texte, Bilder, Knöpfe, Listen
- **Stil** – Hintergrund (auch Bild mit Abdunklung), Abstände, Linien
- **Erweitert** – Sprungmarke, auf dem Handy ausblenden

**Navigation:** ein Klick auf „Musik“ oder „Kontakt“ in der Seitennavigation
speichert und wechselt sofort dorthin – weiterbearbeiten ohne Umweg.

**Responsive** entsteht automatisch: das Layout ist von Grund auf fliessend
gebaut. Die drei Bildschirmgrössen sind zum Prüfen da, nicht zum Nachbauen.

### Die Bausteine

Es gibt genau die Elemente, die auf dieser Website vorkommen – nichts
Überflüssiges:

| Baustein | Was er zeigt |
|---|---|
| Banner | grosses Bild, Titel, Text, Knöpfe, Kennzahlen |
| Seitentitel | kleine Zeile, grosser Titel, kurzer Text |
| Laufband | endlos laufende Begriffe |
| Text mit Titel | grosser Titel links, Text und Stichwörter rechts |
| Freier Text | einfacher Textblock |
| Termine | Liste mit Datum, Anlass, Ort, Status |
| Musikplayer | Cover, grosser Titel, Balkenanzeige, Bedienung |
| Titelliste | alle Titel als anklickbare Liste |
| Kontakt mit Formular | direkte Wege und Anfrageformular |
| Live | Bild vom Pult auf der Startseite, Knopf zur Live-Seite |
| Schlussaufruf | grosse Zeile mit Knopf |

---

## Das Dashboard

Zahnrad in der Leiste oder `/dashboard`:

- **Website** – Name, Untertitel, E-Mail, Telefon, Ort, Social-Links
- **Musik** – Titel für den Player: Name, Stilrichtung, Dauer, Audiodatei,
  Cover. Reihenfolge mit den Pfeilen.
- **Seiten** – Seiten anlegen, umbenennen, löschen
- **Darstellung** – Wellen im Hintergrund, Filmkorn, eigener Mauszeiger,
  Ladevorhang, Vignette
- **Live** – Chat an oder aus, eigener STUN-Server, Feld für einen
  externen Streamingdienst (bleibt leer, solange du direkt sendest)
- **Anfragen** – alle eingegangenen Booking-Anfragen (auch wenn eine Mail
  einmal nicht durchkommt)
- **Dateien** – alles Hochgeladene auf einen Blick
- **Konto** – Benutzername und Passwort ändern
- **Daten** – Inhalte als Datei herunterladen, Seiten zurücksetzen

---

## Bewegung: Wellen, Tiefe, Takt

Die Seite lebt auf drei Ebenen:

- **Wellen** – ein Shader zeichnet fliessende Höhenlinien hinter der Seite.
  Abschaltbar im Dashboard unter *Darstellung*.
- **Tiefe** – beim Scrollen kippen die Abschnitte leicht im Raum, Cover und
  grosse Titel drehen sich mit, die Titelliste fliegt gestaffelt ein.
- **Takt** – sobald ein Titel läuft, misst die Seite die Frequenzen und
  bewegt sich mit: Abschnitte atmen, Kanten blitzen, der Lichtschein am
  Player pumpt, das Bannerbild schiebt sich mit dem Bass nach vorn. Ohne
  Audiodatei läuft ein Vorführtakt mit 124 Schlägen pro Minute – man sieht
  also sofort, wie es später wirkt.

**Die Seite passt sich dem Gerät an.** Sie misst ihre eigene Bildrate und
nimmt zurück, wenn es eng wird: erst fallen die Wellen weg und die Tiefe
wird flach, dann bleibt nur noch der Takt. Auf schwachen Geräten startet
sie gleich eine Stufe tiefer.

Zum Vorführen **`?vollgas=1`** an die Adresse hängen, etwa
`reymond-tobias.ch/musik?vollgas=1` – dann bleibt die höchste Stufe
eingeschaltet, egal was das Gerät meldet.

Wer im Betriebssystem „Bewegung reduzieren“ eingestellt hat, bekommt eine
ruhige Seite: keine Wellen, keine Tiefe, kein Takt.

---

## Live senden

Die Website kann selbst senden – ohne Twitch, ohne YouTube, ohne fremden
Dienst. Bild und Ton gehen direkt von deinem Rechner zu den Zuschauern
(WebRTC), der Server vermittelt nur den Händedruck.

### So gehst du auf Sendung

1. Einloggen, dann **`/live`** aufrufen. Unter dem Bild erscheint dein Pult
   – es sieht nur, wer angemeldet ist. Bist du nicht angemeldet, steht unter
   der Bühne ein kleiner Link **„Pult öffnen“**, der dich nach der Anmeldung
   direkt hierher zurückbringt.
2. **Bild** wählen: *Kamera* oder *Bildschirm oder Fenster*.
3. **Ton** wählen. Für den DDJ-FLX4: das Pult als USB-Audiogerät am Rechner
   anschliessen, am Controller „USB-Audio“ auf Master stellen – dann steht er
   in der Liste und wird automatisch vorgeschlagen. Der Ton geht als Stereo
   mit 256 kbit/s raus; Echounterdrückung, Rauschfilter und Pegelautomatik
   sind abgeschaltet, sonst klingt Musik wie ein Telefonat.
4. **Titel** eintragen („Nachtschicht – Peak Time“), **Übertragung starten**.
5. Fertig. Auf der Startseite steht sofort „Live“, das Bild läuft dort mit –
   ohne Chat. Chat, Overlay und alles Weitere gibt es auf `/live`.

### Wenn rekordbox den Controller belegt

Unter Windows beansprucht rekordbox den DDJ-FLX4 oft exklusiv (ASIO) – dann
taucht er im Browser gar nicht auf oder bleibt stumm. Der Weg drumherum:

1. Bei **Bild** *Bildschirm oder Fenster* wählen.
2. **Übertragung starten** – im Fenster, das der Browser öffnet, den ganzen
   Bildschirm oder das rekordbox-Fenster wählen und unten **„Systemaudio
   teilen“ ankreuzen**. Ohne dieses Häkchen kommt kein Ton mit; die Seite
   sagt es dir dann auch.
3. Bei **Ton** *Ton vom Bildschirm (Systemton)* wählen.

Damit sehen die Zuschauer deine Decks und hören, was aus den Boxen kommt.
Beendest du die Freigabe unten in der Browserleiste, hört die Übertragung
von selbst auf – kein eingefrorenes Bild.

Die Kombination geht auch gemischt: Bild vom Bildschirm, Ton vom Controller.

**Das Fenster muss offen bleiben.** Es sendet aus diesem Tab. Zuklappen
beendet die Sendung.

### Overlay

Direkt am Pult, während die Sendung läuft – jede Änderung ist beim
Zuschauer in zwei Sekunden da:

- Name und „läuft gerade“-Zeile
- Laufschrift unten
- Ecke (vier Positionen) und Grösse
- Logo ein- oder ausblenden
- Overlay ganz abschalten

### Chat

Auf `/live` neben dem Bild. Name eintragen, schreiben. Deine eigenen
Beiträge sind als **DJ** markiert, solange du angemeldet bist. Am Pult
kannst du den Chat leeren; im Dashboard ganz abschalten.

### Was du wissen musst

- **HTTPS ist Pflicht.** Ohne gültiges Zertifikat gibt der Browser Kamera
  und Mikrofon nicht frei. Also zuerst Schritt 6 der Installation.
- **Dein Upload trägt alle Zuschauer.** Jeder Zuschauer kostet rund
  1–2 Mbit/s nach oben. Bei 10 Mbit/s Upload sind etwa fünf gleichzeitige
  Zuschauer realistisch, mehr ruckelt. Das System nimmt deshalb höchstens
  20 Verbindungen an.
- **Ein paar Netze brauchen mehr.** Hinter strengen Firmen- oder
  Mobilfunk-Netzen kommt die direkte Verbindung manchmal nicht zustande.
  Für diesen Fall gibt es im Dashboard das Feld für einen eigenen
  STUN/TURN-Server. Voreingestellt ist der offene STUN-Server von Google,
  das reicht für normale Heimanschlüsse.
- **Für später:** im Dashboard unter *Live* lässt sich ein externer Dienst
  hinterlegen (Twitch, YouTube, eigener HLS-Link). Du musst jetzt nichts
  einrichten – sobald mehr Leute zuschauen, Modus umstellen, Adresse
  eintragen, fertig. Die Seite zeigt dann den fremden Player statt der
  Direktverbindung.

---

## Installation bei GoDaddy (cPanel)

### 1. PHP-Version prüfen

cPanel → **MultiPHP Manager** → Domain auswählen → **PHP 8.0** oder neuer
setzen. Weniger als PHP 7.4 läuft nicht.

### 2. Dateien hochladen

cPanel → **Dateimanager** → Ordner `public_html` öffnen.

Falls dort noch eine Platzhalterseite von GoDaddy liegt (`index.html`,
`default.html`, `coming-soon.html`), diese **löschen** – sonst zeigt der
Server sie statt der neuen Seite.

Dann **Upload** → `cms.zip` hochladen → zurück in den Dateimanager →
rechte Maustaste auf die Datei → **Extract** → als Ziel `/public_html`
bestätigen.

Die ZIP-Datei ist so gepackt, dass danach `index.php`, `app/`, `assets/`,
`data/` und `uploads/` **direkt** in `public_html` liegen – genau richtig.
Sollte doch ein Unterordner entstanden sein: Ordner öffnen, alles markieren,
**Move** nach `/public_html`.

Die ZIP-Datei danach löschen.

### 3. Schreibrechte setzen

Der Baukasten muss speichern können. Im Dateimanager:

- Rechtsklick auf **`data`** → *Change Permissions* → **755**
- Rechtsklick auf **`uploads`** → *Change Permissions* → **755**

Klappt das Speichern später nicht, hier auf **775** erhöhen.

### 4. Verstecke Dateien einblenden (einmalig)

Dateimanager → rechts oben **Settings** → Häkchen bei
*Show Hidden Files (dotfiles)*. Nur so siehst du die `.htaccess`-Dateien.
Die drei mitgelieferten (`/.htaccess`, `data/.htaccess`, `uploads/.htaccess`)
müssen vorhanden sein – sie schalten die sauberen Adressen frei und sperren
die Datenordner.

### 5. Aufrufen

`https://reymond-tobias.ch` → die Website läuft.
`https://reymond-tobias.ch/login` → anmelden mit
`djatze` / `Marihuana420!!`.

**Sofort danach:** Dashboard → **Konto** → neues Passwort setzen.

### 6. HTTPS einschalten

cPanel → **SSL/TLS Status** → Domain auswählen → **Run AutoSSL**.
Danach cPanel → **Domains** → bei der Domain **Force HTTPS Redirect**
einschalten. Das Anmeldeformular gehört nur über HTTPS ins Netz.

### 7. E-Mail prüfen

Eine Testanfrage über das Kontaktformular schicken. GoDaddy versendet über
die PHP-Funktion `mail()`; der Absender ist `noreply@deine-domain`. Kommt
nichts an:

- im Dashboard unter **Anfragen** steht sie trotzdem – nichts geht verloren
- im Dashboard unter **Website** bei *Anfragen senden an* eine Adresse
  derselben Domain eintragen (z. B. `booking@reymond-tobias.ch`, in cPanel
  unter *Email Accounts* anlegen). Fremde Adressen wie gmail.com landen
  häufiger im Spam.

### Wenn die Unterseiten nicht gehen

Zeigt `/musik` einen 404-Fehler, ist `mod_rewrite` nicht aktiv. Zwei Wege:

1. In der `.htaccess` im Hauptordner die Zeile `# RewriteBase /` entstummen
   (das `#` entfernen).
2. Oder die Seiten über `index.php?p=musik` aufrufen – das funktioniert immer.

### Wenn das CMS in einem Unterordner liegen soll

Beispiel `public_html/neu`: in `.htaccess` die Zeile
`RewriteBase /neu` eintragen. Alles andere findet sich von selbst.

**Aber: die Website gehört eigentlich direkt in `public_html`.** Liegt sie
in einem Ordner, steht sie unter `deine-domain.ch/ordner/` – und jede
Unterseite bekommt den Ordner davor. Besonders verwirrend wird es, wenn der
Ordner `live` heisst: dann ist `deine-domain.ch/live` die *Startseite* und
die Liveseite liegt unter `deine-domain.ch/live/live`.

Falsch entpackt? Im cPanel-Dateimanager den Ordner öffnen, **alles
markieren** (auch die versteckten Dateien, siehe Schritt 4), **Move** nach
`public_html`, danach den leeren Ordner löschen.

---

## Sicherheit

Eingebaut ist:

- Passwort nur als Hash gespeichert (`password_hash`), nie im Klartext
- Anmeldebremse: nach fünf Fehlversuchen 15 Minuten Pause
- Token gegen untergeschobene Formulare (CSRF) bei jedem schreibenden Aufruf
- `data/` und `app/` sind per `.htaccess` und zusätzlicher `index.php` gesperrt
- Uploads: nur Bilder und Ton, Inhalt wird geprüft, im Ordner ist
  Skriptausführung abgeschaltet
- alle Ausgaben werden escaped, alle Eingaben gefiltert
- Spam-Falle im Kontaktformular

Was du selbst tun solltest:

1. **Passwort sofort ändern** – das Startpasswort steht in dieser Anleitung
   und damit möglicherweise auch anderswo.
2. **HTTPS erzwingen** (Schritt 6).
3. Noch sicherer: den Datenordner ausserhalb von `public_html` legen.
   Dazu neben `index.php` eine Datei `config.local.php` anlegen:

   ```php
   <?php
   define( 'RC_DATA', '/home/DEINBENUTZER/cms-daten' );
   ```

   Den Ordner im Dateimanager eine Ebene über `public_html` anlegen und die
   Dateien aus `data/` hineinschieben.

---

## Aufbau

```
cms/
├── index.php              Verteiler: welche Adresse zeigt was
├── .htaccess              saubere Adressen, Schutz, Zwischenspeicher
├── app/
│   ├── config.php         Pfade, Sitzung, kleine Helfer
│   ├── store.php          Lesen und Schreiben der JSON-Dateien
│   ├── auth.php           Anmeldung, Bremse, CSRF
│   ├── sections.php       welche Bausteine es gibt und welche Felder
│   ├── render.php         erzeugt das HTML der Abschnitte
│   ├── layout.php         Kopf, Navigation, Fuss
│   ├── api.php            Schnittstellen des Baukastens
│   ├── contact.php        Anfragen entgegennehmen
│   ├── upload.php         Dateien annehmen und prüfen
│   ├── live.php           Sendung, Vermittlung, Overlay, Chat
│   ├── defaults.php       Startinhalte
│   └── views/             login.php, editor.php, dashboard.php, live.php
├── assets/
│   ├── css/style.css      die Website
│   ├── css/editor.css     Anmeldung, Baukasten, Dashboard
│   ├── js/main.js         Animationen der Website
│   ├── js/player.js       Musikplayer
│   ├── js/contact.js      Formularprüfung
│   ├── js/motion.js       Wellen, Tiefe beim Scrollen, Takt
│   ├── js/canvas.js       im Rahmen: auswählen, ziehen, tippen
│   ├── js/editor.js       Werkzeugleiste, Modell, Speichern
│   ├── js/dashboard.js    Einstellungen
│   ├── js/live.js         Senden und Empfangen
│   ├── fonts/             Anton und Space Grotesk (lokal)
│   └── img/               Platzhalter, Cover, Favicon
├── data/                  site.json, users.json (entstehen beim ersten Start)
│                          live.json, chat.json, signal/ für die Sendung
└── uploads/               hochgeladene Bilder und Musik
```

Alle Inhalte stehen in **einer** Datei: `data/site.json`. Sicherung heisst
also: diese Datei kopieren. Beim Speichern legt das System zusätzlich
automatisch die letzten drei Stände unter `data/backups/` ab.

---

## Zurück auf Anfang

Alles löschen in `data/` (ausser `.htaccess` und `index.php`) – beim nächsten
Aufruf entsteht die Website neu, so wie ausgeliefert, samt Startzugang.
