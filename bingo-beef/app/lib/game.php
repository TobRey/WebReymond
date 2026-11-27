<?php
if (!defined('BB')) { http_response_code(404); exit; }

/**
 * BINGO BEEF 2 – „Kugel-Draft“. Rundenbasiert, ohne Zeitlimits. Der Server ist verbindlich.
 * Runde: Auslage (4 Kugeln) → Draft A-B-B-A (setzen oder als Chip behalten) → verdeckte Aktion beider → Aufdecken → Siegprüfung.
 */
final class Game
{
    const MARKET = 4;
    const PICKS = 4;
    const CHIP_MAX = 5;
    const FREEZE_ROUNDS = 2;
    const LINES_TO_WIN = 2;
    const ONLINE_WINDOW = 8.0;
    const NUDGE_GAP = 8.0;

    /** Aktionen: Kosten in Chips (Buchstaben). '*' = beliebiger Chip, 'X3' = drei verschiedene. */
    const ACTIONS = [
        'bunker' => ['cost' => 'B', 'target' => null],
        'eis' => ['cost' => 'I', 'target' => 'opp'],
        'nachlegen' => ['cost' => 'N', 'target' => null],
        'joker' => ['cost' => 'G*', 'target' => 'own'],
        'tausch' => ['cost' => 'O', 'target' => 'own2'],
        'bombe' => ['cost' => 'X3', 'target' => 'opp'],
    ];

    public static function lines(): array
    {
        static $L = null;
        if ($L) return $L;
        $L = [];
        for ($r = 0; $r < 5; $r++) $L[] = [$r * 5, $r * 5 + 1, $r * 5 + 2, $r * 5 + 3, $r * 5 + 4];
        for ($c = 0; $c < 5; $c++) $L[] = [$c, 5 + $c, 10 + $c, 15 + $c, 20 + $c];
        $L[] = [0, 6, 12, 18, 24];
        $L[] = [4, 8, 12, 16, 20];
        return $L;
    }

    public static function letter(int $n): string { return 'BINGO'[intdiv($n - 1, 15)]; }

    public static function newRoom(string $code, string $name, string $tokenHash, float $now): array
    {
        return [
            'v' => 2, 'code' => $code, 'created' => $now, 'version' => 1, 'matchNo' => 0,
            'players' => [self::newPlayer($name, $tokenHash, $now), null],
            'phase' => 'lobby', 'events' => [], 'evSeq' => 0, 'rematch' => [false, false],
            'result' => null, 'series' => [0, 0], 'm' => null,
        ];
    }

    public static function newTutorial(string $code, string $name, string $tokenHash, float $now): array
    {
        $s = self::newRoom($code, $name, $tokenHash, $now);
        $s['tutorial'] = true;
        $s['players'][0]['ready'] = true;
        $s['players'][1] = ['name' => 'Robo-Rudi', 'tok' => '', 'ready' => true, 'seen' => $now, 'nudge' => 0, 'bot' => true];
        self::startMatch($s, $now);
        return $s;
    }

    public static function newPlayer(string $name, string $tokenHash, float $now): array
    {
        return ['name' => $name, 'tok' => $tokenHash, 'ready' => false, 'seen' => $now, 'nudge' => 0];
    }

    public static function shuffleArr(array &$a): void
    {
        for ($i = count($a) - 1; $i > 0; $i--) {
            $j = random_int(0, $i);
            [$a[$i], $a[$j]] = [$a[$j], $a[$i]];
        }
    }

    public static function newCard(): array
    {
        $cols = [];
        for ($c = 0; $c < 5; $c++) {
            $nums = range($c * 15 + 1, $c * 15 + 15);
            self::shuffleArr($nums);
            $cols[] = array_slice($nums, 0, 5);
        }
        $card = [];
        for ($r = 0; $r < 5; $r++) for ($c = 0; $c < 5; $c++) $card[] = $cols[$c][$r];
        $card[12] = 0;
        return $card;
    }

    public static function ev(array &$s, string $type, array $data, float $t): void
    {
        $s['evSeq']++;
        $s['events'][] = ['id' => $s['evSeq'], 'type' => $type, 't' => $t] + $data;
        if (count($s['events']) > 80) $s['events'] = array_slice($s['events'], -80);
    }

    public static function startMatch(array &$s, float $now): void
    {
        $script = null;
        $tries = 0;
        do {
            $c0 = self::newCard();
            do { $c1 = self::newCard(); } while ($c1 === $c0);
            // Tutorial (erstes Match): Auslage so bauen, dass Setzen, Wegschnappen, Chip und Eis vorkommen
            if (!empty($s['tutorial']) && $s['matchNo'] === 0) $script = self::tutorialScript($c0, $c1);
        } while (!empty($s['tutorial']) && $s['matchNo'] === 0 && !$script && ++$tries < 200);
        $bag = range(1, 75);
        self::shuffleArr($bag);
        if ($script) {
            $bag = array_values(array_diff($bag, [$script['a'], $script['c'], $script['x'], $script['d']]));
            array_push($bag, $script['d'], $script['x'], $script['c'], $script['a']); // array_pop → A, C, X, D
        }
        $mk = array_fill(0, 25, false); $mk[12] = true;
        $s['matchNo']++;
        $s['m'] = [
            'cards' => [$c0, $c1], 'marked' => [$mk, $mk], 'frozen' => [[], []],
            'bag' => $bag, 'market' => [], 'round' => 0, 'order' => [], 'pickIdx' => 0,
            'first' => random_int(0, 1), 'chips' => [[], []], 'taken' => [],
            'bunker' => [0, 0], 'extra' => [false, false], 'act' => [null, null],
            'linesDone' => [[], []], 'reveal' => null, 'script' => $script, 'final' => null,
            'squares' => [[], []], 'tickets' => [0, 0], 'bombs' => [0, 0],
        ];
        if ($script) $s['m']['first'] = 1; // → Spieler beginnt
        $s['result'] = null;
        $s['rematch'] = [false, false];
        $s['events'] = [];
        self::ev($s, 'start', ['matchNo' => $s['matchNo']], $now);
        self::newRound($s, $now);
    }

