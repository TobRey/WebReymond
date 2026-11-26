<?php
if (!defined('BB')) { http_response_code(404); exit; }

/**
 * Privater Dateispeicher für Räume.
 * Reihenfolge: config BB_DATA_DIR → Home-Verzeichnis ausserhalb des Webroots → ./data (nur nach HTTP-Prüfung).
 */
final class Storage
{
    public string $dir = '';
    public string $mode = '';
    public array $log = [];

    const DENY_HTACCESS = "# BINGO BEEF – privater Speicher\n<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Order allow,deny\n  Deny from all\n</IfModule>\nOptions -Indexes\n";

    public static function installId(): string
    {
        return substr(hash('sha256', __DIR__ . '|bingo-beef'), 0, 12);
    }

    private static function docRoot(): string
    {
        $dr = $_SERVER['DOCUMENT_ROOT'] ?? '';
        $r = $dr !== '' ? @realpath($dr) : false;
        return $r ?: '';
    }

    private static function isInside(string $path, string $root): bool
    {
        if ($root === '') return false;
        $p = rtrim(str_replace('\\', '/', $path), '/') . '/';
        $r = rtrim(str_replace('\\', '/', $root), '/') . '/';
        return strncmp($p, $r, strlen($r)) === 0;
    }

    /** Oberstes Verzeichnis oberhalb von public_html/www/htdocs … – dort liegt auf cPanel das private Home. */
    private static function privateBase(): ?string
    {
        $dr = self::docRoot();
        if ($dr === '') return null;
        $parts = explode('/', str_replace('\\', '/', $dr));
        foreach ($parts as $i => $seg) {
            if ($i > 0 && preg_match('/^(public_html|www|htdocs|httpdocs|html|web|webroot|wwwroot)$/i', $seg)) {
                $base = implode('/', array_slice($parts, 0, $i));
                return $base !== '' ? $base : null;
            }
        }
        $parent = dirname($dr);
        return ($parent && $parent !== $dr && $parent !== '/') ? $parent : null;
    }

    private function tryDir(string $dir): bool
    {
        if (!is_dir($dir)) {
            if (!@mkdir($dir, 0700, true) && !is_dir($dir)) {
                $this->log[] = "Ordner kann nicht angelegt werden: $dir";
                return false;
            }
        }
        if (!is_dir($dir . '/rooms') && !@mkdir($dir . '/rooms', 0700) && !is_dir($dir . '/rooms')) {
            $this->log[] = "Unterordner rooms/ kann nicht angelegt werden: $dir";
            return false;
        }
        $probe = $dir . '/.w' . bin2hex(random_bytes(4));
        if (@file_put_contents($probe, 'x') !== 1) {
            $this->log[] = "Ordner ist nicht beschreibbar: $dir";
            return false;
        }
        @unlink($probe);
        if (!is_file($dir . '/.htaccess')) @file_put_contents($dir . '/.htaccess', self::DENY_HTACCESS);
        if (!is_file($dir . '/index.html')) @file_put_contents($dir . '/index.html', '');
        return true;
    }

    /** Liefert true, wenn ein privater Speicher bereit ist. Führt bei Bedarf die HTTP-Prüfung aus. */
    public function init(bool $allowHttpCheck): bool
    {
        $dr = self::docRoot();
        // 1) explizit konfiguriert
        if (BB_DATA_DIR !== '') {
            $d = rtrim(BB_DATA_DIR, '/\\');
            if (!$this->tryDir($d)) return false;
            $real = realpath($d) ?: $d;
            if (self::isInside($real, $dr) || self::isInside($real, __DIR__ . '/..')) {
                // innerhalb des Webroots → nur mit bestandener HTTP-Prüfung
                return $this->verifyWebDir($real, $allowHttpCheck, 'config-web');
            }
            $this->dir = $real; $this->mode = 'config';
            return true;
        }
        // 2) ausserhalb des Webroots
        $base = self::privateBase();
        if ($base !== null) {
            $d = $base . '/bingo-beef-data/' . self::installId();
            if (!self::isInside($d, $dr) && !self::isInside($d, realpath(__DIR__ . '/..') ?: '')) {
                $ok = false;
                set_error_handler(fn() => true);
                try { $ok = $this->tryDir($d); } finally { restore_error_handler(); }
                if ($ok) { $this->dir = realpath($d) ?: $d; $this->mode = 'private'; return true; }
            }
        } else {
            $this->log[] = 'DOCUMENT_ROOT unbekannt – kein Pfad ausserhalb des Webroots ableitbar.';
        }
        // 3) Notlösung: ./data mit .htaccess, per HTTP geprüft
        $d = realpath(__DIR__ . '/..') . '/data';
        if (!$this->tryDir($d)) return false;
        return $this->verifyWebDir(realpath($d) ?: $d, $allowHttpCheck, 'web-protected');
    }

