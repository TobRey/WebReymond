<?php
/**
 * Live – Zustand, Overlays und Reaktionen.
 *
 * Gesendet wird nicht über diesen Server: das Bild geht von rekordbox oder
 * OBS zu YouTube, die Website bindet den YouTube-Player ein. Hier liegt nur,
 * was die Website davon wissen muss – ob gerade gesendet wird, welches
 * Overlay gilt, in welchem Takt sich die Seite bewegt und welche Reaktionen
 * zuletzt gekommen sind.
 *
 * Ablage:
 *   data/live.json         Zustand und die drei Overlays
 *   data/reaktionen.json   die letzten Emojis mit Zeitstempel
 */

declare(strict_types=1);

/** Reaktionen, die älter sind, interessieren niemanden mehr. */
const RC_REACT_TTL = 25;

/** So viele Reaktionen werden überhaupt aufbewahrt. */
const RC_REACT_MAX = 160;

/** Kürzester Abstand zwischen zwei Reaktionen desselben Gastes. */
const RC_REACT_PAUSE = 0.4;

/** Reaktionen pro Gast und Minute. */
const RC_REACT_PRO_MINUTE = 40;

/**
 * Die Emojis, die es gibt. Gespeichert wird nur die Nummer – damit kann
 * niemand eigenen Text in die Datei schreiben.
 */
function rc_react_set(): array {
	return array( '🔥', '🙌', '❤️', '⚡', '😮', '🎧' );
}

function rc_live_file(): string {
	return RC_DATA . '/live.json';
}

function rc_react_file(): string {
	return RC_DATA . '/reaktionen.json';
}

/**
 * Die drei Overlays, wie sie ausgeliefert werden.
 *
 * Alle drei sind vollständig bearbeitbar; das hier ist nur der Anfang.
 */
function rc_live_overlay_presets(): array {
	$name = (string) rc_setting( 'siteName', 'DJ Atze' );

	return array(
		'leiste' => array(
			'label'  => 'Leiste',
			'form'   => 'leiste',
			'name'   => $name,
			'now'    => '',
			'ticker' => '',
			'pos'    => 'unten-links',
			'size'   => 'mittel',
			'logo'   => true,
		),
		'karte'  => array(
			'label'  => 'Karte',
			'form'   => 'karte',
			'name'   => $name,
			'now'    => 'Live vom Pult',
			'ticker' => '',
			'pos'    => 'unten-rechts',
			'size'   => 'mittel',
			'logo'   => true,
		),
		'balken' => array(
			'label'  => 'Balken',
			'form'   => 'balken',
			'name'   => $name,
			'now'    => '',
			'ticker' => 'Booking offen · booking@reymond-tobias.ch',
			'pos'    => 'unten-links',
			'size'   => 'gross',
			'logo'   => false,
		),
	);
}

/**
 * Ein einzelnes Overlay auf gültige Werte bringen.
 */
function rc_live_overlay_clean( array $raw, array $fallback ): array {
	$positionen = array( 'oben-links', 'oben-rechts', 'unten-links', 'unten-rechts' );
	$groessen   = array( 'klein', 'mittel', 'gross' );
	$formen     = array( 'leiste', 'karte', 'balken' );

	$kurz = function ( $wert, int $max ) {
		return mb_substr( trim( (string) $wert ), 0, $max );
	};

	return array(
		'label'  => $kurz( rc_get( $raw, 'label', $fallback['label'] ), 24 ),
		'form'   => in_array( rc_get( $raw, 'form' ), $formen, true ) ? (string) $raw['form'] : $fallback['form'],
		'name'   => $kurz( rc_get( $raw, 'name', $fallback['name'] ), 40 ),
		'now'    => $kurz( rc_get( $raw, 'now', $fallback['now'] ), 60 ),
		'ticker' => $kurz( rc_get( $raw, 'ticker', $fallback['ticker'] ), 120 ),
		'pos'    => in_array( rc_get( $raw, 'pos' ), $positionen, true ) ? (string) $raw['pos'] : $fallback['pos'],
		'size'   => in_array( rc_get( $raw, 'size' ), $groessen, true ) ? (string) $raw['size'] : $fallback['size'],
		'logo'   => ! empty( $raw['logo'] ),
	);
}

/**
 * Der gespeicherte Zustand, immer vollständig.
 */
function rc_live_state(): array {
	$gespeichert = rc_read_json( rc_live_file() );
	$presets     = rc_live_overlay_presets();

	$state = array_merge(
		array(
			'live'    => false,
			'since'   => 0,
			'title'   => '',
			'source'  => 'kanal',
			'channel' => '',
			'video'   => '',
			'bpm'     => 128,
			'active'  => 'balken',
			'overlays' => array(),
		),
		$gespeichert
	);

	// Fehlt ein Overlay in der Datei, springt die Voreinstellung ein.
	$overlays = array();

	foreach ( $presets as $id => $preset ) {
		$eigen         = isset( $state['overlays'][ $id ] ) && is_array( $state['overlays'][ $id ] )
			? $state['overlays'][ $id ]
			: array();
		$overlays[ $id ] = rc_live_overlay_clean( $eigen, $preset );
	}

	$state['overlays'] = $overlays;
	$state['live']     = ! empty( $state['live'] );
	$state['bpm']      = max( 60, min( 200, (int) $state['bpm'] ) );

	if ( ! isset( $overlays[ $state['active'] ] ) ) {
		$state['active'] = 'balken';
	}

	return $state;
}