    /** Zahlen für die geskriptete erste Tutorial-Runde (Spieler 0 = Mensch, 1 = Bot). */
    private static function tutorialScript(array $me, array $bot): ?array
    {
        $only = fn(array $x, array $y) => array_values(array_filter($x, fn($n) => $n && !in_array($n, $y, true)));
        $mine = $only($me, $bot);
        $his = $only($bot, $me);
        $hisI = array_values(array_filter($his, fn($n) => $n >= 16 && $n <= 30));
        $none = array_values(array_diff(range(1, 75), $me, $bot));
        $none = array_values(array_filter($none, fn($n) => $n < 16 || $n > 30));
        if (!$mine || !$hisI || count($his) < 2 || !$none) return null;
        $x = $hisI[0];
        $d = array_values(array_diff($his, [$x]))[0];
        return ['a' => $mine[0], 'x' => $x, 'c' => $none[0], 'd' => $d];
    }

    // ---------- Bot (Tutorial-Gegner) ----------
    /** Führt genau einen Bot-Schritt aus, falls der Bot gerade dran ist. */
    public static function botStep(array &$s, float $t): bool
    {
        $b = 1; $h = 0;
        if (empty($s['tutorial']) || !$s['m']) return false;
        $m = $s['m'];
        $script = ($s['matchNo'] === 1 && $m['round'] === 1) ? $m['script'] : null;
        if (($m['tickets'][$b] ?? 0) > 0 && in_array($s['phase'], ['draft', 'action', 'final'], true)) { self::actScratch($s, $b, $t); return true; }
        if ($s['phase'] === 'draft' && ($m['order'][$m['pickIdx']] ?? -1) === $b) {
            if ($script) {
                $n = in_array($script['d'], $m['market'], true) ? $script['d'] : $script['c'];
                if (!in_array($n, $m['market'], true)) $n = array_values(array_diff($m['market'], [$script['x']]))[0] ?? $m['market'][0];
                $idx = array_search($n, $m['cards'][$b], true);
                self::actPick($s, $b, $n, ($idx !== false && !$m['marked'][$b][$idx]) ? 'set' : 'chip', $t);
                return true;
            }
            [$n, $use] = self::botChoosePick($s);
            self::actPick($s, $b, $n, $use, $t);
            $last = end($s['events']);
            if ($last && $last['type'] === 'pick' && !empty($last['snatched']) && random_int(0, 99) < 45) self::ev($s, 'react', ['p' => $b, 'k' => ['t3', 'e0', 'e3'][random_int(0, 2)]], $t);
            return true;
        }
        if ($s['phase'] === 'final' && $m['final']['q'] === $b) {
            if ($m['final']['stage'] === 'pick') {
                if ($m['market']) { [$n, $use] = self::botChoosePick($s); self::actPick($s, $b, $n, $use, $t); }
                else self::actAction($s, $b, 'pass', null, $t);
                return true;
            }
            // Joker, wenn er damit gleichzieht
            if (self::payment($m['chips'][$b], 'joker')) {
                foreach (self::lineInfo($s, $b) as $l) if (count($l['miss']) === 1 && !$m['marked'][$b][$l['miss'][0]] && count(self::completeLines($s, $b)) + 1 >= self::LINES_TO_WIN) {
                    self::actAction($s, $b, 'joker', $l['miss'][0], $t); return true;
                }
            }
            self::actAction($s, $b, 'pass', null, $t);
            return true;
        }
        if ($s['phase'] === 'action' && $m['act'][$b] === null) {
            if ($script) { self::actAction($s, $b, 'pass', null, $t); return true; }
            [$type, $tg] = self::botChooseAction($s);
            $r = self::actAction($s, $b, $type, $tg, $t);
            if (isset($r['err'])) self::actAction($s, $b, 'pass', null, $t);
            return true;
        }
        return false;
    }

    private static function lineInfo(array $s, int $p): array
    {
        $alive = array_flip(array_merge($s['m']['bag'], $s['m']['market']));
        $out = [];
        foreach (self::lines() as $li => $cells) {
            $miss = []; $dead = false;
            foreach ($cells as $i) if (!self::counts($s, $p, $i)) {
                $miss[] = $i;
                $n = $s['m']['cards'][$p][$i];
                if (!$s['m']['marked'][$p][$i] && !isset($alive[$n])) $dead = true;
            }
            $out[] = ['cells' => $cells, 'miss' => $miss, 'dead' => $dead];
        }
        return $out;
    }

