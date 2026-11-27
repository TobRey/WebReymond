<?php
/* BINGO BEEF 2 – JSON-API (direkter PHP-Endpunkt, keine Rewrite-Regeln nötig) */
define('BB', 1);
require __DIR__ . '/lib/bootstrap.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, max-age=0');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');

function out(array $d, int $code = 200): void
{
    http_response_code($code);
    echo json_encode($d, JSON_UNESCAPED_UNICODE);
    exit;
}
function fail(string $msg, int $code = 400, string $kind = 'error'): void { out(['ok' => false, 'error' => $msg, 'kind' => $kind], $code); }

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') fail('Nur POST erlaubt.', 405);
$raw = file_get_contents('php://input', false, null, 0, 8192);
$in = json_decode($raw ?: '{}', true);
if (!is_array($in)) fail('Ungültige Anfrage.');
$action = (string)($_GET['a'] ?? '');

$st = new Storage();
// HTTP-Prüfung nur beim Aufruf von index.php, nicht in der API
if (!$st->init(false)) fail("Setup-Fehler: privater Speicher nicht eingerichtet.\n" . implode("\n", $st->log), 503, 'setup');

$now = microtime(true);
$codeRe = '/^[A-HJ-NP-Z2-9]{6}$/';
$clean = function ($n, $fallback) {
    $n = trim(preg_replace('/[\x00-\x1F\x7F<>]/u', '', (string)$n));
    if (function_exists('mb_substr')) $n = mb_substr($n, 0, 16); else $n = substr($n, 0, 16);
    return $n !== '' ? $n : $fallback;
};
$newToken = fn() => bin2hex(random_bytes(24));
$hashTok = fn(string $t) => hash('sha256', $t);

/** Spieler anhand Token finden (konstante Zeit). */
$whoIs = function (array $s, string $tok) use ($hashTok): ?int {
    if (strlen($tok) !== 48) return null;
    $h = $hashTok($tok);
    foreach ([0, 1] as $i) if ($s['players'][$i] && hash_equals($s['players'][$i]['tok'], $h)) return $i;
    return null;
};

