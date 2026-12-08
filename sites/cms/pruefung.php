<?php
/**
 * Prüfung – findet heraus, warum es hakt.
 *
 * Diese Datei neben index.php legen und im Browser aufrufen:
 *   deine-domain.ch/pruefung.php
 *
 * Sie zeigt, was der Server kann, was fehlt und wo es klemmt – statt einer
 * leeren Fehlerseite. Nach getaner Arbeit wieder löschen.
 */

declare(strict_types=1);

ini_set( 'display_errors', '1' );
error_reporting( E_ALL );

header( 'Content-Type: text/html; charset=utf-8' );

$zeilen = array();

function pruef( string $was, bool $gut, string $text ): void {
	$GLOBALS['zeilen'][] = array( $was, $gut, $text );
}

/* --- Server ------------------------------------------------------------ */

pruef(
	'PHP-Version',
	version_compare( PHP_VERSION, '7.4', '>=' ),
	PHP_VERSION . ( version_compare( PHP_VERSION, '7.4', '>=' ) ? ' – passt' : ' – zu alt, im cPanel auf 8.1 stellen' )
);

$rewrite = function_exists( 'apache_get_modules' ) ? in_array( 'mod_rewrite', apache_get_modules(), true ) : null;
pruef(
	'Saubere Adressen (mod_rewrite)',
	false !== $rewrite,
	null === $rewrite ? 'nicht feststellbar – der Test unten sagt mehr' : ( $rewrite ? 'eingeschaltet' : 'fehlt' )
);

/* --- Dateien ----------------------------------------------------------- */

$noetig = array(
	'index.php',
	'.htaccess',
	'app/config.php',
	'app/store.php',
	'app/auth.php',
	'app/sections.php',
	'app/render.php',
	'app/layout.php',
	'app/api.php',
	'app/contact.php',
	'app/upload.php',
	'app/defaults.php',
	'app/live.php',
	'app/views/login.php',
	'app/views/editor.php',
	'app/views/dashboard.php',
	'app/views/live.php',
	'assets/css/style.css',
	'assets/css/editor.css',
	'assets/js/main.js',
	'assets/js/player.js',
	'assets/js/motion.js',
	'assets/js/live.js',
	'assets/js/editor.js',
	'assets/js/canvas.js',
	'assets/js/contact.js',
	'assets/js/dashboard.js',
);

$fehlen = array();

foreach ( $noetig as $datei ) {
	if ( ! is_file( __DIR__ . '/' . $datei ) ) {
		$fehlen[] = $datei;
	}
}

pruef(
	'Dateien vollständig',
	empty( $fehlen ),
	empty( $fehlen ) ? count( $noetig ) . ' Dateien da' : 'Es fehlen: ' . implode( ', ', $fehlen )
);

/* --- Der häufigste Stolperstein ---------------------------------------- */

$schatten = array();

foreach ( array( 'live', 'musik', 'kontakt', 'login', 'editor', 'dashboard' ) as $name ) {
	if ( is_dir( __DIR__ . '/' . $name ) ) {
		$schatten[] = $name . '/';
	}
}

pruef(
	'Kein Ordner steht einer Seite im Weg',
	empty( $schatten ),
	empty( $schatten )
		? 'in Ordnung'
		: 'Diese Ordner verdecken gleichnamige Seiten und müssen weg: ' . implode( ', ', $schatten )
);

/* --- Schreibrechte ----------------------------------------------------- */

foreach ( array( 'data', 'uploads' ) as $ordner ) {
	$pfad = __DIR__ . '/' . $ordner;
	$ok   = is_dir( $pfad ) && is_writable( $pfad );

	pruef(
		'Schreibrecht ' . $ordner . '/',
		$ok,
		$ok ? 'beschreibbar' : ( is_dir( $pfad ) ? 'nicht beschreibbar – im Dateimanager auf 755 setzen' : 'Ordner fehlt' )
	);
}

/* --- Das Programm selbst laden ----------------------------------------- */

$geladen = 'nicht versucht';

if ( empty( $fehlen ) ) {
	try {
		require_once __DIR__ . '/app/config.php';
		require_once RC_APP . '/store.php';
		require_once RC_APP . '/auth.php';
		require_once RC_APP . '/live.php';

		$state   = rc_live_state();
		$geladen = 'geladen, Liveseite antwortet (' . ( $state['live'] ? 'sendet gerade' : 'gerade aus' ) . ')';
		pruef( 'Programm startet', true, $geladen );
	} catch ( Throwable $fehler ) {
		pruef(
			'Programm startet',
			false,
			get_class( $fehler ) . ': ' . $fehler->getMessage() .
			' (' . basename( $fehler->getFile() ) . ', Zeile ' . $fehler->getLine() . ')'
		);
	}
}

$alles = true;

foreach ( $zeilen as $zeile ) {
	if ( ! $zeile[1] ) {
		$alles = false;
	}
}
?>
<!doctype html>
<html lang="de">
<head>
	<meta charset="utf-8" />
	<meta name="viewport" content="width=device-width, initial-scale=1" />
	<title>Prüfung</title>
	<meta name="robots" content="noindex, nofollow" />
	<style>
		body { margin: 0; padding: 2.5rem 1.25rem; background: #000; color: #e8e8e8;
			font: 15px/1.6 ui-sans-serif, system-ui, sans-serif; }
		.wrap { max-width: 780px; margin: 0 auto; }
		h1 { font-size: 1.6rem; letter-spacing: -0.02em; margin: 0 0 0.3rem; }
		p.sub { color: #8a8a8a; margin: 0 0 2rem; }
		ul { list-style: none; margin: 0; padding: 0; }
		li { display: flex; gap: 0.9rem; padding: 0.85rem 0; border-top: 1px solid #1c1c1c; }
		li:last-child { border-bottom: 1px solid #1c1c1c; }
		.zeichen { flex: 0 0 1.4rem; font-weight: 700; }
		.ja .zeichen { color: #e8e8e8; }
		.nein .zeichen { color: #ff4b3e; }
		b { display: block; font-weight: 600; }
		span.text { color: #9a9a9a; word-break: break-word; }
		.fazit { margin-top: 2rem; padding: 1.1rem 1.25rem; border: 1px solid #2a2a2a; }
		.fazit.nein { border-color: #ff4b3e; }
		code { background: #141414; padding: 0.1em 0.4em; }
	</style>
</head>
<body>
	<div class="wrap">
		<h1>Prüfung</h1>
		<p class="sub">Was der Server kann und was der Installation fehlt.</p>

		<ul>
			<?php foreach ( $zeilen as $zeile ) : ?>
				<li class="<?php echo $zeile[1] ? 'ja' : 'nein'; ?>">
					<span class="zeichen"><?php echo $zeile[1] ? '✓' : '✕'; ?></span>
					<span>
						<b><?php echo htmlspecialchars( $zeile[0], ENT_QUOTES, 'UTF-8' ); ?></b>
						<span class="text"><?php echo htmlspecialchars( $zeile[2], ENT_QUOTES, 'UTF-8' ); ?></span>
					</span>
				</li>
			<?php endforeach; ?>
		</ul>

		<div class="fazit <?php echo $alles ? 'ja' : 'nein'; ?>">
			<?php if ( $alles ) : ?>
				Alles in Ordnung. Diese Datei kannst du jetzt löschen.
			<?php else : ?>
				Die mit <strong>✕</strong> markierten Punkte zuerst erledigen, dann diese Seite
				neu laden. Danach <code>pruefung.php</code> wieder löschen.
			<?php endif; ?>
		</div>
	</div>
</body>
</html>