    private static function botChoosePick(array $s): array
    {
        $b = 1; $h = 0; $m = $s['m'];
        $mine = self::lineInfo($s, $b); $his = self::lineInfo($s, $h);
        $best = null; $bestV = -1;
        foreach ($m['market'] as $n) {
            $bi = array_search($n, $m['cards'][$b], true);
            $hi = array_search($n, $m['cards'][$h], true);
            $deny = 0;
            if ($hi !== false && !$m['marked'][$h][$hi]) foreach ($his as $l) if (!$l['dead'] && $l['miss'] && in_array($hi, $l['cells'], true)) $deny += count($l['miss']) === 1 ? 4 : 1 / count($l['miss']);
            // Chip-Wert: passt der Buchstabe als nächster in die B-I-N-G-O-Reihe?
            $chips = $m['chips'][$b]; $pre = self::chipPrefix($chips);
            $chipV = count($chips) < self::CHIP_MAX ? 1.3 : 0;
            if ($chipV && $pre === count($chips) && 'BINGO'[$pre] === self::letter($n)) $chipV += 1 + 2 * $pre;
            // Spieler kurz vor Chip-BINGO? Dann seinen nächsten Buchstaben wegschnappen
            $hc = $m['chips'][$h]; $hp = self::chipPrefix($hc);
            if ($hp >= 3 && $hp === count($hc) && 'BINGO'[$hp] === self::letter($n)) $deny += 2 * $hp;
            $opts = [['chip', $chipV + $deny]];
            if ($bi !== false && !$m['marked'][$b][$bi]) {
                $v = 1;
                foreach ($mine as $l) if (!$l['dead'] && $l['miss'] && in_array($bi, $l['cells'], true)) $v += count($l['miss']) === 1 ? 12 : 6 / count($l['miss']);
                $opts[] = ['set', $v + $deny];
            }
            foreach ($opts as [$use, $v]) {
                $v += random_int(0, 700) / 100; // viel Zufall: Übungsgegner, kein Profi
                if ($v > $bestV) { $bestV = $v; $best = [$n, $use]; }
            }
        }
        return $best;
    }

    private static function botChooseAction(array $s): array
    {
        $b = 1; $h = 0; $m = $s['m'];
        $chips = $m['chips'][$b];
        $his = self::lineInfo($s, $h); $mine = self::lineInfo($s, $b);
        $hisLines = self::completeLines($s, $h);
        // Gefahr: Spieler hat eine Linie, der nur noch 1 Feld fehlt, oder schon eine fertige Linie
        $threat = null;
        foreach ($his as $l) if (!$l['dead'] && count($l['miss']) === 1) { $threat = $l; break; }
        $safe = [];
        foreach ($hisLines as $li) foreach (self::lines()[$li] as $i) $safe[$i] = true;
        if (($threat || $hisLines) && random_int(0, 99) < 30) {
            $cells = $threat ? $threat['cells'] : self::lines()[$hisLines[0]];
            $targets = array_values(array_filter($cells, fn($i) => $i !== 12 && $m['marked'][$h][$i] && !isset($m['frozen'][$h][(string)$i])));
            if ($targets && self::payment($chips, 'eis')) return ['eis', $targets[array_rand($targets)]];
            $bt = array_values(array_filter($targets, fn($i) => !isset($safe[$i])));
            if ($bt && self::payment($chips, 'bombe')) return ['bombe', $bt[array_rand($bt)]];
        }
        if (random_int(0, 1)) foreach ($mine as $l) if (!$l['dead'] && count($l['miss']) === 1 && self::payment($chips, 'joker')) return ['joker', $l['miss'][0]];
        if (count(self::completeLines($s, $b)) >= 1 && self::payment($chips, 'bunker') && random_int(0, 1)) return ['bunker', null];
        if (self::payment($chips, 'nachlegen') && random_int(0, 2) === 0) return ['nachlegen', null];
        return ['pass', null];
    }

    // ---------- Linien ----------
    public static function counts(array $s, int $p, int $i): bool
    {
        return $s['m']['marked'][$p][$i] && !isset($s['m']['frozen'][$p][(string)$i]);
    }

    public static function completeLines(array $s, int $p): array
    {
        $out = [];
        foreach (self::lines() as $li => $cells) {
            $ok = true;
            foreach ($cells as $i) if (!self::counts($s, $p, $i)) { $ok = false; break; }
            if ($ok) $out[] = $li;
        }
        return $out;
    }

    private static function trackLines(array &$s, float $t): void
    {
        for ($p = 0; $p < 2; $p++) {
            $now = self::completeLines($s, $p);
            foreach (array_diff($now, $s['m']['linesDone'][$p]) as $li) self::ev($s, 'line', ['p' => $p, 'line' => $li], $t);
            foreach (array_diff($s['m']['linesDone'][$p], $now) as $li) self::ev($s, 'line_lost', ['p' => $p, 'line' => $li], $t);
            $s['m']['linesDone'][$p] = $now;
        }
    }

    // ---------- Runden ----------
    private static function newRound(array &$s, float $t): void
    {
        $m = &$s['m'];
        $m['round']++;
        $m['act'] = [null, null];
        $want = self::MARKET + ($m['extra'][0] ? 1 : 0) + ($m['extra'][1] ? 1 : 0);
        $m['market'] = [];
        while (count($m['market']) < $want && $m['bag']) $m['market'][] = array_pop($m['bag']);
        if (!$m['market']) { unset($m); self::finalCheck($s, $t); return; }
        // Wer beginnt? Nachlegen > weniger Linien > Wechsel
        if ($m['extra'][0] !== $m['extra'][1]) $first = $m['extra'][0] ? 0 : 1;
        else {
            $a = count($m['linesDone'][0]); $b = count($m['linesDone'][1]);
            $first = $a < $b ? 0 : ($b < $a ? 1 : 1 - $m['first']);
        }
        $m['first'] = $first;
        $m['extra'] = [false, false];
        $o = 1 - $first;
        $m['order'] = array_slice([$first, $o, $o, $first], 0, min(self::PICKS, count($m['market'])));
        $m['pickIdx'] = 0;
        $s['phase'] = 'draft';
        unset($m);
        self::ev($s, 'round', ['round' => $s['m']['round'], 'market' => $s['m']['market'], 'first' => $first], $t);
    }

