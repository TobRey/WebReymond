<?php
if (!defined('BB')) { http_response_code(404); exit; }

/** Serverseitige, verbindliche Spiellogik. Zustand ist ein reines Array (JSON-Datei pro Raum). */
final class Game
{
    const DRAW_EVERY = 5.0;   // Sekunden zwischen Ziehungen
    const SHOP_TIME = 12.0;
    const REVEAL_TIME = 3.5;
    const BOUNTY_TIME = 9.0;
    const START_DELAY = 4.0;
    const AFTER_BOUNTY = 2.0;
    const SHOP_EVERY = 5;
    const BOUNTY_DRAWS = 5;
    const BOUNTY_COINS = 3;
    const FREEZE_DRAWS = 3;
    const LINES_TO_WIN = 2;
    const ONLINE_WINDOW = 7.0;

    const ITEMS = [
        'shuffle'  => ['price' => 2, 'target' => 'own2'],
        'piggy'    => ['price' => 2, 'target' => null],
        'shield'   => ['price' => 2, 'target' => null],
        'freeze'   => ['price' => 3, 'target' => 'opp'],
        'comeback' => ['price' => 3, 'target' => null],
        'joker'    => ['price' => 5, 'target' => 'own'],
    ];

    /** 12 Linien: 5 Reihen, 5 Spalten, 2 Diagonalen (Zellindex = r*5+c) */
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

    public static function scale(float $s): float { return $s * BB_TIME_SCALE; }

    public static function newRoom(string $code, string $name, string $tokenHash, float $now): array
    {
        return [
            'v' => 1, 'code' => $code, 'created' => $now, 'version' => 1, 'matchNo' => 0,
            'players' => [self::newPlayer($name, $tokenHash, $now), null],
            'phase' => 'lobby', 'phaseEnds' => 0, 'phaseStart' => $now,
            'events' => [], 'evSeq' => 0, 'rematch' => [false, false], 'result' => null,
            'm' => null,
        ];
    }

