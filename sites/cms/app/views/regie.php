<?php
/**
 * Regie – die Live-Steuerung.
 *
 * Hier wird der Bildschirm auf der Startseite ein- und ausgeschaltet, das
 * Overlay gewählt und bearbeitet und die Schlagzahl gesetzt, nach der sich
 * die Website bewegt.
 *
 * Gesendet wird nicht hier: das Bild geht aus rekordbox oder OBS zu
 * YouTube. Diese Seite sagt der Website nur, dass es etwas zu sehen gibt.
 */

declare(strict_types=1);

require_once RC_APP . '/live.php';

$rc_state  = rc_live_state();
$rc_emojis = rc_react_set();
?>
<!doctype html>
<html lang="de">
<head>
	<meta charset="utf-8" />
	<meta name="viewport" content="width=device-width, initial-scale=1" />
	<title>Regie – Live</title>
	<meta name="robots" content="noindex, nofollow" />
	<link rel="icon" href="<?php echo e( rc_url( 'assets/img/favicon.svg' ) ); ?>" type="image/svg+xml" />
	<link rel="preload" href="<?php echo e( rc_url( 'assets/fonts/anton-latin.woff2' ) ); ?>" as="font" type="font/woff2" crossorigin />
	<link rel="stylesheet" href="<?php echo e( rc_url( 'assets/css/style.css' ) ); ?>?v=<?php echo e( RC_VERSION ); ?>" />
	<link rel="stylesheet" href="<?php echo e( rc_url( 'assets/css/editor.css' ) ); ?>?v=<?php echo e( RC_VERSION ); ?>" />
</head>
<body class="rc-dash rc-regie">

<div class="grain" aria-hidden="true"></div>

<header class="rc-dash__bar">
	<span class="rc-bar__brand"><span class="brand__dot"></span> Regie</span>

	<div class="rc-bar__group">
		<a class="rc-btn" href="<?php echo e( rc_url( 'dashboard' ) ); ?>">Einstellungen</a>
		<a class="rc-btn" href="<?php echo e( rc_url( 'editor' ) ); ?>">Baukasten</a>
		<a class="rc-btn" href="<?php echo e( rc_url( '' ) ); ?>" target="_blank" rel="noopener">Website ansehen</a>
		<a class="rc-btn" href="<?php echo e( rc_url( 'logout' ) ); ?>">Abmelden</a>
	</div>
</header>