    public static function actPick(array &$s, int $p, int $n, string $use, float $t): array
    {
        $final = $s['phase'] === 'final';
        if (!$final && $s['phase'] !== 'draft') return ['err' => 'Gerade wird nicht gedraftet.'];
        $m = &$s['m'];
        if ($final) {
            if ($m['final']['q'] !== $p || $m['final']['stage'] !== 'pick') return ['err' => 'Du bist nicht dran.'];
        } elseif (($m['order'][$m['pickIdx']] ?? -1) !== $p) return ['err' => 'Du bist nicht dran.'];
        $k = array_search($n, $m['market'], true);
        if ($k === false) return ['err' => 'Diese Kugel liegt nicht in der Auslage.'];
        $idx = array_search($n, $m['cards'][$p], true);
        $canSet = $idx !== false && !$m['marked'][$p][$idx];
        if ($use === 'set' && !$canSet) return ['err' => 'Diese Zahl kannst du nicht setzen.'];
        $q = 1 - $p;
        $oIdx = array_search($n, $m['cards'][$q], true);
        $snatched = $oIdx !== false && !$m['marked'][$q][$oIdx];
        if ($use === 'set') {
            $m['marked'][$p][$idx] = true;
            $m['taken'][(string)$n] = [$p, 'set'];
        } elseif (count($m['chips'][$p]) < self::CHIP_MAX) {
            $m['chips'][$p][] = self::letter($n);
            $m['taken'][(string)$n] = [$p, 'chip'];
            $use = 'chip';
        } else {
            $m['taken'][(string)$n] = [$p, 'lost'];
            $use = 'lost';
        }
        array_splice($m['market'], $k, 1);
        if (!$final) $m['pickIdx']++;
        $done = !$final && $m['pickIdx'] >= count($m['order']);
        unset($m);
        self::ev($s, 'pick', ['p' => $p, 'n' => $n, 'use' => $use, 'cell' => $use === 'set' ? $idx : null, 'snatched' => $snatched, 'oppCell' => $snatched ? $oIdx : null], $t);
        self::trackLines($s, $t);
        self::checkSquares($s, $t);
        if ($final) { $s['m']['final']['stage'] = 'act'; return ['ok' => true]; }
        // Sieg sofort prüfen (2 Linien / Chip-BINGO / niemand kommt mehr weiter)
        if (self::evaluate($s, $t)) return ['ok' => true];
        if ($done) {
            // Übrige Kugeln zurück in den Sack (zufällige Position)
            foreach ($s['m']['market'] as $rest) {
                $pos = random_int(0, count($s['m']['bag']));
                array_splice($s['m']['bag'], $pos, 0, [$rest]);
            }
            $back = $s['m']['market'];
            $s['m']['market'] = [];
            $s['phase'] = 'action';
            self::ev($s, 'action_open', ['back' => $back], $t);
        }
        return ['ok' => true];
    }

    // ---------- Aktionen ----------
    /** Wählt die zu zahlenden Chips oder null, wenn nicht bezahlbar. */
    public static function payment(array $chips, string $type): ?array
    {
        $cnt = array_count_values($chips);
        $cost = self::ACTIONS[$type]['cost'];
        if ($cost === 'X3') {
            if (count($cnt) < 3) return null;
            arsort($cnt);
            return array_slice(array_keys($cnt), 0, 3);
        }
        if ($cost === 'G*') {
            if (($cnt['G'] ?? 0) < 1 || count($chips) < 2) return null;
            $cnt['G']--;
            if ($cnt['G'] === 0) unset($cnt['G']);
            arsort($cnt);
            return ['G', array_key_first($cnt)];
        }
        return ($cnt[$cost] ?? 0) >= 1 ? [$cost] : null;
    }

    private static function pay(array &$chips, array $letters): void
    {
        foreach ($letters as $l) {
            $k = array_search($l, $chips, true);
            if ($k !== false) array_splice($chips, $k, 1);
        }
    }

    public static function actAction(array &$s, int $p, string $type, $target, float $t): array
    {
        if ($s['phase'] === 'final') return self::finalAction($s, $p, $type, $target, $t);
        if ($s['phase'] !== 'action') return ['err' => 'Gerade ist keine Aktionsphase.'];
        $m = &$s['m'];
        if ($m['act'][$p] !== null) return ['ok' => true]; // idempotent
        $q = 1 - $p;
        $tg = null;
        if ($type !== 'pass') {
            if (!isset(self::ACTIONS[$type])) return ['err' => 'Unbekannte Aktion.'];
            $freeBomb = $type === 'bombe' && ($m['bombs'][$p] ?? 0) > 0;
            if (!$freeBomb && self::payment($m['chips'][$p], $type) === null) return ['err' => 'Dafür fehlen dir Chips.'];
            switch (self::ACTIONS[$type]['target']) {
                case 'own':
                    $tg = is_numeric($target) ? (int)$target : -1;
                    if ($tg < 0 || $tg > 24 || $m['marked'][$p][$tg]) return ['err' => 'Wähle ein unmarkiertes eigenes Feld.'];
                    break;
                case 'own2':
                    if (!is_array($target) || count($target) !== 2) return ['err' => 'Wähle zwei benachbarte Felder.'];
                    $a = (int)$target[0]; $b = (int)$target[1];
                    if ($a < 0 || $a > 24 || $b < 0 || $b > 24 || $a === $b || $a === 12 || $b === 12) return ['err' => 'Ungültige Felder.'];
                    if (!((abs($a - $b) === 5) || (abs($a - $b) === 1 && intdiv($a, 5) === intdiv($b, 5)))) return ['err' => 'Die Felder müssen nebeneinander liegen.'];
                    if ($m['marked'][$p][$a] || $m['marked'][$p][$b]) return ['err' => 'Nur unmarkierte Zahlen tauschen.'];
                    $tg = [min($a, $b), max($a, $b)];
                    break;
                case 'opp':
                    $tg = is_numeric($target) ? (int)$target : -1;
                    if ($tg < 0 || $tg > 24 || $tg === 12 || !$m['marked'][$q][$tg]) return ['err' => 'Wähle ein markiertes Gegnerfeld (nicht die Mitte).'];
                    if ($type === 'bombe') {
                        unset($m);
                        foreach (self::completeLines($s, $q) as $li) if (in_array($tg, self::lines()[$li], true)) return ['err' => 'Felder in fertigen Linien sind vor der Bombe sicher.'];
                        $m = &$s['m'];
                    }
                    break;
            }
        }
        $m['act'][$p] = ['type' => $type, 'target' => $tg];
        $both = $m['act'][0] !== null && $m['act'][1] !== null;
        unset($m);
        if ($both) self::resolve($s, $t);
        return ['ok' => true];
    }

