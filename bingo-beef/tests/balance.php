<?php
// Balance: Spieler „Chip-Rennen“ (sammelt B-I-N-G-O) gegen „Linien“ (setzt gierig). Ohne Aktionen ausser Aufräumen.
define('BB', 1);
require __DIR__ . '/../app/config.php';
require __DIR__ . '/../app/lib/game.php';
$N = (int)($argv[1] ?? 1000);
$w = ['rush' => 0, 'line' => 0, 'draw' => 0]; $how = [];
function pickFor(array $s, int $p, string $style): array {
    $m = $s['m']; $chips = $m['chips'][$p]; $pre = Game::chipPrefix($chips);
    $settable = [];
    foreach ($m['market'] as $n) { $i = array_search($n, $m['cards'][$p], true); if ($i !== false && !$m['marked'][$p][$i]) $settable[] = $n; }
    if ($style === 'rush' && $pre === count($chips) && $pre < 5) foreach ($m['market'] as $n) if (Game::letter($n) === 'BINGO'[$pre]) return [$n, 'chip'];
    if ($settable) {
        $best = null; $bv = -1;
        foreach ($settable as $n) { $i = array_search($n, $m['cards'][$p], true); $v = 0;
            foreach (Game::lines() as $cells) if (in_array($i, $cells, true)) { $miss = 0; foreach ($cells as $c) if (!$m['marked'][$p][$c]) $miss++; $v += 1 / $miss; }
            if ($v > $bv) { $bv = $v; $best = $n; } }
        return [$best, 'set'];
    }
    return [$m['market'][array_rand($m['market'])], 'chip'];
}
for ($g = 0; $g < $N; $g++) {
    $t = 1.0; $rush = $g % 2;
    $s = Game::newRoom('BALAN1', 'A', 'x', $t); $s['players'][1] = Game::newPlayer('B', 'y', $t); Game::startMatch($s, $t);
    while ($s['phase'] !== 'over') {
        $t++; $m = $s['m'];
        if ($s['phase'] === 'draft' || ($s['phase'] === 'final' && $m['final']['stage'] === 'pick')) {
            $p = $s['phase'] === 'final' ? $m['final']['q'] : $m['order'][$m['pickIdx']];
            if (!$m['market']) { Game::actAction($s, $p, 'pass', null, $t); continue; }
            [$n, $use] = pickFor($s, $p, $p === $rush ? 'rush' : 'line');
            Game::actPick($s, $p, $n, $use, $t);
        } elseif ($s['phase'] === 'final') Game::actAction($s, $m['final']['q'], 'pass', null, $t);
        else {
            for ($p = 0; $p < 2 && $s['phase'] === 'action'; $p++) {
                $type = 'pass'; $chips = $s['m']['chips'][$p];
                // Rusher räumt falsche Chips mit passender Aktion weg
                if ($p === $rush && Game::chipPrefix($chips) < count($chips)) { $bad = $chips[Game::chipPrefix($chips)]; if ($bad === 'B') $type = 'bunker'; if ($bad === 'N') $type = 'nachlegen'; }
                Game::actAction($s, $p, $type, null, $t);
            }
        }
    }
    $r = $s['result']; $how[$r['how']] = ($how[$r['how']] ?? 0) + 1;
    if ($r['winner'] === null) $w['draw']++; elseif ($r['winner'] === $rush) $w['rush']++; else $w['line']++;
}
printf("Chip-Rennen %d%% · Linien %d%% · Unentschieden %d%%  %s\n", 100 * $w['rush'] / $N, 100 * $w['line'] / $N, 100 * $w['draw'] / $N, json_encode($how));
