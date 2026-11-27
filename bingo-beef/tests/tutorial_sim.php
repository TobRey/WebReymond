<?php
// Tutorial: geskriptete erste Runde + komplette Partien gegen den Bot.
define('BB', 1);
require __DIR__ . '/../app/config.php';
require __DIR__ . '/../app/lib/game.php';
function fail($m) { fwrite(STDERR, "FEHLER: $m\n"); exit(1); }
$ok = 0; $botWins = 0; $rounds = 0; $N = (int)($argv[1] ?? 300);
for ($g = 0; $g < $N; $g++) {
    $t = 1.0;
    $s = Game::newTutorial('TUTOR1', 'Tobi', 'x', $t);
    $m = $s['m']; $sc = $m['script'];
    if (!$sc) fail('kein Skript');
    if ($m['market'] !== [$sc['a'], $sc['c'], $sc['x'], $sc['d']]) fail('Auslage nicht geskriptet');
    if ($m['order'] !== [0, 1, 1, 0]) fail('Spieler beginnt nicht');
    if (!in_array($sc['a'], $m['cards'][0], true) || in_array($sc['a'], $m['cards'][1], true)) fail('A falsch');
    if (!in_array($sc['x'], $m['cards'][1], true) || in_array($sc['x'], $m['cards'][0], true) || $sc['x'] < 16 || $sc['x'] > 30) fail('X falsch');
    // Skript durchspielen wie der Tutorial-Spieler
    if (isset(Game::actPick($s, 0, $sc['a'], 'set', $t)['err'])) fail('A setzen');
    Game::botStep($s, $t); Game::botStep($s, $t);
    if (!in_array($sc['x'], $s['m']['market'], true)) fail('Bot hat X genommen');
    if (!$s['m']['marked'][1][array_search($sc['d'], $s['m']['cards'][1], true)]) fail('Bot hat D nicht gesetzt');
    if (isset(Game::actPick($s, 0, $sc['x'], 'chip', $t)['err'])) fail('X schnappen');
    if ($s['phase'] !== 'action' || $s['m']['chips'][0] !== ['I']) fail('Chip I fehlt');
    $dIdx = array_search($sc['d'], $s['m']['cards'][1], true);
    if (isset(Game::actAction($s, 0, 'eis', $dIdx, $t)['err'])) fail('Eis');
    Game::botStep($s, $t);
    if ($s['m']['round'] !== 2 || ($s['m']['frozen'][1][(string)$dIdx] ?? 0) !== 1) fail('Eis nicht wirksam: ' . json_encode($s['m']['frozen']));
    // Frei weiterspielen: Mensch spielt zufällig, Bot mit Heuristik
    while ($s['phase'] !== 'over') {
        $t += 1;
        if (Game::botStep($s, $t)) continue;
        if ($s['phase'] === 'final' && $s['m']['final']['q'] === 1) fail('Bot spielt letzten Zug nicht');
        if ($s['phase'] === 'draft') {
            // Anfänger mit Tipps: setzt, was auf der Karte steht (bevorzugt Linien mit wenig Lücken), sonst Zufall
            $mk = $s['m']['market']; $best = null; $bv = -1;
            foreach ($mk as $n) { $i = array_search($n, $s['m']['cards'][0], true); if ($i === false || $s['m']['marked'][0][$i]) continue;
                $v = 0; foreach (Game::lines() as $cells) if (in_array($i, $cells, true)) { $miss = 0; foreach ($cells as $c) if (!$s['m']['marked'][0][$c]) $miss++; $v += 1 / $miss; }
                if ($v > $bv) { $bv = $v; $best = $n; } }
            if ($best) Game::actPick($s, 0, $best, 'set', $t); else Game::actPick($s, 0, $mk[array_rand($mk)], 'chip', $t);
        }
        elseif ($s['phase'] === 'action') Game::actAction($s, 0, 'pass', null, $t);
        elseif ($s['phase'] === 'final') {
            if ($s['m']['final']['stage'] === 'pick' && $s['m']['market']) Game::actPick($s, 0, $s['m']['market'][0], 'chip', $t);
            else Game::actAction($s, 0, 'pass', null, $t);
        }
        if ($s['m']['round'] > 30) fail('endet nicht');
    }
    $rounds += $s['result']['rounds'];
    if ($s['result']['winner'] === 1) $botWins++;
    Game::actRematch($s, 0, $t);
    if ($s['phase'] !== 'draft' || $s['matchNo'] !== 2 || $s['m']['script'] !== null) fail('Revanche gegen Bot');
    $ok++;
}
printf("%d Tutorials ok · Bot gewinnt %d%% gegen einfachen Anfänger (ohne Aktionen) · Ø %.1f Runden\n", $ok, 100 * $botWins / $N, $rounds / $N);