    /** Aufdecken: Bunker → eigene Karte (Nachlegen, Joker, Tausch) → Angriffe (Eis, Bombe). */
    private static function resolve(array &$s, float $t): void
    {
        $m = &$s['m'];
        $round = $m['round'];
        $act = $m['act'];
        $res = [null, null];
        $do = [];
        for ($p = 0; $p < 2; $p++) {
            $a = $act[$p];
            if ($a['type'] === 'pass') { $res[$p] = ['type' => 'pass']; continue; }
            $free = $a['type'] === 'bombe' && ($m['bombs'][$p] ?? 0) > 0;
            $do[$p] = $free ? [] : self::payment($m['chips'][$p], $a['type']);
            if ($free) $m['bombs'][$p]--;
            $res[$p] = ['type' => $a['type'], 'target' => $a['target'], 'paid' => $do[$p], 'note' => '', 'free' => $free];
        }
        // 1) Bunker
        for ($p = 0; $p < 2; $p++) if (isset($do[$p]) && $act[$p]['type'] === 'bunker') {
            self::pay($m['chips'][$p], $do[$p]);
            $m['bunker'][$p] = $round + 1;
        }
        // 2) Eigene Karte
        for ($p = 0; $p < 2; $p++) {
            if (!isset($do[$p])) continue;
            $ty = $act[$p]['type']; $tg = $act[$p]['target'];
            if ($ty === 'nachlegen') { self::pay($m['chips'][$p], $do[$p]); $m['extra'][$p] = true; }
            if ($ty === 'joker') {
                self::pay($m['chips'][$p], $do[$p]);
                if (!$m['marked'][$p][$tg]) $m['marked'][$p][$tg] = true; else $res[$p]['note'] = 'ungültig';
            }
            if ($ty === 'tausch') {
                self::pay($m['chips'][$p], $do[$p]);
                [$a, $b] = $tg;
                if (!$m['marked'][$p][$a] && !$m['marked'][$p][$b]) [$m['cards'][$p][$a], $m['cards'][$p][$b]] = [$m['cards'][$p][$b], $m['cards'][$p][$a]];
                else $res[$p]['note'] = 'ungültig';
            }
        }
        // 3) Angriffe
        for ($p = 0; $p < 2; $p++) {
            if (!isset($do[$p])) continue;
            $ty = $act[$p]['type'];
            if ($ty !== 'eis' && $ty !== 'bombe') continue;
            $q = 1 - $p; $cell = $act[$p]['target'];
            self::pay($m['chips'][$p], $do[$p]);
            if ($m['bunker'][$q] >= $round) { $res[$p]['note'] = 'blocked'; continue; }
            if (!$m['marked'][$q][$cell] || $cell === 12) { $res[$p]['note'] = 'ungültig'; continue; }
            if ($ty === 'eis') {
                $m['frozen'][$q][(string)$cell] = self::FREEZE_ROUNDS;
            } else {
                $m['marked'][$q][$cell] = false;
                unset($m['frozen'][$q][(string)$cell]);
                $n = $m['cards'][$q][$cell];
                // Nur eine wirklich vergebene Kugel kommt zurück (Joker-Felder haben keine Kugel verbraucht)
                if (isset($m['taken'][(string)$n])) {
                    unset($m['taken'][(string)$n]);
                    $pos = random_int(0, count($m['bag']));
                    array_splice($m['bag'], $pos, 0, [$n]);
                }
                $res[$p]['n'] = $n;
            }
        }
        $m['reveal'] = $res;
        unset($m);
        self::ev($s, 'reveal', ['res' => $res, 'round' => $round], $t);
        self::trackLines($s, $t);
        self::checkSquares($s, $t);
        if (self::evaluate($s, $t)) return;
        // Eis taut ab
        for ($p = 0; $p < 2; $p++) {
            foreach ($s['m']['frozen'][$p] as $cell => $left) {
                if ($left <= 1) { unset($s['m']['frozen'][$p][$cell]); self::ev($s, 'thaw', ['p' => $p, 'cell' => (int)$cell], $t); }
                else $s['m']['frozen'][$p][$cell] = $left - 1;
            }
        }
        self::trackLines($s, $t);
        if (self::evaluate($s, $t)) return;
        if (!$s['m']['bag']) { self::finalCheck($s, $t); return; }
        self::newRound($s, $t);
    }

