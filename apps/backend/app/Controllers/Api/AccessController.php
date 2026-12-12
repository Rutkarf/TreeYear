<?php

namespace App\Controllers\Api;

/**
 * Age-gate access control (frontend calls these before any sign-in).
 *
 * GET  /api/access/status       -> { banned: bool } for the caller IP
 * POST /api/access/age-decline  -> record the caller IP as banned (under-21 kick)
 *
 * Bans are kept in a flat JSON file under writable/ — no table needed for
 * this single-purpose list, and it works before any migration has run.
 */
class AccessController extends BaseApiController
{
    private string $banFile;

    public function __construct()
    {
        $this->banFile = WRITEPATH . 'access-bans.json';
    }

    public function status()
    {
        return $this->ok(['banned' => $this->isBanned($this->callerIp())]);
    }

    public function ageDecline()
    {
        $ip = $this->callerIp();
        $outgoing = $this->readBans();
        if ($ip !== '' && ! in_array($ip, $outgoing, true)) {
            $outgoing[] = $ip;
            $this->writeBans($outgoing);
        }

        return $this->ok(['banned' => true]);
    }

    private function callerIp(): string
    {
        return (string) $this->request->getIPAddress();
    }

    private function isBanned(string $ip): bool
    {
        return $ip !== '' && in_array($ip, $this->readBans(), true);
    }

    /** @return list<string> */
    private function readBans(): array
    {
        if (! is_file($this->banFile)) {
            return [];
        }
        $raw  = file_get_contents($this->banFile);
        $data = $raw !== false ? json_decode($raw, true) : null;

        return is_array($data) ? array_values(array_filter($data, 'is_string')) : [];
    }

    /** @param list<string> $ips */
    private function writeBans(array $ips): void
    {
        $handle = fopen($this->banFile, 'c+');
        if ($handle === false) {
            return;
        }
        flock($handle, LOCK_EX);
        rewind($handle);
        ftruncate($handle, 0);
        fwrite($handle, json_encode(array_values($ips), JSON_PRETTY_PRINT));
        fflush($handle);
        flock($handle, LOCK_UN);
        fclose($handle);
    }
}
