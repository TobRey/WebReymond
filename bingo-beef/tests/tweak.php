<?php
// Testwerkzeug (nicht Teil der App): verändert einen Raumzustand unter Sperre.
// php tweak.php <datadir> <CODE> '<php-code mit $s>'
define('BB', 1);
require __DIR__ . '/../app/config.php';
require __DIR__ . '/../app/lib/storage.php';
require __DIR__ . '/../app/lib/game.php';
[$_, $dir, $code, $php] = $argv;
$st = new Storage(); $st->dir = $dir;
// Hilfsfunktion: Zahl von Zelle $cell (Spieler $p) als nächste Ziehung einplanen
function nextDraw(array &$s, int $p, int $cell): void {
    $n = $s['m']['cards'][$p][$cell]; $k = count($s['m']['drawn']);
    $j = array_search($n, $s['m']['order'], true);
    if ($j === false || $j < $k) return;
    [$s['m']['order'][$k], $s['m']['order'][$j]] = [$s['m']['order'][$j], $s['m']['order'][$k]];
}
echo json_encode($st->withRoom($code, function ($s) use ($php) {
    eval($php);
    $s['version']++;
    return ['state' => $s, 'out' => ['phase' => $s['phase'], 'drawn' => count($s['m']['drawn'] ?? [])]];
})), "\n";