    // ---------- Vierecke & Rubbellose ----------
    /** 2×2-Block aus gestempelten Feldern → einmalig ein Rubbellos. */
    private static function checkSquares(array &$s, float $t): void
    {
        for ($p = 0; $p < 2; $p++) {
            for ($r = 0; $r < 4; $r++) for ($c = 0; $c < 4; $c++) {
                $b = $r * 4 + $c;
                if (in_array($b, $s['m']['squares'][$p], true)) continue;
                $cells = [$r * 5 + $c, $r * 5 + $c + 1, $r * 5 + $c + 5, $r * 5 + $c + 6];
                foreach ($cells as $i) if (!$s['m']['marked'][$p][$i]) continue 2;
                $s['m']['squares'][$p][] = $b;
                $s['m']['tickets'][$p]++;
                self::ev($s, 'square', ['p' => $p, 'cells' => $cells], $t);
            }
        }
    }

    /** Rubbellos aufrubbeln: 3 zufällige Chips (bis maximal 5 Chips, der Rest verfällt). */
    public static function actScratch(array &$s, int $p, float $t): array
    {
        if (!in_array($s['phase'], ['draft', 'action', 'final'], true)) return ['err' => 'Gerade kannst du nicht rubbeln.'];
        if (($s['m']['tickets'][$p] ?? 0) < 1) return ['err' => 'Du hast kein Rubbellos.'];
        $s['m']['tickets'][$p]--;
        $letters = [];
        for ($i = 0; $i < 3; $i++) $letters[] = 'BINGO'[random_int(0, 4)];
        $kept = 0;
        foreach ($letters as $l) if (count($s['m']['chips'][$p]) < self::CHIP_MAX) { $s['m']['chips'][$p][] = $l; $kept++; }
        $jackpot = $letters[0] === $letters[1] && $letters[1] === $letters[2];
        if ($jackpot) $s['m']['bombs'][$p] = ($s['m']['bombs'][$p] ?? 0) + 1;
        self::ev($s, 'scratch', ['p' => $p, 'letters' => $letters, 'kept' => $kept, 'jackpot' => $jackpot], $t);
        if ($s['phase'] === 'draft' || $s['phase'] === 'action') self::evaluate($s, $t);
        return ['ok' => true];
    }

    // ---------- Sieg & Spielende ----------
    public static function chipPrefix(array $chips): int
    {
        $k = 0;
        while ($k < count($chips) && $k < 5 && $chips[$k] === 'BINGO'[$k]) $k++;
        return $k;
    }

    public static function chipBingo(array $chips): bool { return implode('', $chips) === 'BINGO'; }

    /** Siegbedingung erfüllt: 2 fertige Linien oder Chip-BINGO (B-I-N-G-O in dieser Reihenfolge). */
    public static function meets(array $s, int $p): bool
    {
        return count(self::completeLines($s, $p)) >= self::LINES_TO_WIN || self::chipBingo($s['m']['chips'][$p]);
    }

    /** Kann Spieler p überhaupt noch gewinnen? (2 Linien erreichbar oder Chip-BINGO möglich) */
    public static function canStillWin(array $s, int $p): bool
    {
        $m = $s['m'];
        $alive = array_flip(array_merge($m['bag'], $m['market']));
        $letterAlive = ['B' => 0, 'I' => 0, 'N' => 0, 'G' => 0, 'O' => 0];
        foreach ($alive as $n => $_) $letterAlive[self::letter((int)$n)]++;
        $hand = array_count_values($m['chips'][$p]);
        $have = fn($l) => ($hand[$l] ?? 0) > 0 || $letterAlive[$l] > 0;
        // Chip-BINGO noch möglich?
        $chipOk = $have('B') && $have('I') && $have('N') && $have('G') && $have('O');
        if ($chipOk) return true;
        // Linien: fertig + noch erreichbar (ein totes Feld lässt sich per Joker oder Tausch retten)
        $card = $m['cards'][$p]; $mk = $m['marked'][$p];
        $done = 0; $reach = 0;
        foreach (self::lines() as $cells) {
            $dead = [];
            $complete = true;
            foreach ($cells as $i) if (!$mk[$i]) { $complete = false; if (!isset($alive[$card[$i]])) $dead[] = $i; }
            if ($complete) { $done++; continue; }
            if (!$dead) { $reach++; continue; }
            if (count($dead) > 1) continue;
            if ($have('G')) { $reach++; continue; }
            if ($have('O')) {
                $d = $dead[0];
                foreach ([$d - 5, $d + 5, ($d % 5) ? $d - 1 : -1, ($d % 5 < 4) ? $d + 1 : -1] as $nb) {
                    if ($nb < 0 || $nb > 24 || $nb === 12 || in_array($nb, $cells, true) || $mk[$nb]) continue;
                    if (isset($alive[$card[$nb]])) { $reach++; break; }
                }
            }
        }
        return $done + $reach >= self::LINES_TO_WIN;
    }

    /** Nach jedem Zug: Sieg → letzter Zug für den Gegner; niemand kommt weiter → Ende. true = normaler Ablauf stoppt. */
    private static function evaluate(array &$s, float $t): bool
    {
        if ($s['phase'] === 'over' || $s['phase'] === 'final') return true;
        $a = self::meets($s, 0); $b = self::meets($s, 1);
        if ($a && $b) { self::finishBoth($s, $t); return true; }
        if ($a || $b) { self::startFinal($s, $a ? 0 : 1, $t); return true; }
        $ca = self::canStillWin($s, 0); $cb = self::canStillWin($s, 1);
        if (!$ca && !$cb) { self::finalCheck($s, $t, 'stuck'); return true; }
        if (!$ca || !$cb) { self::endMatch($s, $ca ? 0 : 1, 'blocked', $t); return true; }
        return false;
    }

    private static function reason(array $s, int $p): string
    {
        return count(self::completeLines($s, $p)) >= self::LINES_TO_WIN ? 'lines' : 'bingo';
    }