<main class="rc-dash__inner">

	<!-- ================= An und aus ================= -->
	<div class="rc-regie__top">
		<div>
			<h1 class="rc-dash__title">Live</h1>
			<p class="rc-dash__sub" id="rc-sub">
				Schaltet den Bildschirm auf der Startseite ein. Die Übertragung selbst
				startest du in rekordbox oder OBS Richtung YouTube.
			</p>
		</div>

		<div class="rc-regie__switch">
			<span class="rc-regie__lamp" id="rc-lamp" data-on="<?php echo $rc_state['live'] ? '1' : '0'; ?>"></span>
			<span class="rc-regie__zustand" id="rc-zustand"><?php echo $rc_state['live'] ? 'Auf Sendung' : 'Aus'; ?></span>
			<button class="rc-btn rc-btn--solid rc-regie__go" type="button" id="rc-go">
				<?php echo $rc_state['live'] ? 'Senden beenden' : 'Senden starten'; ?>
			</button>
		</div>
	</div>

	<p class="rc-regie__hinweis" id="rc-meldung" hidden></p>

	<div class="rc-regie__spalten">

		<!-- ================= Links: Vorschau und Takt ================= -->
		<div class="rc-regie__links">
		<div class="rc-card rc-regie__vorschau">
			<h2>Vorschau</h2>
			<p class="rc-card__hint">Genau das sehen die Gäste auf der Startseite.</p>

			<div class="live__screen" id="rc-vorschau">
				<div class="live__frame" id="rc-frame"></div>

				<div class="live__overlay" id="rc-overlay"
					data-form="<?php echo e( $rc_state['overlays'][ $rc_state['active'] ]['form'] ); ?>"
					data-pos="<?php echo e( $rc_state['overlays'][ $rc_state['active'] ]['pos'] ); ?>"
					data-size="<?php echo e( $rc_state['overlays'][ $rc_state['active'] ]['size'] ); ?>">
					<span class="live__overlay-logo" id="rc-ov-logo" aria-hidden="true"></span>
					<span class="live__overlay-text">
						<b class="live__overlay-name" id="rc-ov-name"></b>
						<span class="live__overlay-now" id="rc-ov-now"></span>
					</span>
				</div>

				<div class="live__ticker" id="rc-ticker" hidden><span></span></div>

				<div class="live__badge"><span class="live__dot"></span><b>Live</b>
					<span class="live__time" id="rc-time"></span></div>
			</div>

			<div class="rc-regie__reaktionen">
				<span class="rc-label">Reaktionen gerade</span>
				<div class="rc-regie__zaehler" id="rc-zaehler">
					<?php foreach ( $rc_emojis as $i => $emoji ) : ?>
						<span><?php echo $emoji; ?> <i id="rc-z-<?php echo (int) $i; ?>">0</i></span>
					<?php endforeach; ?>
				</div>
			</div>
		</div>

		<div class="rc-card">
				<h2>Takt</h2>
				<p class="rc-card__hint">
					Der Ton steckt im YouTube-Player, da kommt die Website nicht heran.
					Darum bewegt sie sich nach dieser Schlagzahl. In rekordbox steht sie
					oben – eintippen oder im Takt auf den Knopf klopfen.
				</p>

				<div class="rc-regie__bpm">
					<input type="number" id="r-bpm" min="60" max="200" step="1"
						value="<?php echo (int) $rc_state['bpm']; ?>" />
					<span class="rc-regie__bpm-label">BPM</span>
					<button class="rc-btn" type="button" id="r-tap">Takt klopfen</button>
					<span class="rc-regie__puls" id="r-puls" aria-hidden="true"></span>
				</div>
			</div>

		</div>

		<!-- ================= Rechts: Einstellungen ================= -->
		<div class="rc-regie__rechts">

			<div class="rc-card">
				<h2>Woher kommt das Bild</h2>
				<p class="rc-card__hint">
					Einmal eintragen, dann nie wieder: mit der Kanal-Kennung zeigt die
					Website automatisch die Übertragung, die gerade auf deinem Kanal läuft.
				</p>

				<div class="rc-grid">
					<div class="rc-field">
						<label for="r-source">Art</label>
						<select id="r-source">
							<option value="kanal"<?php echo 'kanal' === $rc_state['source'] ? ' selected' : ''; ?>>Kanal – immer die laufende Übertragung</option>
							<option value="video"<?php echo 'video' === $rc_state['source'] ? ' selected' : ''; ?>>Einzelnes Video</option>
						</select>
					</div>

					<div class="rc-field" id="r-kanal-feld">
						<label for="r-channel">YouTube-Kanal</label>
						<input type="text" id="r-channel" placeholder="UCxxxxxxxxxxxxxxxxxxxxxx"
							value="<?php echo e( $rc_state['channel'] ); ?>" />
						<span class="rc-hint">Kennung oder ganze Adresse des Kanals.</span>
					</div>

					<div class="rc-field" id="r-video-feld">
						<label for="r-video">Video oder Stream</label>
						<input type="text" id="r-video" placeholder="https://youtu.be/…"
							value="<?php echo e( $rc_state['video'] ); ?>" />
						<span class="rc-hint">Adresse oder Kennung der Übertragung.</span>
					</div>

					<div class="rc-field">
						<label for="r-title">Titel der Übertragung</label>
						<input type="text" id="r-title" maxlength="80" placeholder="Freitagnacht vom Pult"
							value="<?php echo e( $rc_state['title'] ); ?>" />
					</div>
				</div>
			</div>

			<div class="rc-card">
				<h2>Overlay</h2>
				<p class="rc-card__hint">
					Drei Vorlagen. Alles daran lässt sich ändern und speichern.
				</p>

				<div class="rc-regie__tabs" id="r-tabs">
					<?php foreach ( $rc_state['overlays'] as $id => $overlay ) : ?>
						<button type="button" data-id="<?php echo e( $id ); ?>"
							class="<?php echo $id === $rc_state['active'] ? 'is-active' : ''; ?>">
							<?php echo e( $overlay['label'] ); ?>
						</button>
					<?php endforeach; ?>
				</div>

				<div class="rc-grid">
					<div class="rc-field">
						<label for="o-label">Name der Vorlage</label>
						<input type="text" id="o-label" maxlength="24" />
					</div>
					<div class="rc-field">
						<label for="o-form">Form</label>
						<select id="o-form">
							<option value="leiste">Leiste – schmal</option>
							<option value="karte">Karte – mit Zeichen</option>
							<option value="balken">Balken – über die Breite</option>
						</select>
					</div>
					<div class="rc-field">
						<label for="o-name">Name</label>
						<input type="text" id="o-name" maxlength="40" />
					</div>
					<div class="rc-field">
						<label for="o-now">Jetzt läuft</label>
						<input type="text" id="o-now" maxlength="60" />
					</div>
					<div class="rc-field rc-field--wide">
						<label for="o-ticker">Laufband unten</label>
						<input type="text" id="o-ticker" maxlength="120" />
					</div>
					<div class="rc-field">
						<label for="o-pos">Ecke</label>
						<select id="o-pos">
							<option value="oben-links">oben links</option>
							<option value="oben-rechts">oben rechts</option>
							<option value="unten-links">unten links</option>
							<option value="unten-rechts">unten rechts</option>
						</select>
					</div>
					<div class="rc-field">
						<label for="o-size">Grösse</label>
						<select id="o-size">
							<option value="klein">klein</option>
							<option value="mittel">mittel</option>
							<option value="gross">gross</option>
						</select>
					</div>
					<div class="rc-field rc-field--wide">
						<label class="rc-switch">
							<span class="rc-label" style="margin:0">Zeichen davor</span>
							<input type="checkbox" id="o-logo" />
							<span class="rc-switch__track"></span>
						</label>
					</div>
				</div>

				<div class="rc-card__actions">
					<button class="rc-btn rc-btn--solid" type="button" id="r-save">Speichern</button>
					<button class="rc-btn" type="button" id="r-reset">Vorlagen zurücksetzen</button>
				</div>

				<p class="rc-card__hint rc-regie__obs">
					Soll das Overlay auch bei den Leuten ankommen, die direkt auf YouTube
					zuschauen, musst du es mitsenden: in OBS eine Browser-Quelle anlegen mit
					<code id="r-obs"><?php echo e( rc_abs_url( 'overlay' ) ); ?></code>,
					Breite 1920, Höhe 1080, Hintergrund bleibt durchsichtig.
					<button class="rc-btn rc-btn--klein" type="button" id="r-copy">Adresse kopieren</button>
				</p>
			</div>
		</div>
	</div>
</main>

<script>
	window.RC_REGIE = {
		base: <?php echo json_encode( rc_url( '' ) ); ?>,
		token: <?php echo json_encode( rc_csrf_token() ); ?>,
		state: <?php echo json_encode( $rc_state, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES ); ?>,
		emojis: <?php echo json_encode( $rc_emojis, JSON_UNESCAPED_UNICODE ); ?>
	};
</script>
<script src="<?php echo e( rc_url( 'assets/js/regie.js' ) ); ?>?v=<?php echo e( RC_VERSION ); ?>" defer></script>
</body>
</html>
