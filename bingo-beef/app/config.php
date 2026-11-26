<?php
/*
 * BINGO BEEF – Konfiguration
 *
 * BB_DATA_DIR: Absoluter Pfad zum PRIVATEN Speicherordner (ausserhalb von public_html).
 *   Leer lassen = automatische Erkennung (empfohlen):
 *   1. <Home-Verzeichnis>/bingo-beef-data/<Installations-ID>  (ausserhalb des Webroots)
 *   2. Notlösung: Ordner "data" in diesem App-Ordner, gesperrt per .htaccess
 *      und per HTTP-Test geprüft. Schlägt der Test fehl, zeigt die App einen Setup-Fehler.
 *   Beispiel: define('BB_DATA_DIR', '/home/meinuser/bingo-beef-data');
 */
if (!defined('BB')) { http_response_code(404); exit; }

define('BB_DATA_DIR', '');

// Zeitfaktor nur für Tests (1 = normale Geschwindigkeit).
define('BB_TIME_SCALE', 1.0);

// Räume werden nach so vielen Sekunden ohne Aktivität gelöscht.
define('BB_ROOM_TTL', 6 * 3600);
