<?php
/**
 * Live – Übertragung, Vermittlung, Chat und Overlay.
 *
 * Das Video geht nicht über diesen Server. Der Browser am DJ-Pult baut zu
 * jedem Zuschauer eine Direktverbindung auf (WebRTC); hier werden nur die
 * Handschläge ausgetauscht, die dafür nötig sind – ein paar Kilobyte.
 *
 * Ablage:
 *   data/live.json      Zustand: läuft gerade, seit wann, Overlay
 *   data/chat.json      die letzten Nachrichten
 *   data/signal/        je eine Datei pro Zuschauer, wird selbst aufgeräumt
 */

declare(strict_types=1);

/** Wie lange eine Vermittlungsdatei gilt, bevor sie weggeräumt wird. */
const RC_SIGNAL_TTL = 90;

/** Wie lange ein Zuschauer ohne Lebenszeichen mitgezählt wird. */
const RC_VIEWER_TTL = 25;

/**
 * Pfad zur Zustandsdatei.
 */
function rc_live_file(): string {
	return RC_DATA . '/live.json';
}

/**
 * Zustand lesen – mit allen Feldern, auch wenn die Datei noch fehlt.
 */
function rc_live_state(): array {
	$state = rc_read_json( rc_live_file() );

	return array_merge(
		array(
			'live'    => false,
			'since'   => 0,
			'title'   => '',
			'viewers' => array(),
			'overlay' => rc_live_overlay_defaults(),
		),
		$state
	);
}

/**
 * Die Voreinstellung des Overlays.
 */
function rc_live_overlay_defaults(): array {
	return array(
		'show'   => true,
		'name'   => (string) rc_setting( 'siteName', '' ),
		'now'    => '',
		'ticker' => '',
		'pos'    => 'unten-links',
		'size'   => 'mittel',
		'logo'   => true,
	);
}

/**
 * Zustand schreiben.
 */
function rc_live_save( array $state ): bool {
	return rc_write_json( rc_live_file(), $state );
}

/**
 * Abgelaufene Zuschauer und alte Vermittlungsdateien entfernen.
 */
function rc_live_cleanup( array $state ): array {
	$now = time();

	foreach ( (array) $state['viewers'] as $id => $seen ) {
		if ( $seen < $now - RC_VIEWER_TTL ) {
			unset( $state['viewers'][ $id ] );
		}
	}

	$dir = RC_DATA . '/signal';

	if ( is_dir( $dir ) ) {
		foreach ( (array) glob( $dir . '/*.json' ) as $file ) {
			if ( filemtime( (string) $file ) < $now - RC_SIGNAL_TTL ) {
				unlink( (string) $file );
			}
		}
	}

	return $state;
}

/**
 * Datei eines Zuschauers in der Vermittlung.
 */
function rc_signal_file( string $id ): string {
	$id = preg_replace( '/[^a-z0-9]/', '', strtolower( $id ) );

	return RC_DATA . '/signal/' . substr( (string) $id, 0, 32 ) . '.json';
}

/**
 * Verteiler für alles unter /api/live/…
 */
function rc_live_api( string $action ): void {
	$input = rc_input();

	// Schreibende Eingriffe am Pult verlangen Anmeldung und Token.
	$owner = array( 'start', 'stop', 'answer', 'overlay', 'chat-clear', 'chat-remove' );

	if ( in_array( $action, $owner, true ) ) {
		if ( ! rc_logged_in() ) {
			rc_json( array( 'error' => 'Nicht angemeldet.' ), 401 );
		}

		$token = isset( $input['csrf'] ) ? (string) $input['csrf'] : ( $_SERVER['HTTP_X_RC_TOKEN'] ?? null );

		if ( ! rc_csrf_ok( is_string( $token ) ? $token : null ) ) {
			rc_json( array( 'error' => 'Sitzung abgelaufen.' ), 403 );
		}
	}

	switch ( $action ) {
		case 'state':
			rc_live_state_api();
			break;

		case 'start':
			rc_live_start( $input );
			break;

		case 'stop':
			rc_live_stop();
			break;

		case 'join':
			rc_live_join( $input );
			break;

		case 'offers':
			rc_live_offers();
			break;

		case 'answer':
			rc_live_answer( $input );
			break;

		case 'poll':
			rc_live_poll();
			break;

		case 'ice':
			rc_live_ice( $input );
			break;

		case 'overlay':
			rc_live_overlay( $input );
			break;

		case 'chat':
			rc_live_chat( $input );
			break;

		case 'chat-clear':
			rc_write_json( RC_DATA . '/chat.json', array() );
			rc_json( array( 'ok' => true ) );
			break;

		default:
			rc_json( array( 'error' => 'Unbekannter Aufruf.' ), 404 );
	}
}

/* -------------------------------------------------------------------------
 * Zustand
 * ---------------------------------------------------------------------- */

/**
 * Was läuft gerade? Diese Auskunft holen sich Startseite und Liveseite.
 */
