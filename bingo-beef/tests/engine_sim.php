<?php
// Engine-Simulation BINGO BEEF 2: viele Matches mit zufälligen Picks/Aktionen, prüft Regeln und Invarianten.
define('BB', 1);
require __DIR__ . '/../app/config.php';
require __DIR__ . '/../app/lib/game.php';
function fail($m, $s) { fwrite(STDERR, "FEHLER: $m\n" . json_encode(array_diff_key($s['m'], ['bag' => 1])) . "\n"); exit(1); }
$N = (int)($argv[1] ?? 500);
$st = ['matches' => 0, 'jackpot' => 0, 'freeBomb' => 0, 'scratch' => 0, 'scratchEnd' => 0, 'how' => [], 'finals' => 0, 'catchUp' => 0, 'draws' => 0, 'rounds' => 0, 'maxRounds' => 0, 'blocked' => 0, 'eis' => 0, 'bombe' => 0, 'joker' => 0, 'tausch' => 0, 'nachlegen' => 0, 'bunker' => 0, 'snatch' => 0, 'rejectedTurn' => 0];
$now = 1.0;
$s = Game::newRoom('TESTAA', 'A', 'x', $now);
$s['players'][1] = Game::newPlayer('B', 'y', $now);
Game::startMatch($s, $now);
$seen = 0;
while ($st['matches'] < $N) {
    $now += 1;
    $m = $s['m'];
    // Invarianten
    $all = array_merge($m['bag'], $m['market'], array_map('intval', array_keys($m['taken'])));
    if (count($all) !== 75 || count(array_unique($all)) !== 75) fail('Kugeln verloren/doppelt: ' . count($all), $s);
    for ($p = 0; $p < 2; $p++) {
        if (count($m['chips'][$p]) > 5) fail('zu viele Chips', $s);
        if ($m['bombs'][$p] < 0) fail('negative Gratis-Bomben', $s);
        if (!$m['marked'][$p][12] || $m['cards'][$p][12] !== 0) fail('Mitte', $s);
        foreach ($m['frozen'][$p] as $c => $l) if ($c == 12 || !$m['marked'][$p][$c]) fail('Eis ungültig', $s);
        foreach ($m['taken'] as $n => [$tp, $use]) if ($use === 'set' && $tp === $p && !in_array((int)$n, $m['cards'][$p], true)) fail('gesetzt, nicht auf Karte', $s);
    }
    if ($m['round'] > 30) fail('Partie endet nicht', $s);
    if (in_array($s['phase'], ['draft', 'action'], true)) {
        for ($pp = 0; $pp < 2; $pp++) for ($r = 0; $r < 4; $r++) for ($c = 0; $c < 4; $c++) {
            $cs = [$r * 5 + $c, $r * 5 + $c + 1, $r * 5 + $c + 5, $r * 5 + $c + 6];
            if (count(array_filter($cs, fn($i) => $m['marked'][$pp][$i])) === 4 && !in_array($r * 4 + $c, $m['squares'][$pp], true)) fail('Viereck ohne Rubbellos', $s);
        }
        // Rubbeln (zufällig)
        for ($pp = 0; $pp < 2; $pp++) if ($m['tickets'][$pp] > 0 && mt_rand(0, 1)) {
            $before = count($s['m']['chips'][$pp]);
            Game::actScratch($s, $pp, $now); $st['scratch']++;
            if (count($s['m']['chips'][$pp]) > 5 || count($s['m']['chips'][$pp]) < $before) fail('Rubbeln: Chips falsch', $s);
            if ($s['phase'] !== 'draft' && $s['phase'] !== 'action') { $st['scratchEnd']++; continue 2; }
            $m = $s['m'];
        }
        if (Game::meets($s, 0) || Game::meets($s, 1)) fail('Sieg nicht sofort erkannt', $s);
        if (!Game::canStillWin($s, 0) || !Game::canStillWin($s, 1)) fail('Festgefahren nicht erkannt', $s);
    }
    foreach ($s['events'] as $e) {
        if ($e['id'] <= $seen) continue; $seen = $e['id'];
        if ($e['type'] === 'pick' && $e['snatched']) $st['snatch']++;
        if ($e['type'] === 'scratch' && $e['jackpot']) $st['jackpot']++;
        if ($e['type'] === 'reveal') foreach ($e['res'] as $r) if ($r && $r['type'] !== 'pass') {
            if (!empty($r['free'])) $st['freeBomb']++; if ($r['note'] === 'blocked') $st['blocked']++; elseif (!$r['note']) $st[$r['type']]++; }
    }
    if ($s['phase'] === 'final') {
        $st['finals']++;
        $q = $m['final']['q'];
        if (isset(Game::actPick($s, 1 - $q, $m['market'][0] ?? 1, 'chip', $now)['ok'])) fail('Sieger darf im letzten Zug ziehen', $s);
        if ($m['final']['stage'] === 'pick' && $m['market']) {
            $n = $m['market'][array_rand($m['market'])]; $i = array_search($n, $m['cards'][$q], true);
            Game::actPick($s, $q, $n, ($i !== false && !$m['marked'][$q][$i]) ? 'set' : 'chip', $now);
        } elseif ($m['final']['stage'] === 'pick') Game::actAction($s, $q, 'pass', null, $now);
        if ($s['phase'] === 'final') {
            $c = array_keys(array_filter($s['m']['marked'][$q], fn($x) => !$x));
            if ($c && Game::payment($s['m']['chips'][$q], 'joker') && mt_rand(0, 1)) Game::actAction($s, $q, 'joker', $c[array_rand($c)], $now);
            else Game::actAction($s, $q, 'pass', null, $now);
        }
        if ($s['phase'] !== 'over') fail('Letzter Zug beendet das Match nicht', $s);
        if ($s['result']['how'] === 'both') $st['catchUp']++;
    } elseif ($s['phase'] === 'draft') {
        $p = $m['order'][$m['pickIdx']];
        // falscher Spieler wird abgelehnt
        if (isset(Game::actPick($s, 1 - $p, $m['market'][0], 'chip', $now)['err'])) $st['rejectedTurn']++; else fail('Zug ausser der Reihe akzeptiert', $s);
        $mk = $s['m']['market'];
        $choice = null;
        foreach ($mk as $n) { $i = array_search($n, $s['m']['cards'][$p], true); if ($i !== false && !$s['m']['marked'][$p][$i] && mt_rand(0, 4)) { $choice = [$n, 'set']; break; } }
        if (!$choice) $choice = [$mk[array_rand($mk)], 'chip'];
        $r = Game::actPick($s, $p, $choice[0], $choice[1], $now);
        if (isset($r['err'])) fail('Pick abgelehnt: ' . $r['err'], $s);
    } elseif ($s['phase'] === 'action') {
        for ($p = 0; $p < 2 && $s['phase'] === 'action'; $p++) {
            $q = 1 - $p; $mm = $s['m'];
            $opts = [['pass', null]];
            foreach (array_keys(Game::ACTIONS) as $ty) {
                if (Game::payment($mm['chips'][$p], $ty) === null && !($ty === 'bombe' && $mm['bombs'][$p] > 0)) continue;
                if ($ty === 'eis' || $ty === 'bombe') { $c = array_values(array_diff(array_keys(array_filter($mm['marked'][$q])), [12])); if ($ty === 'bombe') foreach (Game::completeLines($s, $q) as $li) $c = array_values(array_diff($c, Game::lines()[$li])); if ($c) $opts[] = [$ty, $c[array_rand($c)]]; }
                elseif ($ty === 'joker') { $c = array_keys(array_filter($mm['marked'][$p], fn($x) => !$x)); if ($c) $opts[] = [$ty, $c[array_rand($c)]]; }
                elseif ($ty === 'tausch') { for ($i = 0; $i < 24; $i++) foreach ([1, 5] as $d) { $j = $i + $d; if ($j < 25 && ($d === 5 || $i % 5 < 4) && $i != 12 && $j != 12 && !$mm['marked'][$p][$i] && !$mm['marked'][$p][$j]) { $opts[] = [$ty, [$i, $j]]; break 2; } } }
                else $opts[] = [$ty, null];
            }
            $o = $opts[array_rand($opts)];
            $r = Game::actAction($s, $p, $o[0], $o[1], $now);
            if (isset($r['err'])) fail("Aktion {$o[0]} abgelehnt: {$r['err']}", $s);
            $r2 = Game::actAction($s, $p, 'pass', null, $now); // Doppelklick idempotent
        }
    }
    if ($s['phase'] !== 'over') {
        $a = count(Game::completeLines($s, 0)); $b = count(Game::completeLines($s, 1));

    }
    if ($s['phase'] === 'over') {
        $r = $s['result']; $st['matches']++; $st['rounds'] += $r['rounds']; $st['maxRounds'] = max($st['maxRounds'], $r['rounds']);
        $st['how'][$r['how']] = ($st['how'][$r['how']] ?? 0) + 1;
        if ($r['how'] === 'lines' && $r['winner'] !== null && count(Game::completeLines($s, $r['winner'])) < 2) fail('Liniensieg ohne 2 Linien', $s);
        if ($r['how'] === 'bingo' && !Game::chipBingo($s['m']['chips'][$r['winner']])) fail('Chip-BINGO-Sieg ohne BINGO', $s);
        if ($r['winner'] === null) $st['draws']++;
        Game::actRematch($s, 0, $now);
        if ($s['phase'] !== 'over') fail('Revanche einseitig', $s);
        Game::actRematch($s, 1, $now);
        if ($s['phase'] !== 'draft' || $s['m']['round'] !== 1 || $s['m']['chips'] !== [[], []] || count($s['m']['bag']) !== 71) fail('Revanche-Reset', $s);
    }
}
$st['avgRounds'] = round($st['rounds'] / $N, 1);
unset($st['rounds']);
echo json_encode($st), "\n";
