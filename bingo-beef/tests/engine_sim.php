<?php
// Engine-Simulation: viele Matches mit zufälligen Käufen/Kopfgeldern, prüft Invarianten.
define('BB', 1);
require __DIR__ . '/../app/config.php';
require __DIR__ . '/../app/lib/game.php';

function fail($m, $s) { fwrite(STDERR, "FEHLER: $m\n" . json_encode($s['m'] ? array_diff_key($s['m'], ['order' => 1]) : $s) . "\n"); exit(1); }
$stats = ['matches' => 0, 'wins' => 0, 'draws' => 0, 'freeze' => 0, 'blocked' => 0, 'bounty_win' => 0, 'bounty_exp' => 0, 'joker' => 0, 'shuffle' => 0, 'comeback' => 0, 'refund' => 0, 'piggy' => 0, 'thaw' => 0, 'tieContinue' => 0, 'avgDraws' => 0];
$N = (int)($argv[1] ?? 300);
$now = 1000.0;
$s = Game::newRoom('TESTAA', 'A', 'x', $now);
$s['players'][1] = Game::newPlayer('B', 'y', $now);
Game::startMatch($s, $now);
$seenEv = 0;
while ($stats['matches'] < $N) {
    $now += 0.37;
    Game::advance($s, $now);
    $m = $s['m'];
    // Invarianten
    if (count(array_unique($m['drawn'])) !== count($m['drawn'])) fail('Doppelziehung', $s);
    for ($p = 0; $p < 2; $p++) {
        if ($m['coins'][$p] < 0) fail('negative Coins', $s);
        foreach ($m['cards'][$p] as $i => $n) if ($n && in_array($n, $m['drawn'], true) && !$m['marked'][$p][$i]) fail('Treffer nicht markiert', $s);
        foreach ($m['frozen'][$p] as $c => $l) { if ($c == 12 || !$m['marked'][$p][$c] || $l < 1 || $l > 3) fail('Freeze ungültig', $s); }
        if (!$m['marked'][$p][12]) fail('Mitte unmarkiert', $s);
        if ($m['cards'][$p][12] !== 0) fail('Mitte verschoben', $s);
    }
    $a = count(Game::completeLines($s, 0)); $b = count(Game::completeLines($s, 1));
    if ($s['phase'] !== 'over' && max($a, $b) >= 2 && $a !== $b) fail("Sieg übersehen $a:$b", $s);
    if ($s['phase'] !== 'over' && $a >= 2 && $a === $b) $stats['tieContinue']++;
    foreach ($s['events'] as $e) {
        if ($e['id'] <= $seenEv) continue; $seenEv = $e['id'];
        if ($e['type'] === 'bounty_win') $stats['bounty_win']++;
        if ($e['type'] === 'bounty_expired') $stats['bounty_exp']++;
        if ($e['type'] === 'thaw') $stats['thaw']++;
        if ($e['type'] === 'reveal') foreach ($e['res'] as $r) if ($r) {
            if ($r['item'] === 'freeze') $stats[$r['note'] === 'blocked' ? 'blocked' : 'freeze']++;
            if ($r['note'] === 'refund') $stats['refund']++;
            if (in_array($r['item'], ['joker', 'shuffle', 'comeback', 'piggy'], true) && !$r['note']) $stats[$r['item']]++;
        }
    }
    if ($s['phase'] === 'shop') {
        for ($p = 0; $p < 2; $p++) {
            if ($s['m']['buy'][$p] || mt_rand(0, 2) === 0) continue;
            $it = $s['m']['offers'][$p][mt_rand(0, 2)];
            $q = 1 - $p; $t = null;
            if ($it === 'joker') { $c = array_keys(array_filter($s['m']['marked'][$p], fn($x) => !$x)); $t = $c ? $c[array_rand($c)] : 0; }
            if ($it === 'freeze') { $c = array_keys(array_filter($s['m']['marked'][$q])); $c = array_values(array_diff($c, [12])); $t = $c ? $c[array_rand($c)] : 0; }
            if ($it === 'shuffle') { $t = null; for ($i = 0; $i < 24 && !$t; $i++) { foreach ([1, 5] as $d) { $j = $i + $d; if ($j < 25 && ($d === 5 || $i % 5 < 4) && $i != 12 && $j != 12 && !$s['m']['marked'][$p][$i] && !$s['m']['marked'][$p][$j]) { $t = [$i, $j]; break; } } } }
            $r = Game::actBuy($s, $p, $it, $t);
            $r2 = Game::actBuy($s, $p, $it, $t); // Doppelklick → idempotent
            if (isset($r['ok']) && !isset($r2['ok'])) fail('Doppelkauf nicht idempotent', $s);
        }
    }
    if ($s['phase'] === 'bounty') {
        for ($p = 0; $p < 2; $p++) if (!$s['m']['bountyDecided'][$p] && mt_rand(0, 1)) {
            $open = array_values(array_diff(range(0, 11), Game::completeLines($s, $p)));
            Game::actBounty($s, $p, mt_rand(0, 3) ? $open[array_rand($open)] : -1, $now);
        }
    }
    if ($s['phase'] === 'over') {
        $r = $s['result'];
        if ($r['winner'] === null) { $stats['draws']++; if ($r['lines'][0] !== $r['lines'][1]) fail('Unentschieden trotz Unterschied', $s); }
        else { $stats['wins']++; $w = $r['winner']; if ($r['lines'][$w] <= $r['lines'][1 - $w] || $r['lines'][$w] < 2) fail('Falscher Sieger', $s); }
        $stats['avgDraws'] += $r['draws'];
        $stats['matches']++;
        if (Game::actRematch($s, 0, $now)['ok'] ?? false) {}
        if ($s['phase'] !== 'over') fail('Revanche ohne Zustimmung beider gestartet', $s);
        Game::actRematch($s, 1, $now);
        if ($s['phase'] !== 'draw' || $s['m']['coins'] !== [0, 0] || $s['m']['drawn'] !== []) fail('Revanche-Reset unvollständig', $s);
    }
}
$stats['avgDraws'] = round($stats['avgDraws'] / $N, 1);
echo json_encode($stats), "\n";