try {
    if ($action === 'create' || $action === 'tutorial') {
        if (random_int(1, 8) === 1) $st->cleanup(BB_ROOM_TTL);
        if ($st->countRooms() > 2000) { $st->cleanup(BB_ROOM_TTL); if ($st->countRooms() > 2000) fail('Zu viele aktive Räume. Bitte später erneut versuchen.', 503); }
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        for ($try = 0; $try < 20; $try++) {
            $code = '';
            for ($i = 0; $i < 6; $i++) $code .= $alphabet[random_int(0, strlen($alphabet) - 1)];
            if ($st->exists($code)) continue;
            $tok = $newToken();
            $name = $clean($in['name'] ?? '', 'Spieler 1');
            $created = $st->withRoom($code, function ($s) use ($code, $name, $tok, $hashTok, $now, $action) {
                if ($s) return ['out' => false, 'save' => false];
                return ['state' => $action === 'tutorial' ? Game::newTutorial($code, $name, $hashTok($tok), $now) : Game::newRoom($code, $name, $hashTok($tok), $now), 'out' => true];
            });
            if ($created) out(['ok' => true, 'code' => $code, 'token' => $tok]);
        }
        fail('Raum konnte nicht erstellt werden.', 500);
    }

    $code = strtoupper((string)($in['code'] ?? ''));
    if (!preg_match($codeRe, $code)) fail('Ungültiger Raumcode.', 404, 'noroom');
    if (!$st->exists($code)) fail('Diesen Raum gibt es nicht (mehr).', 404, 'noroom');
    $tok = (string)($in['token'] ?? '');

    if ($action === 'peek') {
        $r = $st->withRoom($code, function ($s) {
            if (!$s) return ['out' => null, 'save' => false];
            return ['out' => ['host' => $s['players'][0]['name'] ?? '', 'full' => $s['players'][1] !== null], 'save' => false];
        });
        if (!$r) fail('Diesen Raum gibt es nicht (mehr).', 404, 'noroom');
        out(['ok' => true] + $r);
    }

    if ($action === 'join') {
        $name = $clean($in['name'] ?? '', 'Spieler 2');
        $r = $st->withRoom($code, function ($s) use ($tok, $whoIs, $name, $newToken, $hashTok, $now) {
            if (!$s) return ['out' => ['err' => 'Raum nicht gefunden.'], 'save' => false];
            $p = $tok !== '' ? $whoIs($s, $tok) : null;
            if ($p !== null) return ['out' => ['token' => $tok, 'p' => $p], 'save' => false]; // Wiederverbindung
            if ($s['players'][1] !== null) return ['out' => ['err' => 'Der Raum ist schon voll.', 'kind' => 'full'], 'save' => false];
            $t = $newToken();
            $s['players'][1] = Game::newPlayer($name, $hashTok($t), $now);
            $s['version']++;
            return ['state' => $s, 'out' => ['token' => $t, 'p' => 1]];
        });
        if (isset($r['err'])) fail($r['err'], 409, $r['kind'] ?? 'error');
        out(['ok' => true, 'code' => $code] + $r);
    }

    // Ab hier: Aktionen mit Spielertoken
    $since = (int)($in['since'] ?? 0);
    $res = $st->withRoom($code, function ($s) use ($action, $in, $tok, $whoIs, $now, $since) {
        if (!$s) return ['out' => ['err' => 'Raum nicht gefunden.', 'code' => 404, 'kind' => 'noroom'], 'save' => false];
        $p = $whoIs($s, $tok);
        if ($p === null) return ['out' => ['err' => 'Kein Zugriff auf diesen Raum.', 'code' => 403, 'kind' => 'auth'], 'save' => false];
        $before = $s['version'];
        $wasSeen = $s['players'][$p]['seen'];
        $s['players'][$p]['seen'] = $now;
        $changed = false;
        $r = ['ok' => true];
        switch ($action) {
            case 'state': break;
            case 'ready':
                if ($s['phase'] === 'lobby') {
                    $s['players'][$p]['ready'] = (bool)($in['ready'] ?? true);
                    $changed = true;
                    if ($s['players'][0]['ready'] && $s['players'][1] && $s['players'][1]['ready']) Game::startMatch($s, $now);
                }
                break;
            case 'pick':
                $r = Game::actPick($s, $p, (int)($in['n'] ?? 0), (string)($in['use'] ?? 'chip'), $now);
                $changed = true; break;
            case 'act':
                $r = Game::actAction($s, $p, (string)($in['type'] ?? ''), $in['target'] ?? null, $now);
                $changed = true; break;
            case 'bot':
                $changed = Game::botStep($s, $now);
                break;
            case 'react':
                $r = Game::actReact($s, $p, (string)($in['k'] ?? ''), $now);
                $changed = true; break;
            case 'scratch':
                $r = Game::actScratch($s, $p, $now);
                $changed = true; break;
            case 'nudge':
                $r = Game::actNudge($s, $p, $now);
                $changed = true; break;
            case 'rematch':
                $r = Game::actRematch($s, $p, $now);
                $changed = true; break;
            default:
                return ['out' => ['err' => 'Unbekannte Aktion.', 'code' => 400], 'save' => false];
        }
        if ($changed) $s['version']++;
        $view = Game::view($s, $p, $since, $now);
        if (isset($r['err'])) $view['actionError'] = $r['err'];
        // "seen" nur alle paar Sekunden schreiben, um Dateizugriffe zu sparen
        $save = $changed || ($now - $wasSeen) > 3;
        return ['state' => $s, 'out' => $view, 'save' => $save];
    });
    if (isset($res['err'])) fail($res['err'], $res['code'] ?? 400, $res['kind'] ?? 'error');
    out($res);
} catch (Throwable $e) {
    error_log('BINGO BEEF: ' . $e->getMessage());
    fail('Serverfehler: ' . $e->getMessage(), 500);
}