function rc_live_save( array $state ): bool {
	return rc_write_json( rc_live_file(), $state );
}

/**
 * Aus einer Eingabe die YouTube-Kennung holen.
 *
 * Erlaubt ist alles, was man üblicherweise kopiert: die nackte Kennung,
 * youtu.be/…, /watch?v=…, /live/… und /channel/… .
 */
function rc_youtube_id( string $eingabe, string $art ): string {
	$eingabe = trim( $eingabe );

	if ( '' === $eingabe ) {
		return '';
	}

	$muster = 'kanal' === $art
		? array( '~/channel/([A-Za-z0-9_-]{10,})~', '~^(UC[A-Za-z0-9_-]{10,})$~' )
		: array( '~[?&]v=([A-Za-z0-9_-]{6,})~', '~youtu\.be/([A-Za-z0-9_-]{6,})~', '~/live/([A-Za-z0-9_-]{6,})~', '~/embed/([A-Za-z0-9_-]{6,})~', '~^([A-Za-z0-9_-]{6,})$~' );

	foreach ( $muster as $regex ) {
		if ( preg_match( $regex, $eingabe, $treffer ) ) {
			return $treffer[1];
		}
	}

	return '';
}

/**
 * Die Adresse für den eingebetteten Player.
 *
 * Kanal: zeigt immer die laufende Übertragung dieses Kanals – einmal
 * eintragen, nie wieder anfassen. Video: eine bestimmte Übertragung.
 */
function rc_live_embed( array $state, bool $ton = false ): string {
	$gemeinsam = '&autoplay=1&playsinline=1&rel=0&modestbranding=1&mute=' . ( $ton ? '0' : '1' );

	if ( 'kanal' === $state['source'] && '' !== $state['channel'] ) {
		return 'https://www.youtube.com/embed/live_stream?channel=' . rawurlencode( $state['channel'] ) . $gemeinsam;
	}

	if ( '' !== $state['video'] ) {
		return 'https://www.youtube-nocookie.com/embed/' . rawurlencode( $state['video'] ) . '?' . ltrim( $gemeinsam, '&' );
	}

	return '';
}

/* -------------------------------------------------------------------------
 * Reaktionen
 * ---------------------------------------------------------------------- */

/**
 * Die Reaktionen der letzten Sekunden.
 */
function rc_react_recent( float $seit = 0 ): array {
	$alle  = rc_read_json( rc_react_file() );
	$liste = isset( $alle['items'] ) && is_array( $alle['items'] ) ? $alle['items'] : array();
	$jetzt = microtime( true );
	$raus  = array();

	foreach ( $liste as $eintrag ) {
		$t = (float) rc_get( $eintrag, 't', 0 );

		if ( $t <= $seit || $t < $jetzt - RC_REACT_TTL ) {
			continue;
		}

		$raus[] = array( 'e' => (int) rc_get( $eintrag, 'e', 0 ), 't' => $t );
	}

	return $raus;
}

/**
 * Eine Reaktion aufnehmen. Gibt false zurück, wenn zu schnell geklopft wird.
 */
function rc_react_add( int $emoji ): bool {
	if ( $emoji < 0 || $emoji >= count( rc_react_set() ) ) {
		return false;
	}

	$jetzt = microtime( true );
	$datei = RC_DATA . '/reaktionslimit.json';
	$limit = rc_read_json( $datei );
	$key   = substr( hash( 'sha256', rc_client_key() ), 0, 16 );
	$mein  = isset( $limit[ $key ] ) && is_array( $limit[ $key ] ) ? $limit[ $key ] : array( 'last' => 0, 'count' => 0, 'from' => $jetzt );

	if ( $jetzt - (float) $mein['last'] < RC_REACT_PAUSE ) {
		return false;
	}

	if ( $jetzt - (float) $mein['from'] > 60 ) {
		$mein['from']  = $jetzt;
		$mein['count'] = 0;
	}

	if ( (int) $mein['count'] >= RC_REACT_PRO_MINUTE ) {
		return false;
	}

	$mein['last']  = $jetzt;
	$mein['count'] = (int) $mein['count'] + 1;
	$limit[ $key ] = $mein;

	// Alte Einträge wegräumen, damit die Datei nicht wächst.
	foreach ( $limit as $fremd => $wert ) {
		if ( ! is_array( $wert ) || $jetzt - (float) rc_get( $wert, 'last', 0 ) > 300 ) {
			unset( $limit[ $fremd ] );
		}
	}

	rc_write_json( $datei, $limit );

	$alle  = rc_read_json( rc_react_file() );
	$liste = isset( $alle['items'] ) && is_array( $alle['items'] ) ? $alle['items'] : array();

	$liste[] = array( 'e' => $emoji, 't' => round( $jetzt, 2 ) );

	if ( count( $liste ) > RC_REACT_MAX ) {
		$liste = array_slice( $liste, -RC_REACT_MAX );
	}

	return rc_write_json( rc_react_file(), array( 'items' => $liste ) );
}