    /** Beide erfüllen die Siegbedingung: mehr Linien gewinnt, sonst unentschieden. */
    private static function finishBoth(array &$s, float $t): void
    {
        $a = count(self::completeLines($s, 0)); $b = count(self::completeLines($s, 1));
        if ($a !== $b) { self::endMatch($s, $a > $b ? 0 : 1, 'both', $t); return; }
        self::endMatch($s, null, 'both', $t);
    }

    /** Spieler p hat die Siegbedingung erreicht – der Gegner bekommt genau einen letzten Zug. */
    private static function startFinal(array &$s, int $p, float $t): void
    {
        $q = 1 - $p;
        $m = &$s['m'];
        if (!$m['market']) while (count($m['market']) < 2 && $m['bag']) $m['market'][] = array_pop($m['bag']);
        $m['final'] = ['p' => $p, 'q' => $q, 'stage' => $m['market'] ? 'pick' : 'act', 'reason' => self::reason($s, $p)];
        $s['phase'] = 'final';
        unset($m);
        self::ev($s, 'final_turn', ['p' => $p, 'reason' => $s['m']['final']['reason']], $t);
    }

    /** Letzter Zug: erst eine Kugel (oder überspringen), dann Joker/Tausch (offen, sofort) oder beenden. */
    private static function finalAction(array &$s, int $p, string $type, $target, float $t): array
    {
        $m = &$s['m'];
        $f = $m['final'];
        if ($f['q'] !== $p) return ['err' => 'Du bist nicht dran.'];
        if ($f['stage'] === 'pick') {
            if ($type !== 'pass') return ['err' => 'Nimm zuerst eine Kugel oder überspringe.'];
            $m['final']['stage'] = 'act';
            return ['ok' => true];
        }
        if ($type !== 'pass') {
            if (!in_array($type, ['joker', 'tausch'], true)) return ['err' => 'Im letzten Zug gehen nur Joker und Tausch.'];
            $pay = self::payment($m['chips'][$p], $type);
            if ($pay === null) return ['err' => 'Dafür fehlen dir Chips.'];
            if ($type === 'joker') {
                $tg = is_numeric($target) ? (int)$target : -1;
                if ($tg < 0 || $tg > 24 || $m['marked'][$p][$tg]) return ['err' => 'Wähle ein unmarkiertes eigenes Feld.'];
                self::pay($m['chips'][$p], $pay);
                $m['marked'][$p][$tg] = true;
                $res = ['type' => 'joker', 'target' => $tg, 'note' => ''];
            } else {
                if (!is_array($target) || count($target) !== 2) return ['err' => 'Wähle zwei benachbarte Felder.'];
                $a = (int)$target[0]; $b = (int)$target[1];
                if ($a < 0 || $a > 24 || $b < 0 || $b > 24 || $a === $b || $a === 12 || $b === 12) return ['err' => 'Ungültige Felder.'];
                if (!((abs($a - $b) === 5) || (abs($a - $b) === 1 && intdiv($a, 5) === intdiv($b, 5)))) return ['err' => 'Die Felder müssen nebeneinander liegen.'];
                if ($m['marked'][$p][$a] || $m['marked'][$p][$b]) return ['err' => 'Nur unmarkierte Zahlen tauschen.'];
                self::pay($m['chips'][$p], $pay);
                [$m['cards'][$p][$a], $m['cards'][$p][$b]] = [$m['cards'][$p][$b], $m['cards'][$p][$a]];
                $res = ['type' => 'tausch', 'target' => [min($a, $b), max($a, $b)], 'note' => ''];
            }
            unset($m);
            $r2 = [null, null]; $r2[$p] = $res; $r2[1 - $p] = ['type' => 'pass'];
            self::ev($s, 'reveal', ['res' => $r2, 'round' => $s['m']['round'], 'final' => true], $t);
            self::trackLines($s, $t);
            self::checkSquares($s, $t);
            $m = &$s['m'];
        }
        // Kugeln der Auslage zurück, auswerten
        foreach ($m['market'] as $rest) array_splice($m['bag'], random_int(0, count($m['bag'])), 0, [$rest]);
        $m['market'] = [];
        $P = $f['p'];
        unset($m);
        if (self::meets($s, $p)) self::finishBoth($s, $t);
        else self::endMatch($s, $P, self::reason($s, $P), $t);
        return ['ok' => true];
    }

    /** Sack leer oder alle festgefahren: mehr Linien, dann längere Chip-Reihe, dann mehr Chips, sonst unentschieden. */
    private static function finalCheck(array &$s, float $t, string $how = 'sack'): void
    {
        $a = count(self::completeLines($s, 0)); $b = count(self::completeLines($s, 1));
        if ($a !== $b) { self::endMatch($s, $a > $b ? 0 : 1, $how, $t); return; }
        $pa = self::chipPrefix($s['m']['chips'][0]); $pb = self::chipPrefix($s['m']['chips'][1]);
        if ($pa !== $pb) { self::endMatch($s, $pa > $pb ? 0 : 1, $how, $t); return; }
        $ca = count($s['m']['chips'][0]); $cb = count($s['m']['chips'][1]);
        if ($ca !== $cb) { self::endMatch($s, $ca > $cb ? 0 : 1, $how, $t); return; }
        self::endMatch($s, null, 'draw', $t);
    }

