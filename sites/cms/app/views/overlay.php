<?php
/**
 * Nur das Overlay – durchsichtiger Hintergrund.
 *
 * Gedacht als Browser-Quelle in OBS: so landet das Overlay im Bild, das zu
 * YouTube geht, und nicht nur auf der eigenen Website. Die Seite holt sich
 * den Zustand alle zwei Sekunden; Änderungen in der Regie sind also sofort
 * im Stream zu sehen.
 */

declare(strict_types=1);

require_once RC_APP . '/live.php';

$rc_state   = rc_live_state();
$rc_overlay = $rc_state['overlays'][ $rc_state['active'] ];
?>
<!doctype html>
<html lang="de">
<head>
	<meta charset="utf-8" />
	<meta name="viewport" content="width=device-width, initial-scale=1" />
	<title>Overlay</title>
	<meta name="robots" content="noindex, nofollow" />
	<link rel="preload" href="<?php echo e( rc_url( 'assets/fonts/anton-latin.woff2' ) ); ?>" as="font" type="font/woff2" crossorigin />
	<link rel="stylesheet" href="<?php echo e( rc_url( 'assets/css/style.css' ) ); ?>?v=<?php echo e( RC_VERSION ); ?>" />
	<style>
		/* In OBS zählt nur das Overlay – alles andere wäre im Weg. */
		html, body { background: transparent !important; margin: 0; height: 100%; overflow: hidden; }
		.live__screen { position: fixed; inset: 0; border: 0; background: transparent; border-radius: 0; }
	</style>
</head>
<body class="rc-overlay-only">

<div class="live__screen" id="rc-screen">
	<div class="live__overlay" id="rc-overlay"
		data-form="<?php echo e( $rc_overlay['form'] ); ?>"
		data-pos="<?php echo e( $rc_overlay['pos'] ); ?>"
		data-size="<?php echo e( $rc_overlay['size'] ); ?>"
		<?php echo $rc_overlay['logo'] ? '' : 'data-nologo="1"'; ?>>
		<span class="live__overlay-logo" id="rc-ov-logo" aria-hidden="true"></span>
		<span class="live__overlay-text">
			<b class="live__overlay-name" id="rc-ov-name"><?php echo e( $rc_overlay['name'] ); ?></b>
			<span class="live__overlay-now" id="rc-ov-now"><?php echo e( $rc_overlay['now'] ); ?></span>
		</span>
	</div>

	<div class="live__ticker" id="rc-ticker" <?php echo $rc_overlay['ticker'] ? '' : 'hidden'; ?>>
		<span><?php echo e( $rc_overlay['ticker'] ); ?></span>
	</div>
</div>

<script>
	window.RC_OVERLAY = {
		base: <?php echo json_encode( rc_url( '' ) ); ?>
	};
</script>
<script src="<?php echo e( rc_url( 'assets/js/overlay.js' ) ); ?>?v=<?php echo e( RC_VERSION ); ?>" defer></script>
</body>
</html>