/* -------------------------------------------------------------------------
 * Schnittstelle
 * ---------------------------------------------------------------------- */

/**
 * Alles, was der Browser eines Gastes wissen muss.
 */
function rc_live_public( array $state, float $seit = 0 ): array {
	$overlay = $state['overlays'][ $state['active'] ];

	return array(
		'live'      => $state['live'],
		'since'     => (int) $state['since'],
		'title'     => (string) $state['title'],
		'bpm'       => (int) $state['bpm'],
		'embed'     => $state['live'] ? rc_live_embed( $state ) : '',
		'embedTon'  => $state['live'] ? rc_live_embed( $state, true ) : '',
		'overlay'   => $overlay,
		'emojis'    => rc_react_set(),
		'reactions' => rc_react_recent( $seit ),
		'now'       => round( microtime( true ), 2 ),
	);
}

/**
 * Verteiler für /api/live/…
 */
function rc_live_api( string $action ): void {
	$input = rc_input();
	$owner = rc_logged_in();
	$token = isset( $input['csrf'] ) ? (string) $input['csrf'] : ( $_SERVER['HTTP_X_RC_TOKEN'] ?? null );

	$schreibend = array( 'start', 'stop', 'speichern', 'zuruecksetzen' );

	if ( in_array( $action, $schreibend, true ) ) {
		if ( ! $owner ) {
			rc_json( array( 'error' => 'Nicht angemeldet.' ), 401 );
		}

		if ( ! rc_csrf_ok( is_string( $token ) ? $token : null ) ) {
			rc_json( array( 'error' => 'Sitzung abgelaufen. Bitte neu anmelden.' ), 403 );
		}
	}

	$state = rc_live_state();

	switch ( $action ) {
		case 'state':
			$seit = isset( $_GET['seit'] ) ? (float) $_GET['seit'] : 0;
			rc_json( rc_live_public( $state, $seit ) );
			break;

		case 'start':
			$state['live']  = true;
			$state['since'] = time();
			$state['title'] = mb_substr( trim( (string) rc_get( $input, 'title', $state['title'] ) ), 0, 80 );
			rc_live_save( $state );
			rc_json( array( 'ok' => true, 'state' => rc_live_public( $state ) ) );
			break;

		case 'stop':
			$state['live']  = false;
			$state['since'] = 0;
			rc_live_save( $state );
			rc_json( array( 'ok' => true, 'state' => rc_live_public( $state ) ) );
			break;

		case 'speichern':
			$state['title']   = mb_substr( trim( (string) rc_get( $input, 'title', $state['title'] ) ), 0, 80 );
			$state['source']  = 'video' === rc_get( $input, 'source' ) ? 'video' : 'kanal';
			$state['channel'] = rc_youtube_id( (string) rc_get( $input, 'channel', $state['channel'] ), 'kanal' );
			$state['video']   = rc_youtube_id( (string) rc_get( $input, 'video', $state['video'] ), 'video' );
			$state['bpm']     = max( 60, min( 200, (int) rc_get( $input, 'bpm', $state['bpm'] ) ) );

			if ( isset( $state['overlays'][ (string) rc_get( $input, 'active', '' ) ] ) ) {
				$state['active'] = (string) $input['active'];
			}

			$presets = rc_live_overlay_presets();

			foreach ( (array) rc_get( $input, 'overlays', array() ) as $id => $werte ) {
				if ( ! isset( $state['overlays'][ $id ] ) || ! is_array( $werte ) ) {
					continue;
				}

				$state['overlays'][ $id ] = rc_live_overlay_clean( $werte, $presets[ $id ] );
			}

			rc_live_save( $state );
			rc_json( array( 'ok' => true, 'state' => rc_live_public( $state ) ) );
			break;

		case 'reaktion':
			if ( ! $state['live'] ) {
				rc_json( array( 'ok' => false, 'error' => 'Gerade läuft nichts.' ), 409 );
			}

			$ok = rc_react_add( (int) rc_get( $input, 'e', -1 ) );
			rc_json( array( 'ok' => $ok ), $ok ? 200 : 429 );
			break;

		case 'zuruecksetzen':
			$presets           = rc_live_overlay_presets();
			$state['overlays'] = $presets;
			rc_live_save( $state );
			rc_json( array( 'ok' => true, 'state' => rc_live_public( $state ), 'overlays' => $state['overlays'] ) );
			break;

		default:
			rc_json( array( 'error' => 'Unbekannt.' ), 404 );
	}
}