    public static function newPlayer(string $name, string $tokenHash, float $now): array
    {
        return ['name' => $name, 'tok' => $tokenHash, 'ready' => false, 'seen' => $now];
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

    public static function shuffleArr(array &$a): void
    {
        for ($i = count($a) - 1; $i > 0; $i--) {
            $j = random_int(0, $i);
            [$a[$i], $a[$j]] = [$a[$j], $a[$i]];
        }
    }

    public static function startMatch(array &$s, float $now): void
    {
        $c0 = self::newCard();
        do { $c1 = self::newCard(); } while ($c1 === $c0);
        $order = range(1, 75);
        self::shuffleArr($order);
        $mk = array_fill(0, 25, false); $mk[12] = true;
        $s['matchNo']++;
        $s['m'] = [
            'cards' => [$c0, $c1], 'marked' => [$mk, $mk], 'frozen' => [[], []],
            'order' => $order, 'drawn' => [],
            'coins' => [0, 0], 'shields' => [0, 0], 'piggy' => [0, 0], 'joker' => [false, false],
            'bounty' => [null, null], 'bountyDecided' => [false, false],
            'offers' => [[], []], 'buy' => [null, null], 'reveal' => null,
            'linesDone' => [[], []],
        ];
        $s['result'] = null;
        $s['rematch'] = [false, false];
        $s['events'] = [];
        $s['phase'] = 'draw';
        $s['phaseStart'] = $now;
        $s['phaseEnds'] = $now + self::scale(self::START_DELAY);
        self::ev($s, 'start', ['matchNo' => $s['matchNo']], $now);
    }

    public static function ev(array &$s, string $type, array $data, float $t): void
    {
        $s['evSeq']++;
        $s['events'][] = ['id' => $s['evSeq'], 'type' => $type, 't' => $t] + $data;
        if (count($s['events']) > 80) $s['events'] = array_slice($s['events'], -80);
    }

    // ---------- Linienlogik ----------
    public static function cellCounts(array $s, int $p, int $idx): bool
    {
        return $s['m']['marked'][$p][$idx] && !isset($s['m']['frozen'][$p][(string)$idx]);
    }

    /** @return int[] Indizes fertiger Linien (eingefrorene Felder zählen nicht) */
    public static function completeLines(array $s, int $p): array
    {
        $out = [];
        foreach (self::lines() as $li => $cells) {
            $ok = true;
            foreach ($cells as $i) if (!self::cellCounts($s, $p, $i)) { $ok = false; break; }
            if ($ok) $out[] = $li;
        }
        return $out;
    }

    public static function missingIn(array $s, int $p, int $li): array
    {
        $miss = [];
        foreach (self::lines()[$li] as $i) if (!$s['m']['marked'][$p][$i]) $miss[] = $i;
        return $miss;
    }

    /** Neue Linien als Events melden. */
    private static function trackLines(array &$s, float $t): void
    {
        for ($p = 0; $p < 2; $p++) {
            $now = self::completeLines($s, $p);
            $new = array_values(array_diff($now, $s['m']['linesDone'][$p]));
            foreach ($new as $li) self::ev($s, 'line', ['p' => $p, 'line' => $li], $t);
            $s['m']['linesDone'][$p] = $now;
        }
    }

    /** Siegprüfung. true, wenn das Match beendet wurde. */
    private static function checkWin(array &$s, float $t, bool $allDrawn = false): bool
    {
        $a = count(self::completeLines($s, 0));
        $b = count(self::completeLines($s, 1));
        $winner = null;
        if ($a >= self::LINES_TO_WIN || $b >= self::LINES_TO_WIN) {
            if ($a > $b) $winner = 0; elseif ($b > $a) $winner = 1;
        }
        if ($winner !== null) {
            self::endMatch($s, $winner, [$a, $b], $t);
            return true;
        }
        if ($allDrawn) {
            if ($a !== $b) { self::endMatch($s, $a > $b ? 0 : 1, [$a, $b], $t); return true; }
            self::endMatch($s, null, [$a, $b], $t);
            return true;
        }
        return false;
    }

    private static function endMatch(array &$s, ?int $winner, array $lines, float $t): void
    {
        $s['phase'] = 'over';
        $s['phaseStart'] = $t;
        $s['phaseEnds'] = 0;
        $s['result'] = ['winner' => $winner, 'lines' => $lines, 'draws' => count($s['m']['drawn'])];
        $s['m']['offers'] = [[], []];
        self::ev($s, 'over', ['winner' => $winner, 'lines' => $lines], $t);
    }

    // ---------- Kopfgeld ----------
    private static function checkBounties(array &$s, float $t): void
    {
        for ($p = 0; $p < 2; $p++) {
            $b = $s['m']['bounty'][$p];
            if (!$b || $b['state'] !== 'active') continue;
            if (in_array($b['line'], self::completeLines($s, $p), true)) {
                $s['m']['bounty'][$p]['state'] = 'won';
                $s['m']['coins'][$p] += self::BOUNTY_COINS;
                self::ev($s, 'bounty_win', ['p' => $p, 'line' => $b['line'], 'coins' => self::BOUNTY_COINS], $t);
            }
        }
    }

    private static function expireBounties(array &$s, float $t): void
    {
        for ($p = 0; $p < 2; $p++) {
            $b = $s['m']['bounty'][$p];
            if ($b && $b['state'] === 'active' && count($s['m']['drawn']) >= $b['until']) {
                $s['m']['bounty'][$p]['state'] = 'expired';
                self::ev($s, 'bounty_expired', ['p' => $p, 'line' => $b['line']], $t);
            }
        }
    }

    // ---------- Zeitlicher Ablauf ----------
    /** Führt alle fälligen Schritte bis $now aus. Rückgabe: ob sich etwas geändert hat. */
    public static function advance(array &$s, float $now): bool
    {
        $changed = false;
        for ($guard = 0; $guard < 400; $guard++) {
            $ph = $s['phase'];
            if ($ph === 'lobby' || $ph === 'over') break;
            $t = (float)$s['phaseEnds'];
            if ($t > $now) break;
            $changed = true;
            if ($ph === 'draw') self::stepDraw($s, $t);
            elseif ($ph === 'shop') self::stepShopEnd($s, $t);
            elseif ($ph === 'reveal') self::stepBountyStart($s, $t);
            elseif ($ph === 'bounty') self::stepBountyEnd($s, $t);
            else break;
        }
        return $changed;
    }

    private static function stepDraw(array &$s, float $t): void
    {
        $m = &$s['m'];
        $k = count($m['drawn']);
        if ($k >= 75) { self::checkWin($s, $t, true); return; }
        $n = $m['order'][$k];
        $m['drawn'][] = $n;
        $hits = [];
        for ($p = 0; $p < 2; $p++) {
            $idx = array_search($n, $m['cards'][$p], true);
            if ($idx !== false && !$m['marked'][$p][$idx]) {
                $m['marked'][$p][$idx] = true;
                $gain = 1;
                if ($m['piggy'][$p] > 0) { $gain++; $m['piggy'][$p]--; }
                $m['coins'][$p] += $gain;
                $hits[] = ['p' => $p, 'cell' => $idx, 'coins' => $gain];
            }
        }
        self::ev($s, 'draw', ['n' => $n, 'k' => $k + 1, 'hits' => $hits], $t);
        // Freeze zählt die Ziehungen herunter
        for ($p = 0; $p < 2; $p++) {
            foreach ($m['frozen'][$p] as $cell => $left) {
                if ($left <= 1) {
                    unset($m['frozen'][$p][$cell]);
                    self::ev($s, 'thaw', ['p' => $p, 'cell' => (int)$cell], $t);
                } else {
                    $m['frozen'][$p][$cell] = $left - 1;
                }
            }
        }
        unset($m);
        self::trackLines($s, $t);
        self::checkBounties($s, $t);
        $all = count($s['m']['drawn']) >= 75;
        if (self::checkWin($s, $t, $all)) return;
        if (count($s['m']['drawn']) % self::SHOP_EVERY === 0) {
            self::openShop($s, $t);
        } else {
            $s['phaseStart'] = $t;
            $s['phaseEnds'] = $t + self::scale(self::DRAW_EVERY);
        }
    }

    private static function openShop(array &$s, float $t): void
    {
        for ($p = 0; $p < 2; $p++) {
            $pool = array_keys(self::ITEMS);
            if ($s['m']['joker'][$p]) $pool = array_values(array_diff($pool, ['joker']));
            self::shuffleArr($pool);
            $s['m']['offers'][$p] = array_slice($pool, 0, 3);
            $s['m']['buy'][$p] = null;
        }
        $s['phase'] = 'shop';
        $s['phaseStart'] = $t;
        $s['phaseEnds'] = $t + self::scale(self::SHOP_TIME);
        self::ev($s, 'shop_open', [], $t);
    }

    /** Ende der Shopphase: gemeinsam aufdecken. Reihenfolge: Schilde → eigene Upgrades → Angriffe → Comeback. */
    private static function stepShopEnd(array &$s, float $t): void
    {
        $m = &$s['m'];
        $buy = $m['buy'];
        $res = [null, null];
        for ($p = 0; $p < 2; $p++) if ($buy[$p]) $res[$p] = ['item' => $buy[$p]['item'], 'target' => $buy[$p]['target'], 'ok' => true, 'note' => ''];
        $pay = function (int $p) use (&$m, $buy) { $m['coins'][$p] -= self::ITEMS[$buy[$p]['item']]['price']; };

        // 1) Schilde
        for ($p = 0; $p < 2; $p++) if ($buy[$p] && $buy[$p]['item'] === 'shield') { $pay($p); $m['shields'][$p]++; }
        // 2) Eigene Karte
        for ($p = 0; $p < 2; $p++) {
            if (!$buy[$p]) continue;
            $it = $buy[$p]['item']; $tg = $buy[$p]['target'];
            if ($it === 'shuffle') {
                [$a, $b] = $tg;
                if (!$m['marked'][$p][$a] && !$m['marked'][$p][$b]) {
                    [$m['cards'][$p][$a], $m['cards'][$p][$b]] = [$m['cards'][$p][$b], $m['cards'][$p][$a]];
                    $pay($p);
                } else { $res[$p]['ok'] = false; $res[$p]['note'] = 'ungültig'; }
            } elseif ($it === 'piggy') {
                $pay($p); $m['piggy'][$p] += 3;
            } elseif ($it === 'joker') {
                if (!$m['marked'][$p][$tg] && !$m['joker'][$p]) {
                    $m['marked'][$p][$tg] = true; $m['joker'][$p] = true; $pay($p);
                } else { $res[$p]['ok'] = false; $res[$p]['note'] = 'ungültig'; }
            }
        }
        // 3) Angriffe
        for ($p = 0; $p < 2; $p++) {
            if (!$buy[$p] || $buy[$p]['item'] !== 'freeze') continue;
            $q = 1 - $p; $cell = $buy[$p]['target'];
            $pay($p);
            if ($m['shields'][$q] > 0) {
                $m['shields'][$q]--;
                $res[$p]['ok'] = false; $res[$p]['note'] = 'blocked';
            } elseif ($cell !== 12 && $m['marked'][$q][$cell]) {
                $m['frozen'][$q][(string)$cell] = self::FREEZE_DRAWS;
            } else { $res[$p]['ok'] = false; $res[$p]['note'] = 'ungültig'; }
        }
        unset($m);
        // 4) Comeback
        for ($p = 0; $p < 2; $p++) {
            if (!$buy[$p] || $buy[$p]['item'] !== 'comeback') continue;
            $mine = count(self::completeLines($s, $p));
            $theirs = count(self::completeLines($s, 1 - $p));
            if ($mine >= $theirs) { $res[$p]['ok'] = false; $res[$p]['note'] = 'refund'; continue; }
            $best = 99; $cands = [];
            foreach (self::lines() as $li => $cells) {
                $miss = self::missingIn($s, $p, $li);
                if (!$miss) continue;
                if (count($miss) < $best) { $best = count($miss); $cands = [$li]; }
                elseif (count($miss) === $best) $cands[] = $li;
            }
            if (!$cands) { $res[$p]['ok'] = false; $res[$p]['note'] = 'refund'; continue; }
            $li = $cands[random_int(0, count($cands) - 1)];
            $miss = self::missingIn($s, $p, $li);
            $cell = $miss[random_int(0, count($miss) - 1)];
            $s['m']['marked'][$p][$cell] = true;
            $s['m']['coins'][$p] -= self::ITEMS['comeback']['price'];
            $res[$p]['target'] = $cell;
        }
        $s['m']['buy'] = [null, null];
        $s['m']['offers'] = [[], []];
        $s['m']['reveal'] = $res;
        self::ev($s, 'reveal', ['res' => $res], $t);
        self::trackLines($s, $t);
        self::checkBounties($s, $t);
        if (self::checkWin($s, $t)) return;
        $s['phase'] = 'reveal';
        $s['phaseStart'] = $t;
        $s['phaseEnds'] = $t + self::scale(self::REVEAL_TIME);
    }

    private static function stepBountyStart(array &$s, float $t): void
    {
        self::expireBounties($s, $t);
        $s['m']['bountyDecided'] = [false, false];
        for ($p = 0; $p < 2; $p++) {
            $b = $s['m']['bounty'][$p];
            // Wer noch ein aktives Kopfgeld hat oder keine offene Linie besitzt, muss nicht wählen
            if (($b && $b['state'] === 'active') || count(self::completeLines($s, $p)) >= 12) $s['m']['bountyDecided'][$p] = true;
        }
        $s['phase'] = 'bounty';
        $s['phaseStart'] = $t;
        $s['phaseEnds'] = $t + self::scale(self::BOUNTY_TIME);
        self::ev($s, 'bounty_open', [], $t);
        if ($s['m']['bountyDecided'][0] && $s['m']['bountyDecided'][1]) self::stepBountyEnd($s, $t);
    }

    private static function stepBountyEnd(array &$s, float $t): void
    {
        $s['phase'] = 'draw';
        $s['phaseStart'] = $t;
        $s['phaseEnds'] = $t + self::scale(self::AFTER_BOUNTY);
        self::ev($s, 'bounty_close', [], $t);
    }

    // ---------- Spieleraktionen ----------
    public static function actBuy(array &$s, int $p, string $item, $target): array
    {
        if ($s['phase'] !== 'shop') return ['err' => 'Der Shop ist geschlossen.'];
        $m = &$s['m'];
        if ($m['buy'][$p]) {
            // Idempotent: gleicher Kauf erneut gesendet → ok
            if ($m['buy'][$p]['item'] === $item) return ['ok' => true];
            return ['err' => 'Du hast in dieser Shopphase schon gekauft.'];
        }
        if (!isset(self::ITEMS[$item]) || !in_array($item, $m['offers'][$p], true)) return ['err' => 'Dieses Upgrade wird dir gerade nicht angeboten.'];
        $price = self::ITEMS[$item]['price'];
        if ($m['coins'][$p] < $price) return ['err' => 'Zu wenig Coins.'];
        $q = 1 - $p;
        $tg = null;
        switch (self::ITEMS[$item]['target']) {
            case 'own':
                $tg = is_numeric($target) ? (int)$target : -1;
                if ($tg < 0 || $tg > 24 || $m['marked'][$p][$tg]) return ['err' => 'Wähle ein unmarkiertes Feld auf deiner Karte.'];
                if ($item === 'joker' && $m['joker'][$p]) return ['err' => 'Joker nur einmal pro Match.'];
                break;
            case 'own2':
                if (!is_array($target) || count($target) !== 2) return ['err' => 'Wähle zwei benachbarte Felder.'];
                $a = (int)$target[0]; $b = (int)$target[1];
                if ($a < 0 || $a > 24 || $b < 0 || $b > 24 || $a === $b) return ['err' => 'Ungültige Felder.'];
                if ($a === 12 || $b === 12) return ['err' => 'Das freie Mittelfeld bleibt fix.'];
                $adj = (abs($a - $b) === 5) || (abs($a - $b) === 1 && intdiv($a, 5) === intdiv($b, 5));
                if (!$adj) return ['err' => 'Die Felder müssen nebeneinander liegen.'];
                if ($m['marked'][$p][$a] || $m['marked'][$p][$b]) return ['err' => 'Nur unmarkierte Zahlen tauschen.'];
                $tg = [min($a, $b), max($a, $b)];
                break;
            case 'opp':
                $tg = is_numeric($target) ? (int)$target : -1;
                if ($tg < 0 || $tg > 24 || $tg === 12) return ['err' => 'Wähle ein markiertes Gegnerfeld (nicht die Mitte).'];
                if (!$m['marked'][$q][$tg]) return ['err' => 'Freeze geht nur auf markierte Felder.'];
                break;
        }
        $m['buy'][$p] = ['item' => $item, 'target' => $tg];
        return ['ok' => true];
    }

    public static function actBounty(array &$s, int $p, int $line, float $now): array
    {
        if ($s['phase'] !== 'bounty') return ['err' => 'Gerade kann kein Kopfgeld gesetzt werden.'];
        if ($s['m']['bountyDecided'][$p]) return ['ok' => true];
        if ($line >= 0) {
            if ($line > 11) return ['err' => 'Ungültige Linie.'];
            if (in_array($line, self::completeLines($s, $p), true)) return ['err' => 'Diese Linie ist schon fertig.'];
            $s['m']['bounty'][$p] = ['line' => $line, 'from' => count($s['m']['drawn']), 'until' => count($s['m']['drawn']) + self::BOUNTY_DRAWS, 'state' => 'active'];
            self::ev($s, 'bounty_set', ['p' => $p, 'line' => $line], $now);
        }
        $s['m']['bountyDecided'][$p] = true;
        if ($s['m']['bountyDecided'][0] && $s['m']['bountyDecided'][1]) self::stepBountyEnd($s, $now);
        return ['ok' => true];
    }

    public static function actRematch(array &$s, int $p, float $now): array
    {
        if ($s['phase'] !== 'over') return ['err' => 'Das Match läuft noch.'];
        $s['rematch'][$p] = true;
        if ($s['rematch'][0] && $s['rematch'][1]) self::startMatch($s, $now);
        return ['ok' => true];
    }

    // ---------- Sicht eines Spielers ----------
    public static function view(array $s, int $p, int $since, float $now): array
    {
        $q = 1 - $p;
        $pl = [];
        foreach ([$p, $q] as $i) {
            $x = $s['players'][$i];
            $pl[] = $x ? ['name' => $x['name'], 'ready' => $x['ready'], 'online' => ($now - $x['seen']) < self::ONLINE_WINDOW] : null;
        }
        $out = [
            'ok' => true, 'now' => $now, 'code' => $s['code'], 'you' => $p, 'version' => $s['version'],
            'phase' => $s['phase'], 'phaseStart' => $s['phaseStart'], 'phaseEnds' => $s['phaseEnds'],
            'matchNo' => $s['matchNo'], 'players' => $pl, 'rematch' => [$s['rematch'][$p], $s['rematch'][$q]],
            'result' => null, 'timeScale' => BB_TIME_SCALE,
        ];
        if ($s['result']) {
            $r = $s['result'];
            $out['result'] = ['winner' => $r['winner'] === null ? null : ($r['winner'] === $p ? 'me' : 'opp'),
                'lines' => [$r['lines'][$p], $r['lines'][$q]], 'draws' => $r['draws']];
        }
        $m = $s['m'];
        if ($m) {
            $side = function (int $i) use ($s, $m, $p) {
                $b = $m['bounty'][$i];
                $pend = ($i === $p && $m['buy'][$i]) ? self::ITEMS[$m['buy'][$i]['item']]['price'] : 0;
                return [
                    'card' => $m['cards'][$i], 'marked' => $m['marked'][$i], 'frozen' => (object)$m['frozen'][$i],
                    'coins' => $m['coins'][$i] - $pend, 'shields' => $m['shields'][$i], 'piggy' => $m['piggy'][$i],
                    'jokerUsed' => $m['joker'][$i], 'lines' => self::completeLines($s, $i),
                    'bounty' => $b, 'bountyDecided' => $m['bountyDecided'][$i],
                ];
            };
            $out['me'] = $side($p);
            $out['opp'] = $side($q);
            $out['drawn'] = $m['drawn'];
            $out['shop'] = $s['phase'] === 'shop' ? ['offers' => $m['offers'][$p], 'bought' => $m['buy'][$p]] : null;
            $out['items'] = self::ITEMS;
        }
        $evs = [];
        foreach ($s['events'] as $e) {
            if ($e['id'] <= $since) continue;
            // Perspektive: p → 'me'/'opp'
            if (isset($e['p'])) $e['who'] = $e['p'] === $p ? 'me' : 'opp';
            if ($e['type'] === 'draw') foreach ($e['hits'] as &$h) { $h['who'] = $h['p'] === $p ? 'me' : 'opp'; } unset($h);
            if ($e['type'] === 'reveal') $e['res'] = ['me' => $e['res'][$p], 'opp' => $e['res'][$q]];
            if ($e['type'] === 'over') $e['winner'] = $e['winner'] === null ? null : ($e['winner'] === $p ? 'me' : 'opp');
            $evs[] = $e;
        }
        $out['events'] = $evs;
        $out['evSeq'] = $s['evSeq'];
        return $out;
    }
}
