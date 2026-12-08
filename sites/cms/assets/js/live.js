/*
 * Live – Übertragung ohne fremden Dienst.
 *
 * Das Bild geht nicht über den Webserver. Der Browser am Pult baut zu jedem
 * Zuschauer eine Direktverbindung auf (WebRTC); die Website vermittelt nur
 * den Handschlag. Dadurch liegt die Verzögerung unter einer Sekunde und das
 * Hosting trägt keine Videolast.
 *
 * Zwei Rollen in einer Datei:
 *   Pult  – angemeldet: Kamera und Ton wählen, senden, Overlay ändern
 *   Gast  – schaut zu, schreibt im Chat
 *
 * Beide hängen den Ton an eine Analyse und füllen window.RC_PULSE. Damit
 * bewegt sich die ganze Seite im Takt der Musik, die gerade läuft.
 */

(function () {
  'use strict';

  var CFG = window.RC_LIVE;
  if (!CFG) return;

  var video = document.getElementById('rc-video');
  var statusText = document.getElementById('rc-status-text');
  var screenBox = document.getElementById('rc-screen');
  var offBox = document.getElementById('rc-off');
  var viewersOut = document.getElementById('rc-viewers');
  var metaBox = document.getElementById('rc-meta');
  var timeOut = document.getElementById('rc-time');

  var state = { live: false, since: 0, viewers: 0, chatOn: true, stun: '', external: { mode: 'kein', url: '' } };
  var connected = false;
  var sending = false;   // nur am Pult: läuft meine eigene Übertragung?

  /* ----------------------------------------------------------------------
   * Kleine Helfer
   * -------------------------------------------------------------------- */

  function url(path) {
    return CFG.base + path;
  }

  function get(path) {
    return fetch(url(path), { headers: { 'X-RC-Token': CFG.token } }).then(function (r) {
      return r.json();
    });
  }

  function post(path, body) {
    return fetch(url(path), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-RC-Token': CFG.token },
      body: JSON.stringify(Object.assign({ csrf: CFG.token }, body || {})),
    }).then(function (r) {
      return r.json().then(function (data) {
        if (!r.ok) throw new Error(data.error || 'Fehler ' + r.status);
        return data;
      });
    });
  }

  function say(text) {
    statusText.textContent = text;
  }

  function id() {
    return Math.random().toString(16).slice(2, 10) + Math.random().toString(16).slice(2, 6);
  }

  var viewerKey = (function () {
    try {
      var key = window.sessionStorage.getItem('rc-viewer');
      if (!key) {
        key = id();
        window.sessionStorage.setItem('rc-viewer', key);
      }
      return key;
    } catch (error) {
      return id();
    }
  })();

  /* ----------------------------------------------------------------------
   * Der Ton treibt die Seite an
   * -------------------------------------------------------------------- */

  var audioCtx = null;
  var analyser = null;
  var bins = null;

  function listen(stream) {
    if (!stream.getAudioTracks().length) return;

    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.78;
      bins = new window.Uint8Array(analyser.frequencyBinCount);

      // Nur mithören, nicht ausgeben: der Ton läuft über das Videobild.
      audioCtx.createMediaStreamSource(new window.MediaStream([stream.getAudioTracks()[0]])).connect(analyser);
    } catch (error) {
      analyser = null;
    }
  }

  function pulse() {
    window.requestAnimationFrame(pulse);

    if (!analyser || !bins) return;

    analyser.getByteFrequencyData(bins);

    var low = Math.max(1, Math.round(bins.length * 0.18));
    var bass = 0;
    var total = 0;

    for (var i = 0; i < bins.length; i += 1) {
      total += bins[i];
      if (i < low) bass += bins[i];
    }

    window.RC_PULSE = {
      playing: true,
      demo: false,
      bass: bass / low / 255,
      energy: total / bins.length / 255,
    };
  }

  window.requestAnimationFrame(pulse);

  /* ----------------------------------------------------------------------
   * Overlay
   * -------------------------------------------------------------------- */

  var ov = {
    box: document.getElementById('rc-overlay'),
    inner: document.querySelector('.live__overlay-inner'),
    name: document.getElementById('rc-ov-name'),
    now: document.getElementById('rc-ov-now'),
    logo: document.getElementById('rc-ov-logo'),
    ticker: document.getElementById('rc-ticker'),
  };

  function drawOverlay(data) {
    if (!data || !ov.box) return;

    ov.box.hidden = !data.show;
    ov.name.textContent = data.name || '';
    ov.now.textContent = data.now || '';
    ov.logo.hidden = !data.logo;
    ov.box.setAttribute('data-pos', data.pos || 'unten-links');
    ov.box.setAttribute('data-size', data.size || 'mittel');

    if (ov.ticker) {
      ov.ticker.hidden = !data.ticker;
      ov.ticker.firstElementChild.textContent = data.ticker || '';
    }
  }

  // Am Pult sofort als Vorschau; beim Gast erst, wenn wirklich etwas läuft.
  if (CFG.owner) drawOverlay(CFG.overlay);
  if (metaBox) metaBox.hidden = true;

  /* ----------------------------------------------------------------------
   * Zustand abfragen
   * -------------------------------------------------------------------- */

  function tick() {
    get('api/live/state?viewer=' + viewerKey)
      .then(function (data) {
        state = data;

        viewersOut.textContent = String(data.viewers);
        drawOverlay(data.overlay);

        // Solange nichts läuft, hat der Gast nichts von Overlay, Laufband
        // und Zuschauerzahl – das gehört zum Bild, nicht zur leeren Bühne.
        // Am Pult bleibt es sichtbar: dort ist es die Vorschau.
        if (!CFG.owner && !data.live) {
          if (ov.box) ov.box.hidden = true;
          if (ov.ticker) ov.ticker.hidden = true;
        }
        if (metaBox) metaBox.hidden = !data.live;

        if (document.getElementById('rc-chat') && !data.chatOn) {
          document.getElementById('rc-chat').hidden = true;
        }

        if (data.live) {
          offBox.hidden = true;
          screenBox.classList.add('is-live');
          runtime(data.since);

          if (CFG.owner) {
            // Läuft die Übertragung, aber nicht von diesem Gerät, ist das
            // ein Hinweis: irgendwo steht noch ein offener Tab.
            say(sending ? 'Du sendest' : 'Läuft auf einem anderen Gerät');
          } else {
            if (!connected) watch();
            if (!connected) say('Verbinde …');
          }
        } else {
          screenBox.classList.remove('is-live');
          offBox.hidden = CFG.owner;
          say(CFG.owner ? 'Aus' : 'Offline');
          timeOut.textContent = '';

          if (!CFG.owner && connected) {
            connected = false;
            if (video.srcObject) video.srcObject = null;
          }
        }
      })
      .catch(function () {
        say('Keine Verbindung zur Seite');
      });
  }

  function runtime(since) {
    if (!since) return;

    var seconds = Math.max(0, Math.floor(Date.now() / 1000) - since);
    var h = Math.floor(seconds / 3600);
    var m = Math.floor((seconds % 3600) / 60);
    var s = seconds % 60;

    timeOut.textContent =
      (h ? h + ':' : '') + String(m).padStart(h ? 2 : 1, '0') + ':' + String(s).padStart(2, '0');
  }

  window.setInterval(tick, 3000);
  tick();

  /* ----------------------------------------------------------------------
   * Verbindung: gemeinsame Grundlage
   * -------------------------------------------------------------------- */

  function rtc() {
    var servers = [];

    if (state.stun) {
      servers.push({ urls: state.stun });
    }

    return new window.RTCPeerConnection({ iceServers: servers });
  }

  // Opus auf Musik trimmen: in Stereo und mit höherer Datenrate, sonst
  // klingt ein DJ-Set wie ein Telefonat.
  function musicSdp(sdp) {
    return sdp.replace(/a=fmtp:111 ([^\r\n]*)/, function (all, params) {
      if (params.indexOf('stereo=1') >= 0) return all;
      return 'a=fmtp:111 ' + params + ';stereo=1;sprop-stereo=1;maxaveragebitrate=256000;cbr=0';
    });
  }

  /* ----------------------------------------------------------------------
   * Rolle: Gast
   * -------------------------------------------------------------------- */

  function watch() {
    connected = true;

    if (state.external && state.external.mode !== 'kein' && state.external.url) {
      external();
      return;
    }

    var pc = rtc();
    var mine = null;
    var seen = 0;

    pc.addTransceiver('video', { direction: 'recvonly' });
    pc.addTransceiver('audio', { direction: 'recvonly' });

    pc.ontrack = function (event) {
      video.srcObject = event.streams[0];
      listen(event.streams[0]);
      say('Live');
      screenBox.classList.add('is-playing');
      offerSound();
    };

    pc.onicecandidate = function (event) {
      if (event.candidate && mine) {
        post('api/live/ice', { id: mine, role: 'gast', candidate: event.candidate.toJSON() });
      }
    };

    pc.onconnectionstatechange = function () {
      if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        say('Verbindung verloren – neuer Versuch');
        connected = false;
        try { pc.close(); } catch (error) { /* egal */ }
      }
    };

    pc.createOffer()
      .then(function (offer) {
        offer.sdp = musicSdp(offer.sdp);
        return pc.setLocalDescription(offer);
      })
      .then(function () {
        return post('api/live/join', { offer: { sdp: pc.localDescription.sdp } });
      })
      .then(function (data) {
        mine = data.id;

        var poll = window.setInterval(function () {
          if (!mine) return window.clearInterval(poll);

          get('api/live/poll?id=' + mine + '&role=gast&seit=' + seen)
            .then(function (res) {
              if (res.gone) {
                window.clearInterval(poll);
                connected = false;
                return;
              }

              if (res.answer && !pc.currentRemoteDescription) {
                pc.setRemoteDescription(new window.RTCSessionDescription(res.answer));
              }

              (res.ice || []).forEach(function (candidate) {
                pc.addIceCandidate(new window.RTCIceCandidate(candidate)).catch(function () {});
              });

              seen = res.next;

              if (pc.connectionState === 'connected') window.clearInterval(poll);
            })
            .catch(function () {});
        }, 1000);
      })
      .catch(function () {
        say('Verbindung nicht möglich');
        connected = false;
      });
  }

  /* Ton braucht eine Handbewegung – so wollen es die Browser. */
  function offerSound() {
    if (CFG.owner || !video.muted) return;

    var button = document.createElement('button');
    button.className = 'live__sound';
    button.type = 'button';
    button.innerHTML = '<span>Ton einschalten</span>';

    button.addEventListener('click', function () {
      video.muted = false;
      video.play();
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
      button.remove();
    });

    screenBox.appendChild(button);
  }

  video.muted = true;

  /* Ein fremder Dienst, falls später einmal einer eingetragen wird. */
  function external() {
    var link = state.external.url;

    if (state.external.mode === 'einbettung') {
      var frame = document.createElement('iframe');
      frame.src = link;
      frame.allow = 'autoplay; fullscreen; picture-in-picture';
      frame.className = 'live__frame';
      video.replaceWith(frame);
    } else {
      video.src = link;
      video.play().catch(function () {});
    }

    say('Live');
  }

  /* ----------------------------------------------------------------------
   * Rolle: Pult
   * -------------------------------------------------------------------- */

  if (CFG.owner) {
    var stream = null;
    var peers = {};
    var offersTimer = null;

    var srcSel = document.getElementById('rc-src');
    var camField = document.getElementById('rc-cam-field');
    var camSel = document.getElementById('rc-cam');
    var micSel = document.getElementById('rc-mic');
    var SCREEN_AUDIO = '__bildschirm__';
    var goBtn = document.getElementById('rc-go');
    var stopBtn = document.getElementById('rc-stop');

    function fillDevices() {
      var hatte = micSel.value;

      return window.navigator.mediaDevices.enumerateDevices().then(function (list) {
        camSel.innerHTML = '';
        micSel.innerHTML = '';

        // Der Ton kann auch aus der Bildschirmfreigabe kommen – der Weg,
        // wenn rekordbox den Controller für sich beansprucht.
        var vomSchirm = document.createElement('option');
        vomSchirm.value = SCREEN_AUDIO;
        vomSchirm.textContent = 'Ton vom Bildschirm (Systemton)';
        micSel.appendChild(vomSchirm);

        list.forEach(function (device) {
          if (device.kind !== 'videoinput' && device.kind !== 'audioinput') return;

          var option = document.createElement('option');
          option.value = device.deviceId;
          option.textContent = device.label || (device.kind === 'videoinput' ? 'Kamera' : 'Toneingang');
          (device.kind === 'videoinput' ? camSel : micSel).appendChild(option);
        });

        if (hatte) {
          micSel.value = hatte;
        } else {
          // Voreinstellung: ein echtes Gerät, am liebsten der Controller.
          // Der Bildschirmton steht oben, soll aber nicht ungefragt greifen.
          var echte = Array.prototype.filter.call(micSel.options, function (option) {
            return option.value !== SCREEN_AUDIO;
          });

          if (echte.length) {
            var ddj = echte.filter(function (option) {
              return /ddj|flx|pioneer/i.test(option.textContent);
            });
            (ddj.length ? ddj[0] : echte[0]).selected = true;
          }
        }
      });
    }

    /** Toneinstellungen für Musik – die Sprachhelfer zerlegen einen Mix. */
    function audioWish() {
      return {
        deviceId: micSel.value ? { exact: micSel.value } : undefined,
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        channelCount: 2,
      };
    }

    /**
     * Bild und Ton öffnen.
     *
     * Vier Wege, je nach Auswahl:
     *   Kamera + Gerät        – der Normalfall
     *   Bildschirm + Systemton – wenn rekordbox den Controller belegt
     *   Bildschirm + Gerät     – Bild vom Schirm, Ton vom Pult
     *   Kamera + Systemton     – geht nicht, dann fragt der Browser trotzdem
     *                            nach einer Freigabe für den Ton
     */
    function open() {
      if (stream) stream.getTracks().forEach(function (track) { track.stop(); });

      var ausSchirm = srcSel.value === 'bildschirm';
      var tonVomSchirm = micSel.value === SCREEN_AUDIO;
      var holen;

      if (ausSchirm || tonVomSchirm) {
        if (!window.navigator.mediaDevices.getDisplayMedia) {
          return Promise.reject(new Error('Dieser Browser kann keinen Bildschirm teilen.'));
        }

        holen = window.navigator.mediaDevices
          .getDisplayMedia({
            video: { frameRate: { ideal: 30 } },
            audio: {
              echoCancellation: false,
              noiseSuppression: false,
              autoGainControl: false,
            },
          })
          .then(function (schirm) {
            var spuren = [];

            // Bild: vom Schirm, oder doch von der Kamera.
            if (ausSchirm) {
              spuren = spuren.concat(schirm.getVideoTracks());
            } else {
              schirm.getVideoTracks().forEach(function (t) { t.stop(); });
            }

            if (tonVomSchirm) {
              if (!schirm.getAudioTracks().length) {
                schirm.getTracks().forEach(function (t) { t.stop(); });
                throw new Error(
                  'Beim Teilen war „Systemaudio teilen“ nicht angekreuzt – ohne das ' +
                  'kommt kein Ton mit.'
                );
              }
              spuren = spuren.concat(schirm.getAudioTracks());
              return new window.MediaStream(spuren);
            }

            schirm.getAudioTracks().forEach(function (t) { t.stop(); });

            return window.navigator.mediaDevices
              .getUserMedia({ audio: audioWish() })
              .then(function (ton) {
                return new window.MediaStream(spuren.concat(ton.getAudioTracks()));
              });
          })
          .then(function (media) {
            if (!ausSchirm) {
              // Kamerabild nachladen, der Ton kommt vom Schirm.
              return window.navigator.mediaDevices
                .getUserMedia({
                  video: {
                    deviceId: camSel.value ? { exact: camSel.value } : undefined,
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                    frameRate: { ideal: 30 },
                  },
                })
                .then(function (cam) {
                  return new window.MediaStream(
                    cam.getVideoTracks().concat(media.getAudioTracks())
                  );
                });
            }

            return media;
          });
      } else {
        holen = window.navigator.mediaDevices.getUserMedia({
          video: {
            deviceId: camSel.value ? { exact: camSel.value } : undefined,
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30 },
          },
          audio: audioWish(),
        });
      }

      return holen.then(function (media) {
        stream = media;
        video.srcObject = media;
        video.play().catch(function () {});
        listen(media);
        fillDevices();

        // Beendet man die Freigabe unten in der Browserleiste, ist Schluss –
        // sonst sähen die Zuschauer ein eingefrorenes Bild.
        media.getTracks().forEach(function (track) {
          track.addEventListener('ended', function () {
            if (sending) stopBtn.click();
          });
        });

        return media;
      });
    }

    function serve() {
      get('api/live/offers')
        .then(function (data) {
          (data.offers || []).forEach(function (entry) {
            if (peers[entry.id]) return;

            var pc = rtc();
            peers[entry.id] = pc;
            var seen = 0;

            stream.getTracks().forEach(function (track) {
              var sender = pc.addTrack(track, stream);

              try {
                var params = sender.getParameters();
                params.encodings = [
                  track.kind === 'audio' ? { maxBitrate: 256000 } : { maxBitrate: 2500000 },
                ];
                sender.setParameters(params);
              } catch (error) {
                /* Nicht jeder Browser lässt das zu – dann eben Standard. */
              }
            });

            pc.onicecandidate = function (event) {
              if (event.candidate) {
                post('api/live/ice', { id: entry.id, role: 'pult', candidate: event.candidate.toJSON() });
              }
            };

            pc.onconnectionstatechange = function () {
              if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
                delete peers[entry.id];
              }
            };

            pc.setRemoteDescription(new window.RTCSessionDescription(entry.offer))
              .then(function () { return pc.createAnswer(); })
              .then(function (answer) {
                answer.sdp = musicSdp(answer.sdp);
                return pc.setLocalDescription(answer);
              })
              .then(function () {
                return post('api/live/answer', { id: entry.id, answer: { sdp: pc.localDescription.sdp } });
              })
              .then(function () {
                var poll = window.setInterval(function () {
                  get('api/live/poll?id=' + entry.id + '&role=pult&seit=' + seen)
                    .then(function (res) {
                      if (res.gone) return window.clearInterval(poll);

                      (res.ice || []).forEach(function (candidate) {
                        pc.addIceCandidate(new window.RTCIceCandidate(candidate)).catch(function () {});
                      });

                      seen = res.next;

                      if (pc.connectionState === 'connected') window.clearInterval(poll);
                    })
                    .catch(function () {});
                }, 1000);
              })
              .catch(function () {
                delete peers[entry.id];
              });
          });
        })
        .catch(function () {});
    }

    goBtn.addEventListener('click', function () {
      goBtn.disabled = true;
      say(srcSel.value === 'bildschirm' ? 'Bildschirm freigeben …' : 'Kamera und Ton öffnen …');

      open()
        .then(function () {
          return post('api/live/start', { title: document.getElementById('rc-title').value });
        })
        .then(function () {
          sending = true;
          goBtn.hidden = true;
          goBtn.disabled = false;
          stopBtn.hidden = false;
          screenBox.classList.add('is-playing');
          say('Du sendest');
          offersTimer = window.setInterval(serve, 1500);
          serve();
        })
        .catch(function (error) {
          goBtn.disabled = false;
          say('Start nicht möglich');
          window.alert(
            'Bild oder Ton konnten nicht geöffnet werden: ' + error.message +
            '\n\nHäufige Gründe:' +
            '\n• Die Seite läuft nicht über https:// – dann gibt der Browser nichts frei.' +
            '\n• Ein anderes Programm (rekordbox, Serato) hat den Controller exklusiv.' +
            '\n  Dann oben „Bildschirm oder Fenster“ wählen und „Systemaudio teilen“ ankreuzen.'
          );
        });
    });

    stopBtn.addEventListener('click', function () {
      window.clearInterval(offersTimer);

      Object.keys(peers).forEach(function (key) {
        try { peers[key].close(); } catch (error) { /* egal */ }
        delete peers[key];
      });

      if (stream) stream.getTracks().forEach(function (track) { track.stop(); });
      stream = null;
      video.srcObject = null;

      sending = false;

      post('api/live/stop', {}).then(function () {
        stopBtn.hidden = true;
        goBtn.hidden = false;
        screenBox.classList.remove('is-playing');
        say('Aus');
      });
    });

    function showFields() {
      camField.hidden = srcSel.value === 'bildschirm';
    }

    srcSel.addEventListener('change', function () {
      showFields();
      if (stream) open();
    });
    camSel.addEventListener('change', function () { if (stream) open(); });
    micSel.addEventListener('change', function () { if (stream) open(); });
    showFields();

    // Geräteliste zeigt erst nach einer Freigabe echte Namen.
    fillDevices();

    /* ------------------------------------------------------------------
     * Overlay vom Pult aus
     * ---------------------------------------------------------------- */

    var fields = {
      name: document.getElementById('rc-ov-name-in'),
      now: document.getElementById('rc-ov-now-in'),
      ticker: document.getElementById('rc-ov-ticker-in'),
      pos: document.getElementById('rc-ov-pos'),
      size: document.getElementById('rc-ov-size'),
      show: document.getElementById('rc-ov-show'),
      logo: document.getElementById('rc-ov-logo'),
    };

    fields.name.value = CFG.overlay.name || '';
    fields.now.value = CFG.overlay.now || '';
    fields.ticker.value = CFG.overlay.ticker || '';
    fields.pos.value = CFG.overlay.pos || 'unten-links';
    fields.size.value = CFG.overlay.size || 'mittel';
    fields.show.checked = !!CFG.overlay.show;
    fields.logo.checked = !!CFG.overlay.logo;

    function collect() {
      return {
        name: fields.name.value,
        now: fields.now.value,
        ticker: fields.ticker.value,
        pos: fields.pos.value,
        size: fields.size.value,
        show: fields.show.checked,
        logo: fields.logo.checked,
      };
    }

    function pushOverlay() {
      var data = collect();
      drawOverlay(data);
      return post('api/live/overlay', { overlay: data });
    }

    Object.keys(fields).forEach(function (key) {
      fields[key].addEventListener('change', pushOverlay);
    });

    document.getElementById('rc-ov-save').addEventListener('click', function () {
      pushOverlay().then(function () { say('Overlay übernommen'); });
    });

    document.getElementById('rc-chat-clear').addEventListener('click', function () {
      if (!window.confirm('Chat leeren?')) return;
      post('api/live/chat-clear', {}).then(function () {
        document.getElementById('rc-chat-list').innerHTML = '';
        chatSeen = 0;
      });
    });

    var deskBody = document.getElementById('rc-desk-body');
    document.getElementById('rc-desk-toggle').addEventListener('click', function () {
      deskBody.hidden = !deskBody.hidden;
      this.textContent = deskBody.hidden ? '+' : '–';
    });
  }

  /* ----------------------------------------------------------------------
   * Chat
   * -------------------------------------------------------------------- */

  var chatList = document.getElementById('rc-chat-list');
  var chatSeen = 0;

  function chatTick() {
    if (!chatList) return;

    get('api/live/chat?seit=' + chatSeen)
      .then(function (data) {
        (data.messages || []).forEach(function (message) {
          var item = document.createElement('li');
          item.className = 'live__msg' + (message.dj ? ' live__msg--dj' : '');
          item.innerHTML =
            '<b></b><span></span>';
          item.firstChild.textContent = message.name;
          item.lastChild.textContent = message.text;
          chatList.appendChild(item);
        });

        if (data.messages && data.messages.length) {
          chatList.scrollTop = chatList.scrollHeight;
          var count = document.getElementById('rc-chat-count');
          if (count) count.textContent = chatList.children.length + ' Nachrichten';
        }

        chatSeen = data.next;
      })
      .catch(function () {});
  }

  var chatForm = document.getElementById('rc-chat-form');

  if (chatForm) {
    chatForm.addEventListener('submit', function (event) {
      event.preventDefault();

      var text = document.getElementById('rc-chat-text');
      var name = document.getElementById('rc-chat-name');
      var hint = document.getElementById('rc-chat-hint');

      if (!text.value.trim()) return;

      post('api/live/chat', { name: name.value, text: text.value })
        .then(function () {
          text.value = '';
          hint.textContent = '';
          chatTick();
        })
        .catch(function (error) {
          hint.textContent = error.message;
        });
    });

    window.setInterval(chatTick, 2500);
    chatTick();
  }
})();