    private function verifyWebDir(string $dir, bool $allowHttpCheck, string $mode): bool
    {
        @file_put_contents($dir . '/.htaccess', self::DENY_HTACCESS);
        $marker = $dir . '/verified.json';
        if (is_file($marker)) {
            $m = json_decode((string)@file_get_contents($marker), true);
            if (is_array($m) && ($m['ok'] ?? false) && time() - ($m['t'] ?? 0) < 86400) {
                $this->dir = $dir; $this->mode = $mode; return true;
            }
        }
        if (!$allowHttpCheck) {
            $this->log[] = 'Der Speicherordner im Webverzeichnis wurde noch nicht per HTTP geprüft. Bitte die App-Startseite (index.php) einmal aufrufen.';
            return false;
        }
        $res = $this->httpProbe($dir);
        if ($res === true) {
            @file_put_contents($marker, json_encode(['ok' => true, 't' => time()]));
            $this->dir = $dir; $this->mode = $mode; return true;
        }
        @unlink($marker);
        $this->log[] = $res;
        return false;
    }

    /** Legt eine Testdatei ab und ruft sie über HTTP auf. true = gesperrt, sonst Fehlermeldung. */
    private function httpProbe(string $dir)
    {
        $appRoot = realpath(__DIR__ . '/..');
        $rel = substr(str_replace('\\', '/', $dir), strlen(str_replace('\\', '/', $appRoot)));
        if ($rel === false || !self::isInside($dir, $appRoot)) {
            return "Der Speicherordner $dir liegt im Webverzeichnis, aber nicht im App-Ordner – Prüfung per HTTP nicht möglich. Bitte BB_DATA_DIR auf einen Ordner ausserhalb von public_html setzen.";
        }
        $secret = bin2hex(random_bytes(16));
        $name = 'probe-' . bin2hex(random_bytes(6)) . '.json';
        @file_put_contents($dir . '/rooms/' . $name, $secret);
        $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https') || (($_SERVER['SERVER_PORT'] ?? '') == 443);
        $host = $_SERVER['HTTP_HOST'] ?? ($_SERVER['SERVER_NAME'] ?? 'localhost');
        $script = $_SERVER['SCRIPT_NAME'] ?? '/index.php';
        $base = rtrim(str_replace('\\', '/', dirname($script)), '/');
        $url = ($https ? 'https' : 'http') . '://' . $host . $base . $rel . '/rooms/' . $name;
        $body = null; $code = 0; $err = '';
        if (function_exists('curl_init')) {
            $ch = curl_init($url);
            curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 6, CURLOPT_CONNECTTIMEOUT => 4,
                CURLOPT_FOLLOWLOCATION => false, CURLOPT_SSL_VERIFYPEER => false, CURLOPT_SSL_VERIFYHOST => 0]);
            $body = curl_exec($ch);
            $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            if ($body === false) { $err = curl_error($ch); $body = null; }
            curl_close($ch);
        } elseif (ini_get('allow_url_fopen')) {
            $ctx = stream_context_create(['http' => ['timeout' => 6, 'ignore_errors' => true, 'follow_location' => 0],
                'ssl' => ['verify_peer' => false, 'verify_peer_name' => false]]);
            $body = @file_get_contents($url, false, $ctx);
            if ($body === false) { $body = null; $err = 'keine Verbindung'; }
            if (isset($http_response_header[0]) && preg_match('/\s(\d{3})\s?/', $http_response_header[0], $mm)) $code = (int)$mm[1];
        } else {
            $err = 'weder cURL noch allow_url_fopen verfügbar';
        }
        @unlink($dir . '/rooms/' . $name);
        if ($body === null && $code === 0) {
            return "HTTP-Prüfung des Speicherordners nicht möglich ($err, URL $url). Ohne bestandene Prüfung werden keine Spieldaten gespeichert. Bitte BB_DATA_DIR auf einen Ordner ausserhalb von public_html setzen.";
        }
        if (is_string($body) && strpos($body, $secret) !== false) {
            return "Der Speicherordner ist öffentlich abrufbar (HTTP $code: $url). Die .htaccess-Sperre greift auf diesem Server nicht. Bitte BB_DATA_DIR auf einen Ordner ausserhalb von public_html setzen.";
        }
        if ($code >= 200 && $code < 300) {
            return "Unerwartete HTTP-Antwort $code bei der Prüfung ($url). Bitte BB_DATA_DIR auf einen privaten Ordner setzen.";
        }
        return true;
    }

    // ---------- Raumdateien ----------
    public function roomPath(string $code): string { return $this->dir . '/rooms/' . $code . '.json'; }
    public function lockPath(string $code): string { return $this->dir . '/rooms/' . $code . '.lock'; }

    /** Führt $fn unter exklusiver Sperre aus. $fn(?array $state): array|null – Rückgabe ['state'=>…, 'out'=>…]. */
    public function withRoom(string $code, callable $fn)
    {
        $lock = @fopen($this->lockPath($code), 'c');
        if (!$lock) throw new RuntimeException('Sperrdatei kann nicht geöffnet werden.');
        try {
            if (!flock($lock, LOCK_EX)) throw new RuntimeException('Sperre fehlgeschlagen.');
            $path = $this->roomPath($code);
            $state = null;
            if (is_file($path)) {
                $raw = file_get_contents($path);
                $state = $raw !== false ? json_decode($raw, true) : null;
            }
            $res = $fn($state);
            if (isset($res['state']) && ($res['save'] ?? true)) $this->writeAtomic($path, json_encode($res['state'], JSON_UNESCAPED_UNICODE));
            return $res['out'] ?? null;
        } finally {
            flock($lock, LOCK_UN);
            fclose($lock);
        }
    }

    public function writeAtomic(string $path, string $data): void
    {
        $tmp = $path . '.' . bin2hex(random_bytes(4)) . '.tmp';
        if (@file_put_contents($tmp, $data, LOCK_EX) === false) throw new RuntimeException('Speichern fehlgeschlagen (Speicherplatz/Rechte?).');
        @chmod($tmp, 0600);
        if (!@rename($tmp, $path)) { @unlink($tmp); throw new RuntimeException('Atomares Ersetzen fehlgeschlagen.'); }
    }

    public function exists(string $code): bool { return is_file($this->roomPath($code)); }

    public function countRooms(): int { return count(glob($this->dir . '/rooms/*.json') ?: []); }

    /** Entfernt abgelaufene Räume, verwaiste Sperr- und Temp-Dateien. */
    public function cleanup(int $ttl): void
    {
        $now = time();
        foreach (glob($this->dir . '/rooms/*') ?: [] as $f) {
            $age = $now - (int)@filemtime($f);
            if (substr($f, -4) === '.tmp' && $age > 120) { @unlink($f); continue; }
            if (substr($f, -5) === '.json' && $age > $ttl) {
                $code = basename($f, '.json');
                $lock = @fopen($this->lockPath($code), 'c');
                if ($lock && flock($lock, LOCK_EX | LOCK_NB)) {
                    clearstatcache(true, $f);
                    if ($now - (int)@filemtime($f) > $ttl) @unlink($f);
                    flock($lock, LOCK_UN);
                }
                if ($lock) fclose($lock);
                if (!is_file($f)) @unlink($this->lockPath($code));
                continue;
            }
            if (substr($f, -5) === '.lock' && $age > $ttl && !is_file(substr($f, 0, -5) . '.json')) @unlink($f);
        }
    }
}
