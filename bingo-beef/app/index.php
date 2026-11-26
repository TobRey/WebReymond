<?php
/* BINGO BEEF – Einstieg. Läuft in jedem Unterordner, ohne Rewrite-Regeln. */
define('BB', 1);
require __DIR__ . '/lib/bootstrap.php';
header('Cache-Control: no-store, max-age=0');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');
header('X-Frame-Options: SAMEORIGIN');

$st = new Storage();
$ready = $st->init(true);
$h = fn($s) => htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
$v = BB_VERSION . '-' . substr((string)@filemtime(__DIR__ . '/assets/app.js') . @filemtime(__DIR__ . '/assets/app.css'), -8);
?><!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#f1dcb4">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="robots" content="noindex">
<title>BINGO BEEF</title>
<link rel="icon" href="assets/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="assets/icon.svg">
<link rel="preload" href="assets/fonts/press-start-2p.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/rubik.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="assets/app.css?v=<?= $h($v) ?>">
</head>
<body>
<?php if (!$ready): ?>
<main class="setup-err">
  <h1 class="logo"><span>BINGO</span><span>BEEF</span></h1>
  <section class="panel">
    <h2>Setup-Fehler: kein privater Speicher</h2>
    <p>Die App speichert Spielertokens und Raumzustände nur in einem Ordner, der nicht über das Web abrufbar ist. Ein solcher Ordner konnte nicht eingerichtet werden. Es wurden keine Spieldaten gespeichert.</p>
    <ul><?php foreach ($st->log as $l): ?><li><?= $h($l) ?></li><?php endforeach; ?></ul>
    <h3>So behebst du das</h3>
    <ol>
      <li>Lege im cPanel-Dateimanager einen Ordner <b>ausserhalb</b> von <code>public_html</code> an, z.&nbsp;B. <code>/home/DEINUSER/bingo-beef-data</code> (Rechte 755 oder 700).</li>
      <li>Trage den vollständigen Pfad in <code>config.php</code> ein: <code>define('BB_DATA_DIR', '/home/DEINUSER/bingo-beef-data');</code></li>
      <li>Lade diese Seite neu.</li>
    </ol>
    <p class="small">Server-Pfad dieser App: <code><?= $h(__DIR__) ?></code><br>DOCUMENT_ROOT: <code><?= $h($_SERVER['DOCUMENT_ROOT'] ?? '–') ?></code></p>
  </section>
</main>
<?php else: ?>
<div id="app" class="app" data-storage="<?= $h($st->mode) ?>"></div>
<noscript><p class="noscript">BINGO BEEF braucht JavaScript.</p></noscript>
<script src="assets/app.js?v=<?= $h($v) ?>"></script>
<?php endif; ?>
</body>
</html>