function rc_live_state_api(): void {
	$state = rc_live_cleanup( rc_live_state() );

	// Wer fragt, zählt als Zuschauer – aber nur, wenn er es sagt.
	$viewer = isset( $_GET['viewer'] ) ? preg_replace( '/[^a-z0-9]/', '', strtolower( (string) $_GET['viewer'] ) ) : '';

	if ( $viewer ) {
		$state['viewers'][ substr( $viewer, 0, 32 ) ] = time();
	}

	rc_live_save( $state );

	rc_json(
		array(
			'live'     => (bool) $state['live'],
			'since'    => (int) $state['since'],
			'title'    => (string) $state['title'],
			'viewers'  => count( (array) $state['viewers'] ),
			'overlay'  => $state['overlay'],
			'external' => rc_setting( 'live.external', array( 'mode' => 'kein', 'url' => '' ) ),
			'chatOn'   => (bool) rc_setting( 'live.chat', true ),
			'stun'     => (string) rc_setting( 'live.stun', 'stun:stun.l.google.com:19302' ),
		)
	);
}

/**
 * Übertragung beginnen.
 */
function rc_live_start( array $input ): void {
	$state            = rc_live_state();
	$state['live']    = true;
	$state['since']   = time();
	$state['title']   = rc_text( rc_get( $input, 'title' ) );
	$state['viewers'] = array();

	if ( ! is_dir( RC_DATA . '/signal' ) ) {
		mkdir( RC_DATA . '/signal', 0755, true );
	}

	rc_live_save( $state );
	rc_json( array( 'ok' => true, 'since' => $state['since'] ) );
}

/**
 * Übertragung beenden und die Vermittlung leeren.
 */
function rc_live_stop(): void {
	$state            = rc_live_state();
	$state['live']    = false;
	$state['viewers'] = array();

	foreach ( (array) glob( RC_DATA . '/signal/*.json' ) as $file ) {
		unlink( (string) $file );
	}

	rc_live_save( $state );
	rc_json( array( 'ok' => true ) );
}

/* -------------------------------------------------------------------------
 * Vermittlung
 *
 * Der Zuschauer legt sein Angebot ab, das Pult antwortet darauf. Beide
 * hängen danach ihre Netzwerkwege (ICE) an dieselbe Datei.
 * ---------------------------------------------------------------------- */

/**
 * Zuschauer meldet sich mit seinem Angebot an.
 */
function rc_live_join( array $input ): void {
	$state = rc_live_state();

	if ( empty( $state['live'] ) ) {
		rc_json( array( 'error' => 'Gerade läuft keine Übertragung.' ), 409 );
	}

	$id    = bin2hex( random_bytes( 8 ) );
	$offer = rc_get( $input, 'offer' );

	if ( ! is_array( $offer ) || empty( $offer['sdp'] ) ) {
		rc_json( array( 'error' => 'Kein gültiges Angebot.' ), 400 );
	}

	if ( ! is_dir( RC_DATA . '/signal' ) ) {
		mkdir( RC_DATA . '/signal', 0755, true );
	}

	// Mehr als zwanzig gleichzeitige Verbindungen hält keine Leitung aus.
	if ( count( (array) glob( RC_DATA . '/signal/*.json' ) ) > 20 ) {
		rc_json( array( 'error' => 'Gerade sind zu viele Zuschauer verbunden.' ), 503 );
	}

	rc_write_json(
		rc_signal_file( $id ),
		array(
			'id'      => $id,
			'offer'   => array( 'type' => 'offer', 'sdp' => (string) $offer['sdp'] ),
			'answer'  => null,
			'ice_v'   => array(),
			'ice_b'   => array(),
			'created' => time(),
		)
	);

	rc_json( array( 'ok' => true, 'id' => $id ) );
}

/**
 * Das Pult holt sich alle Angebote, die noch keine Antwort haben.
 */
function rc_live_offers(): void {
	$out = array();

	foreach ( (array) glob( RC_DATA . '/signal/*.json' ) as $file ) {
		$entry = rc_read_json( (string) $file );

		if ( $entry && empty( $entry['answer'] ) ) {
			$out[] = array( 'id' => $entry['id'], 'offer' => $entry['offer'] );
		}
	}

	rc_json( array( 'offers' => $out ) );
}

/**
 * Das Pult legt seine Antwort ab.
 */
function rc_live_answer( array $input ): void {
	$id   = (string) rc_get( $input, 'id' );
	$file = rc_signal_file( $id );

	if ( ! file_exists( $file ) ) {
		rc_json( array( 'error' => 'Unbekannter Zuschauer.' ), 404 );
	}

	$entry           = rc_read_json( $file );
	$answer          = rc_get( $input, 'answer' );
	$entry['answer'] = array( 'type' => 'answer', 'sdp' => (string) rc_get( (array) $answer, 'sdp' ) );

	rc_write_json( $file, $entry );
	rc_json( array( 'ok' => true ) );
}

/**
 * Beide Seiten fragen hier nach: Gibt es etwas Neues für mich?
 */
