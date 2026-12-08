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
| `http://localhost:8000/regie` | Live steuern |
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
| Live | Bildschirm mit dem Stream. Erscheint nur, wenn gesendet wird. |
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
- **Regie** – eigene Seite: senden, Overlay, Takt (siehe unten)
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

Läuft eine **Übertragung**, gibt die Schlagzahl aus der Regie den Takt vor –
der Ton im YouTube-Player lässt sich nicht messen, also wird gezählt statt
gehört.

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

Gesendet wird über YouTube, angezeigt wird es auf der eigenen Seite. Das
Bild geht von rekordbox oder OBS zu YouTube, die Website bindet den Player
ein und legt das eigene Overlay darüber. Kein Chat, keine Anmeldung – wer
vorbeikommt, schaut einfach zu.

**Der Bildschirm ist normalerweise nicht da.** Er steht erst auf der
Startseite, wenn in der Regie gesendet wird, und verschwindet danach
wieder. Niemand sieht ein totes Fenster.

### Einmal einrichten

1. Anmelden, dann **`/regie`** aufrufen.
2. Unter *Woher kommt das Bild* die **Kanal-Kennung** eintragen
   (`UC…`, oder die ganze Kanal-Adresse – der Rest wird herausgelöst).
   Damit zeigt die Website immer die Übertragung, die gerade auf dem Kanal
   läuft: einmal eintragen, nie wieder anfassen.
   Wer lieber je Sendung eine feste Adresse einträgt, stellt *Art* auf
   **Einzelnes Video** und fügt den Link ein.
3. **Speichern.**

### Jeder Abend

1. In rekordbox oder OBS die Übertragung zu YouTube starten.
2. In der Regie **Titel** eintragen, die **Schlagzahl** setzen und
   **Senden starten** drücken.
3. Fertig – der Bildschirm steht auf der Startseite. Zum Schluss
   **Senden beenden**, dann ist er wieder weg.

Das Umlegen des Schalters startet die Übertragung bei YouTube *nicht*.
Es sagt der Website nur, dass es etwas zu sehen gibt.

### Takt

Der Ton steckt im YouTube-Player, und in einen fremden Rahmen kann kein
Programm hineinhören. Die Seite bewegt sich deshalb nicht nach dem
gemessenen Ton, sondern nach der Schlagzahl aus der Regie – eintippen oder
im Takt auf **Takt klopfen** drücken. In rekordbox steht die Zahl oben am
Deck. Damit atmen Abschnitte, Kanten und der Bildschirm im Takt, genau wie
beim eigenen Player.

### Overlay

Drei Vorlagen, alle vollständig bearbeitbar und speicherbar:

| Vorlage | Aussehen |
|---|---|
| Leiste | nur Schrift mit einem Strich davor |
| Karte | abgesetzter Block mit Zeichen |
| Balken | breiter Streifen über die ganze Breite |

Dazu: Name, „jetzt läuft“, Laufband unten, Ecke, Grösse, Zeichen an oder
aus. Die Vorschau links zeigt sofort, was dabei herauskommt; gespeichert
wird auf Knopfdruck. **Vorlagen zurücksetzen** holt den Auslieferungsstand
zurück.

Auf der Website liegt das Overlay über dem Player. Wer direkt auf YouTube
zuschaut, sieht es so nicht – dafür muss es mitgesendet werden: in OBS eine
**Browser-Quelle** anlegen mit der Adresse `deine-domain.ch/overlay`,
Breite 1920, Höhe 1080. Der Hintergrund ist durchsichtig, und Änderungen
aus der Regie sind nach zwei Sekunden im Bild.

### Reaktionen

Statt Chat: sechs Knöpfe. Wer tippt, schickt ein Emoji – und es steigt bei
**allen** über den Bildschirm, nicht nur beim Absender. Keine Namen, keine
Anmeldung, nichts zu moderieren. Gegen Dauerfeuer gibt es eine Bremse:
höchstens alle 0,4 Sekunden und 40 Reaktionen pro Minute und Gerät. Die
Regie zählt mit.

Wer keine Reaktionen will, schaltet sie im Baukasten am Live-Abschnitt ab.

### Was du wissen musst

- **HTTPS ist Pflicht**, sonst warnt der Browser und YouTube bettet nicht
  sauber ein. Die mitgelieferte `.htaccess` leitet darum alles auf https um.
  Falls das Zertifikat noch nicht fertig ist: die drei Zeilen unter
  *Immer https* mit einer Raute stilllegen, sonst ist die Seite nicht
  erreichbar.
- **YouTube trägt die Zuschauer**, nicht dein Webhosting. Egal ob drei oder
  dreitausend zuschauen – deine Leitung sendet genau einmal, zu YouTube.
- **Die Verzögerung kommt von YouTube.** Je nach Einstellung dort sind das
  5 bis 30 Sekunden. Für Reaktionen reicht das; wer es knapper will, stellt
  die Übertragung bei YouTube auf *geringe Latenz*.
- Der Schalter in der Regie und der Zustand bei YouTube sind zwei Dinge.
  Vergisst man das Beenden, zeigt die Website ein Standbild des Players.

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

**Besser ist direkt `public_html`.** Liegt die Website in einem Ordner,
steht sie unter `deine-domain.ch/ordner/`, und jede Unterseite bekommt den
Ordner davor. Und Vorsicht: **ein echter Ordner gewinnt immer gegen eine
Seite.** Heisst ein Ordner `regie`, `musik` oder `kontakt`, ist die
gleichnamige Seite nicht mehr erreichbar – im besten Fall mit 403, im
schlechtesten mit einem 500er.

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
│   ├── defaults.php       Startinhalte
│   ├── live.php           Live: Zustand, Overlays, Reaktionen
│   └── views/             login.php, editor.php, dashboard.php,
│                           regie.php, overlay.php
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
│   ├── js/live.js         Bildschirm, Reaktionen, Takt
│   ├── js/regie.js        die Live-Steuerung
│   ├── js/overlay.js      das Overlay für OBS
│   ├── fonts/             Anton und Space Grotesk (lokal)
│   └── img/               Platzhalter, Cover, Favicon
├── data/                  site.json, users.json (entstehen beim ersten Start)
│                          live.json, reaktionen.json für die Übertragung
└── uploads/               hochgeladene Bilder und Musik
```

Alle Inhalte stehen in **einer** Datei: `data/site.json`. Sicherung heisst
also: diese Datei kopieren. Beim Speichern legt das System zusätzlich
automatisch die letzten drei Stände unter `data/backups/` ab.

---

## Zurück auf Anfang

Alles löschen in `data/` (ausser `.htaccess` und `index.php`) – beim nächsten
Aufruf entsteht die Website neu, so wie ausgeliefert, samt Startzugang.
