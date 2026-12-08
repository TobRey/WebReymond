<?php
/**
 * Die Liveseite.
 *
 * Für Gäste: Bild, Ton, Overlay und Chat.
 * Für das angemeldete Pult zusätzlich die Steuerung – Kamera und Ton
 * wählen, senden, Overlay ändern, Chat aufräumen.
 */

declare(strict_types=1);

require_once RC_APP . '/live.php';

$rc_state = rc_live_state();
$rc_owner = rc_logged_in();
$rc_page  = array( 'title' => 'Live', 'slug' => 'live', 'seo' => array(
	'title'       => 'Live – ' . rc_setting( 'siteName', '' ),
	'description' => 'Livestream direkt vom Pult.',
) );

$GLOBALS['rc_edit_mode'] = false;

rc_head( $rc_page );
?>

<section class="rc-section live" data-depth="0.4">
  <div class="shell live__shell">

    <!-- ================= Bühne ================= -->
    <div class="live__stage">
      <div class="live__screen" id="rc-screen">
        <video id="rc-video" playsinline autoplay <?php echo $rc_owner ? 'muted' : ''; ?>></video>

        <!-- Das Overlay liegt über dem Bild und lässt sich im Betrieb ändern. -->
        <div class="live__overlay" id="rc-overlay" hidden>
          <div class="live__overlay-inner">
            <span class="live__overlay-logo" id="rc-ov-logo" aria-hidden="true"></span>
            <b class="live__overlay-name" id="rc-ov-name"></b>
            <span class="live__overlay-now" id="rc-ov-now"></span>
          </div>
        </div>

        <div class="live__ticker" id="rc-ticker" hidden><span></span></div>

        <!-- Zustand: aus, verbindet, läuft -->
        <div class="live__status" id="rc-status">
          <span class="live__dot"></span>
          <b id="rc-status-text">Lädt …</b>
        </div>

        <div class="live__meta" id="rc-meta">
          <span id="rc-viewers">0</span> <span class="live__meta-label">zuschauend</span>
          <span class="live__time" id="rc-time"></span>
        </div>

        <div class="live__off" id="rc-off" hidden>
          <p class="eyebrow">Gerade offline</p>
          <h2 class="display">Kein Stream</h2>
          <p class="live__off-text">
            Sobald das Pult läuft, erscheint das Bild hier von selbst – die Seite prüft das
            alle paar Sekunden.
          </p>
          <a class="btn" href="<?php echo e( rc_url( '' ) ); ?>">Zur Startseite<span class="btn__arrow">&rarr;</span></a>
        </div>
      </div>

      <?php if ( $rc_owner ) : ?>
        <!-- ================= Pult ================= -->
        <div class="live__desk" id="rc-desk">
          <div class="live__desk-head">
            <b>Pult</b>
            <span id="rc-desk-hint">Nur du siehst das hier.</span>
            <button class="rc-x" type="button" id="rc-desk-toggle" aria-label="Pult einklappen">–</button>
          </div>

          <div class="live__desk-body" id="rc-desk-body">
            <div class="live__row">
              <label class="live__field">
                <span>Bild</span>
                <select id="rc-src">
                  <option value="kamera">Kamera</option>
                  <option value="bildschirm">Bildschirm oder Fenster</option>
                </select>
              </label>

              <label class="live__field" id="rc-cam-field">
                <span>Kamera</span>
                <select id="rc-cam"></select>
              </label>
            </div>

            <div class="live__row">
              <label class="live__field live__field--wide">
                <span>Ton</span>
                <select id="rc-mic"></select>
              </label>
            </div>

            <p class="live__note" id="rc-devhint">
              <b>Pult direkt:</b> am Controller „USB-Audio“ auf Master stellen, dann steht der
              DDJ-FLX4 hier in der Liste. Der Ton geht unbearbeitet raus – ohne
              Echounterdrückung, ohne Pegelautomatik.<br />
              <b>Wenn rekordbox läuft</b> und den Controller für sich beansprucht: oben
              <i>Bildschirm oder Fenster</i> wählen und beim Teilen „Systemaudio teilen“
              ankreuzen. Dann wählst du unten <i>Ton vom Bildschirm</i> – damit siehst du
              rekordbox im Stream und hörst, was aus den Boxen kommt.
            </p>

            <div class="live__row">
              <label class="live__field live__field--wide">
                <span>Titel der Übertragung</span>
                <input type="text" id="rc-title" placeholder="Freitagnacht vom Pult" />
              </label>
            </div>

            <div class="live__buttons">
              <button class="btn btn--solid" type="button" id="rc-go">Übertragung starten</button>
              <button class="btn" type="button" id="rc-stop" hidden>Beenden</button>
              <span class="live__pegel" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
            </div>

            <hr class="rule" />

            <div class="live__row">
              <label class="live__field live__field--wide">
                <span>Overlay: Name</span>
                <input type="text" id="rc-ov-name-in" />
              </label>
            </div>

            <div class="live__row">
              <label class="live__field live__field--wide">
                <span>Jetzt läuft</span>
                <input type="text" id="rc-ov-now-in" placeholder="Titel – Künstler" />
              </label>
            </div>

            <div class="live__row">
              <label class="live__field live__field--wide">
                <span>Laufband unten</span>
                <input type="text" id="rc-ov-ticker-in" placeholder="Booking offen · reymond-tobias.ch" />
              </label>
            </div>

            <div class="live__row">
              <label class="live__field">
                <span>Ecke</span>
                <select id="rc-ov-pos">
                  <option value="unten-links">unten links</option>
                  <option value="unten-rechts">unten rechts</option>
                  <option value="oben-links">oben links</option>
                  <option value="oben-rechts">oben rechts</option>
                  <option value="mitte">Mitte</option>
                </select>
              </label>

              <label class="live__field">
                <span>Grösse</span>
                <select id="rc-ov-size">
                  <option value="klein">klein</option>
                  <option value="mittel">mittel</option>
                  <option value="gross">gross</option>
                </select>
              </label>
            </div>

            <div class="live__row live__row--switches">
              <label class="rc-switch">
                <span class="rc-label">Overlay zeigen</span>
                <input type="checkbox" id="rc-ov-show" checked />
                <span class="rc-switch__track"></span>
              </label>

              <label class="rc-switch">
                <span class="rc-label">Zeichen davor</span>
                <input type="checkbox" id="rc-ov-logo" checked />
                <span class="rc-switch__track"></span>
              </label>
            </div>

            <div class="live__buttons">
              <button class="btn" type="button" id="rc-ov-save">Overlay übernehmen</button>
              <button class="btn" type="button" id="rc-chat-clear">Chat leeren</button>
            </div>
          </div>
        </div>
      <?php else : ?>
        <!-- Wer hier sendet, muss wissen, wo das Pult steckt. -->
        <p class="live__hint">
          <a href="<?php echo e( rc_url( 'login' ) ); ?>?weiter=live">Pult öffnen</a>
          – nur für DJ Atze.
        </p>
      <?php endif; ?>
    </div>

    <!-- ================= Chat ================= -->
    <aside class="live__chat" id="rc-chat" <?php echo rc_setting( 'live.chat', true ) ? '' : 'hidden'; ?>>
      <div class="live__chat-head">
        <b>Chat</b>
        <span id="rc-chat-count"></span>
      </div>

      <ol class="live__chat-list" id="rc-chat-list"></ol>

      <form class="live__chat-form" id="rc-chat-form">
        <input type="text" id="rc-chat-name" maxlength="24" placeholder="Name"
          value="<?php echo e( $rc_owner ? rc_current_user() : '' ); ?>" <?php echo $rc_owner ? 'readonly' : ''; ?> />
        <div class="live__chat-send">
          <input type="text" id="rc-chat-text" maxlength="240" placeholder="Sag was …" />
          <button type="submit" aria-label="Senden">&rarr;</button>
        </div>
        <p class="live__chat-hint" id="rc-chat-hint"></p>
      </form>
    </aside>
  </div>
</section>

<script>
  window.RC_LIVE = {
    base: <?php echo json_encode( rc_url( '' ) ); ?>,
    owner: <?php echo $rc_owner ? 'true' : 'false'; ?>,
    token: <?php echo json_encode( $rc_owner ? rc_csrf_token() : '' ); ?>,
    overlay: <?php echo json_encode( $rc_state['overlay'], JSON_UNESCAPED_UNICODE ); ?>
  };
</script>
<script src="<?php echo e( rc_url( 'assets/js/live.js' ) ); ?>?v=<?php echo e( RC_VERSION ); ?>" defer></script>

<?php
rc_footer();