function rc_live_poll(): void {
	$id   = isset( $_GET['id'] ) ? (string) $_GET['id'] : '';
	$role = isset( $_GET['role'] ) && 'pult' === $_GET['role'] ? 'pult' : 'gast';
	$file = rc_signal_file( $id );

	if ( ! $id || ! file_exists( $file ) ) {
		rc_json( array( 'gone' => true ) );
	}

	$entry = rc_read_json( $file );
	$from  = (int) ( $_GET['seit'] ?? 0 );

	// Das Pult will die Wege des Gastes, der Gast die des Pultes.
	$ice = 'pult' === $role ? (array) $entry['ice_v'] : (array) $entry['ice_b'];

	rc_json(
		array(
			'answer' => 'gast' === $role ? $entry['answer'] : null,
			'ice'    => array_slice( $ice, $from ),
			'next'   => count( $ice ),
		)
	);
}

/**
 * Netzwerkweg anhängen.
 */
function rc_live_ice( array $input ): void {
	$id   = (string) rc_get( $input, 'id' );
	$file = rc_signal_file( $id );

	if ( ! file_exists( $file ) ) {
		rc_json( array( 'gone' => true ) );
	}

	$entry = rc_read_json( $file );
	$key   = 'pult' === rc_get( $input, 'role' ) ? 'ice_b' : 'ice_v';
	$cand  = rc_get( $input, 'candidate' );

	if ( is_array( $cand ) ) {
		$entry[ $key ][] = $cand;
		$entry[ $key ]   = array_slice( (array) $entry[ $key ], -60 );
		rc_write_json( $file, $entry );
	}

	rc_json( array( 'ok' => true ) );
}

/* -------------------------------------------------------------------------
 * Overlay
 * ---------------------------------------------------------------------- */

/**
 * Das Overlay speichern – es erscheint sofort bei allen Zuschauern.
 */
function rc_live_overlay( array $input ): void {
	$state   = rc_live_state();
	$overlay = (array) rc_get( $input, 'overlay', array() );
	$clean   = rc_live_overlay_defaults();

	foreach ( array( 'name', 'now', 'ticker' ) as $key ) {
		$clean[ $key ] = rc_text( rc_get( $overlay, $key ) );
	}

	$positions     = array( 'unten-links', 'unten-rechts', 'oben-links', 'oben-rechts', 'mitte' );
	$sizes         = array( 'klein', 'mittel', 'gross' );
	$clean['pos']  = in_array( rc_get( $overlay, 'pos' ), $positions, true ) ? $overlay['pos'] : 'unten-links';
	$clean['size'] = in_array( rc_get( $overlay, 'size' ), $sizes, true ) ? $overlay['size'] : 'mittel';
	$clean['show'] = ! empty( $overlay['show'] );
	$clean['logo'] = ! empty( $overlay['logo'] );

	$state['overlay'] = $clean;
	rc_live_save( $state );

	rc_json( array( 'ok' => true, 'overlay' => $clean ) );
}

/* -------------------------------------------------------------------------
 * Chat
 * ---------------------------------------------------------------------- */

/**
 * Nachrichten lesen und schreiben.
 */
function rc_live_chat( array $input ): void {
	$file     = RC_DATA . '/chat.json';
	$messages = rc_read_json( $file );

	// Lesen
	if ( 'POST' !== ( $_SERVER['REQUEST_METHOD'] ?? '' ) || ! rc_get( $input, 'text' ) ) {
		$since = (int) ( $_GET['seit'] ?? 0 );

		rc_json(
			array(
				'messages' => array_slice( $messages, $since ),
				'next'     => count( $messages ),
			)
		);
	}

	if ( ! rc_setting( 'live.chat', true ) ) {
		rc_json( array( 'error' => 'Der Chat ist ausgeschaltet.' ), 403 );
	}

	// Schreiben – mit Bremse gegen Flut.
	$key  = 'chat_' . substr( hash( 'sha256', (string) ( $_SERVER['REMOTE_ADDR'] ?? '' ) ), 0, 16 );
	$seen = rc_read_json( RC_DATA . '/chatlimit.json' );
	$now  = time();

	foreach ( $seen as $k => $t ) {
		if ( $t < $now - 60 ) {
			unset( $seen[ $k ] );
		}
	}

	if ( isset( $seen[ $key ] ) && $seen[ $key ] > $now - 2 ) {
		rc_json( array( 'error' => 'Kurz durchatmen.' ), 429 );
	}

	$name = rc_text( rc_get( $input, 'name' ) );
	$text = rc_text( rc_get( $input, 'text' ) );

	if ( '' === $text ) {
		rc_json( array( 'error' => 'Nichts zu sagen?' ), 400 );
	}

	$messages[] = array(
		't'    => $now,
		'name' => mb_substr( $name ? $name : 'Gast', 0, 24 ),
		'text' => mb_substr( $text, 0, 240 ),
		'dj'   => rc_logged_in(),
	);

	rc_write_json( $file, array_slice( $messages, -200 ) );

	$seen[ $key ] = $now;
	rc_write_json( RC_DATA . '/chatlimit.json', $seen );

	rc_json( array( 'ok' => true, 'next' => count( $messages ) ) );
}
