<?php
if (!defined('BB')) { http_response_code(404); exit; }
if (PHP_VERSION_ID < 80000) { http_response_code(500); echo 'BINGO BEEF benötigt PHP 8.0 oder neuer.'; exit; }
require __DIR__ . '/../config.php';
require __DIR__ . '/storage.php';
require __DIR__ . '/game.php';
const BB_VERSION = '2.0.0';