    private static function endMatch(array &$s, ?int $winner, string $how, float $t): void
    {
        $s['phase'] = 'over';
        $lines = [count(self::completeLines($s, 0)), count(self::completeLines($s, 1))];
        $s['result'] = ['winner' => $winner, 'how' => $how, 'lines' => $lines, 'rounds' => $s['m']['round']];
        if ($winner !== null) $s['series'][$winner]++;
        self::ev($s, 'over', ['winner' => $winner, 'how' => $how, 'lines' => $lines], $t);
    }

    public static function actRematch(array &$s, int $p, float $now): array
    {
        if ($s['phase'] !== 'over') return ['err' => 'Das Match läuft noch.'];
        $s['rematch'][$p] = true;
        if (!empty($s['tutorial'])) $s['rematch'][1] = true;
        if ($s['rematch'][0] && $s['rematch'][1]) self::startMatch($s, $now);
        return ['ok' => true];
    }

    const REACTIONS = ['e0', 'e1', 'e2', 'e3', 'e4', 't0', 't1', 't2', 't3', 't4'];

    public static function actReact(array &$s, int $p, string $k, float $now): array
    {
        if (!in_array($k, self::REACTIONS, true)) return ['err' => 'Unbekannte Reaktion.'];
        if ($now - ($s['players'][$p]['react'] ?? 0) < 1.2) return ['ok' => true];
        $s['players'][$p]['react'] = $now;
        self::ev($s, 'react', ['p' => $p, 'k' => $k], $now);
        return ['ok' => true];
    }

    public static function actNudge(array &$s, int $p, float $now): array
    {
        if ($now - ($s['players'][$p]['nudge'] ?? 0) < self::NUDGE_GAP) return ['ok' => true];
        $s['players'][$p]['nudge'] = $now;
        self::ev($s, 'nudge', ['p' => $p], $now);
        return ['ok' => true];
    }

    // ---------- Sicht eines Spielers ----------
    public static function view(array $s, int $p, int $since, float $now): array
    {
        $q = 1 - $p;
        $who = fn($i) => $i === null ? null : ($i === $p ? 'me' : 'opp');
        $pl = [];
        foreach ([$p, $q] as $i) {
            $x = $s['players'][$i];
            $pl[] = $x ? ['name' => $x['name'], 'ready' => $x['ready'], 'online' => !empty($x['bot']) || ($now - $x['seen']) < self::ONLINE_WINDOW, 'bot' => !empty($x['bot'])] : null;
        }
        $out = [
            'ok' => true, 'now' => $now, 'code' => $s['code'], 'version' => $s['version'], 'phase' => $s['phase'],
            'matchNo' => $s['matchNo'], 'players' => $pl, 'rematch' => [$s['rematch'][$p], $s['rematch'][$q]],
            'series' => [$s['series'][$p], $s['series'][$q]], 'result' => null,
            'tutorial' => !empty($s['tutorial']),
        ];
        if ($s['result']) {
            $r = $s['result'];
            $out['result'] = ['winner' => $who($r['winner']), 'how' => $r['how'], 'lines' => [$r['lines'][$p], $r['lines'][$q]], 'rounds' => $r['rounds']];
        }
        $m = $s['m'];
        if ($m) {
            $side = function (int $i) use ($s, $m) {
                return [
                    'card' => $m['cards'][$i], 'marked' => $m['marked'][$i], 'frozen' => (object)$m['frozen'][$i],
                    'chips' => $m['chips'][$i], 'lines' => self::completeLines($s, $i),
                    'bunker' => $m['bunker'][$i] >= $m['round'], 'extra' => $m['extra'][$i],
                    'bingoLen' => self::chipPrefix($m['chips'][$i]), 'canWin' => self::canStillWin($s, $i),
                    'tickets' => $m['tickets'][$i] ?? 0, 'squares' => $m['squares'][$i] ?? [], 'bombs' => $m['bombs'][$i] ?? 0,
                ];
            };
            $out['me'] = $side($p);
            $out['opp'] = $side($q);
            $alive = array_merge($m['bag'], $m['market']);
            sort($alive);
            $taken = [];
            foreach ($m['taken'] as $n => [$tp, $use]) $taken[$n] = [$who($tp), $use];
            $out += [
                'round' => $m['round'], 'market' => $m['market'], 'bagCount' => count($m['bag']), 'alive' => $alive,
                'taken' => (object)$taken, 'order' => array_map($who, $m['order']), 'pickIdx' => $m['pickIdx'],
                'turn' => $s['phase'] === 'draft' ? $who($m['order'][$m['pickIdx']] ?? null) : ($s['phase'] === 'final' ? $who($m['final']['q']) : null),
                'final' => ($s['phase'] === 'final' && $m['final']) ? ['winner' => $who($m['final']['p']), 'turn' => $who($m['final']['q']), 'stage' => $m['final']['stage'], 'reason' => $m['final']['reason']] : null,
                'myAction' => $m['act'][$p], 'oppDecided' => $m['act'][$q] !== null,
                'actions' => self::ACTIONS,
                'tut' => (!empty($s['tutorial']) && $s['matchNo'] === 1) ? $m['script'] : null,
            ];
        }
        $evs = [];
        foreach ($s['events'] as $e) {
            if ($e['id'] <= $since) continue;
            if (array_key_exists('p', $e)) $e['who'] = $who($e['p']);
            if ($e['type'] === 'round') $e['first'] = $who($e['first']);
            if ($e['type'] === 'reveal') $e['res'] = ['me' => $e['res'][$p], 'opp' => $e['res'][$q]];
            if ($e['type'] === 'over') { $e['winner'] = $who($e['winner']); $e['lines'] = [$e['lines'][$p], $e['lines'][$q]]; }
            unset($e['p']);
            $evs[] = $e;
        }
        $out['events'] = $evs;
        $out['evSeq'] = $s['evSeq'];
        return $out;
    }
}
