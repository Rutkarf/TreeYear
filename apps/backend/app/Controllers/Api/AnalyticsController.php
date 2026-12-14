<?php

namespace App\Controllers\Api;

/**
 * Collecte d'entonnoir anonymisée (A5) : événements validés par liste
 * blanche, aucune IP, aucun contenu utilisateur libre — uniquement
 * {name, ts, data scalaire tronqué} appendus dans writable/funnel.jsonl.
 */
class AnalyticsController extends BaseApiController
{
    private const ALLOWED_EVENTS = [
        'preface_continue',
        'lab_skipped_to_tasks',
        'settings_open',
        'task_created',
        'task_completed',
        'client_error',
        'jarvis_command',
        'jarvis_voice_error',
    ];

    public function collect()
    {
        $body = $this->jsonBody();
        $name = (string) ($body['name'] ?? '');
        if (! in_array($name, self::ALLOWED_EVENTS, true)) {
            return $this->fail('Unknown event.', 422, 'UNKNOWN_EVENT');
        }

        $data = [];
        if (isset($body['data']) && is_array($body['data'])) {
            foreach ($body['data'] as $key => $value) {
                if (is_string($key) && (is_string($value) || is_int($value) || is_bool($value))) {
                    $data[$key] = is_string($value) ? substr($value, 0, 80) : $value;
                }
            }
        }

        $entry = ['name' => $name, 'ts' => date(DATE_ATOM), 'data' => $data];
        $file = WRITEPATH . 'funnel.jsonl';
        @file_put_contents($file, json_encode($entry) . "\n", FILE_APPEND | LOCK_EX);

        // Rétention : au-delà de 256 Ko, on ne garde que les 1000 dernières lignes.
        if (is_file($file) && filesize($file) > 262144) {
            $lines = @file($file, FILE_IGNORE_NEW_LINES);
            if (is_array($lines) && count($lines) > 1000) {
                @file_put_contents($file, implode("\n", array_slice($lines, -1000)) . "\n", LOCK_EX);
            }
        }

        return $this->ok(['accepted' => true]);
    }
}
