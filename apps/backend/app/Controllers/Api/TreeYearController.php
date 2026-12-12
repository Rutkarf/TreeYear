<?php

namespace App\Controllers\Api;

use App\Libraries\SlotDayMaterializer;
use App\Libraries\WagerService;
use App\Models\SlotBlockModel;
use App\Models\UserModel;

class TreeYearController extends BaseApiController
{
    public function config()
    {
        $uid = $this->currentUserId();
        $db = db_connect();
        $ty = $db->table('treeyears')->where('user_id', $uid)->where('active', 1)->get()->getRowArray();
        $prefs = $db->table('minotor_prefs')->where('user_id', $uid)->get()->getRowArray();
        return $this->ok(['treeyear' => $ty, 'minotor' => $prefs]);
    }

    public function bands()
    {
        $bands = db_connect()->table('bands')->orderBy('sort', 'ASC')->get()->getResultArray();
        return $this->ok(['bands' => $bands]);
    }

    public function themes()
    {
        $themes = db_connect()->table('themes')->get()->getResultArray();
        return $this->ok(['themes' => $themes]);
    }

    public function slots()
    {
        $uid = $this->currentUserId();
        $date = $this->request->getGet('date') ?: date('Y-m-d');
        $band = $this->request->getGet('band');
        $slots = (new SlotDayMaterializer())->ensureDay($uid, $date);
        if ($band) {
            $slots = array_values(array_filter($slots, static fn ($s) => ($s['band'] ?? '') === $band));
        }
        return $this->ok(['date' => $date, 'slots' => $slots, 'count' => count($slots)]);
    }

    public function slot($id = null)
    {
        $uid = $this->currentUserId();
        $model = new SlotBlockModel();
        $slot = $model->find($id);
        if (! $slot || (int) $slot['user_id'] !== $uid) {
            return $this->fail('Slot introuvable', 404, 'NOT_FOUND');
        }
        return $this->ok(['slot' => $slot]);
    }

    public function patchSlot($id = null)
    {
        $uid = $this->currentUserId();
        $model = new SlotBlockModel();
        $slot = $model->find($id);
        if (! $slot || (int) $slot['user_id'] !== $uid) {
            return $this->fail('Slot non autorisé', 403, 'FORBIDDEN');
        }
        $body = $this->jsonBody();
        $data = ['updated_at' => date('Y-m-d H:i:s')];
        foreach (['status', 'apply_state', 'theme_code', 'objective', 'task_id', 'priority'] as $k) {
            if (array_key_exists($k, $body)) {
                if ($k === 'status' && ! in_array($body[$k], SlotBlockModel::STATUSES, true)) {
                    return $this->fail('Statut slot invalide', 422, 'VALIDATION');
                }
                $data[$k] = $body[$k];
            }
        }
        $model->update($id, $data);
        return $this->ok(['slot' => $model->find($id)]);
    }

    public function apply($id = null)
    {
        return $this->transition($id, ['todo'], ['apply_state' => 'armed', 'status' => 'todo'], 'Apply armé');
    }

    public function start($id = null)
    {
        return $this->transition($id, ['todo'], [
            'status' => 'doing',
            'apply_state' => 'armed',
            'work_starts_at' => date('Y-m-d H:i:s'),
        ], 'Slot en cours');
    }

    public function complete($id = null)
    {
        return $this->transition($id, ['doing'], [
            'status' => 'done',
            'work_ends_at' => date('Y-m-d H:i:s'),
            'pause_ends_at' => date('Y-m-d H:i:s', time() + 60),
        ], 'Slot terminé — claim disponible', true);
    }

    public function skip($id = null)
    {
        return $this->transition($id, ['todo'], [
            'status' => 'skipped',
            'apply_state' => 'skipped',
        ], 'Slot skipped');
    }

    public function off($id = null)
    {
        return $this->transition($id, ['todo', 'skipped'], [
            'status' => 'OFF',
            'apply_state' => 'OFF',
        ], 'Slot OFF');
    }

    public function applyBody()
    {
        return $this->apply($this->jsonBody()['slot_id'] ?? null);
    }

    public function startBody()
    {
        return $this->start($this->jsonBody()['slot_id'] ?? null);
    }

    public function completeBody()
    {
        return $this->complete($this->jsonBody()['slot_id'] ?? null);
    }

    public function skipBody()
    {
        return $this->skip($this->jsonBody()['slot_id'] ?? null);
    }

    /**
     * @param list<string> $allowedFrom
     */
    private function transition(?string $id, array $allowedFrom, array $data, string $msg, bool $requireFiveMinutes = false)
    {
        $uid = $this->currentUserId();
        $model = new SlotBlockModel();
        $slot = $model->find($id);
        if (! $slot || (int) $slot['user_id'] !== $uid) {
            return $this->fail('Slot non autorisé', 403, 'FORBIDDEN');
        }

        $target = $data['status'] ?? null;
        if ($target !== null && $slot['status'] === $target) {
            return $this->ok(['message' => $msg . ' (idempotent)', 'slot' => $slot]);
        }

        if (! in_array($slot['status'], $allowedFrom, true)) {
            return $this->fail(
                sprintf('Transition refusée : status=%s (attendu: %s)', $slot['status'], implode('|', $allowedFrom)),
                422,
                'INVALID_TRANSITION'
            );
        }

        if ($requireFiveMinutes) {
            $started = $slot['work_starts_at'] ?? null;
            if (! $started) {
                return $this->fail('Complete nécessite un start préalable.', 422, 'NOT_STARTED');
            }
            $elapsed = time() - strtotime((string) $started);
            // Prod: 300s. Development: 5s so the rituel stays testable without waiting.
            $need = (ENVIRONMENT === 'development') ? 5 : 300;
            if ($elapsed < $need) {
                return $this->fail(
                    sprintf('Focus %ds requis (%ds restantes).', $need, $need - $elapsed),
                    422,
                    'FOCUS_TIMER'
                );
            }
        }

        $data['updated_at'] = date('Y-m-d H:i:s');
        $model->update($id, $data);
        return $this->ok(['message' => $msg, 'slot' => $model->find($id)]);
    }

    public function currentSlot()
    {
        $uid = $this->currentUserId();
        $today = date('Y-m-d');
        (new SlotDayMaterializer())->ensureDay($uid, $today);

        $model = new SlotBlockModel();
        $slot = $model->where('user_id', $uid)
            ->where('status', 'doing')
            ->orderBy('updated_at', 'DESC')
            ->first();
        if (! $slot) {
            $slot = $model->where('user_id', $uid)
                ->where('status', 'todo')
                ->where('slot_date', $today)
                ->orderBy('hour', 'ASC')
                ->orderBy('block_index', 'ASC')
                ->first();
        }
        return $this->ok(['slot' => $slot]);
    }

    public function challenge()
    {
        $uid = $this->currentUserId();
        $body = $this->jsonBody();
        $result = (new WagerService())->create(
            $uid,
            (string) ($body['opponent_pseudo'] ?? 'Rutkarf'),
            (int) ($body['wager_m4t3r'] ?? 0),
            (string) ($body['metric'] ?? 'slots_done'),
            (int) ($body['duration_h'] ?? 24),
        );
        if (! $result['ok']) {
            return $this->fail($result['error'] ?? 'Challenge impossible', $result['status'] ?? 500, $result['code'] ?? 'ERROR');
        }

        return $this->ok($result['payload'], 201);
    }

    public function acceptChallenge($id = null)
    {
        $result = (new WagerService())->accept($this->currentUserId(), (int) $id);
        if (! $result['ok']) {
            return $this->fail($result['error'] ?? 'Accept impossible', $result['status'] ?? 500, $result['code'] ?? 'ERROR');
        }

        return $this->ok($result['payload']);
    }

    public function resolveChallenge($id = null)
    {
        $result = (new WagerService())->resolve($this->currentUserId(), (int) $id);
        if (! $result['ok']) {
            return $this->fail($result['error'] ?? 'Resolve impossible', $result['status'] ?? 500, $result['code'] ?? 'ERROR');
        }

        return $this->ok($result['payload']);
    }

    public function challenges()
    {
        $uid = $this->currentUserId();
        $rows = db_connect()->table('challenges')
            ->groupStart()
            ->where('challenger_id', $uid)
            ->orWhere('opponent_id', $uid)
            ->groupEnd()
            ->orderBy('id', 'DESC')
            ->get()->getResultArray();
        return $this->ok(['challenges' => $rows]);
    }

    public function arene($pseudoA = null, $pseudoB = null)
    {
        $users = new UserModel();
        $a = $users->where('pseudo', $pseudoA)->first();
        $b = $users->where('pseudo', $pseudoB)->first();
        if (! $a || ! $b) {
            return $this->fail('Pseudos introuvables', 404, 'NOT_FOUND');
        }
        $db = db_connect();
        $stats = static function (int $id) use ($db) {
            return [
                'all_time' => (int) ($db->table('leaderboard_cache')->where(['scope' => 'all_time', 'user_id' => $id])->get()->getRowArray()['score'] ?? 0),
                'day_24h' => (int) ($db->table('leaderboard_cache')->where(['scope' => 'day_24h', 'user_id' => $id])->get()->getRowArray()['score'] ?? 0),
                'streak' => (int) ($db->table('leaderboard_cache')->where(['scope' => 'streak', 'user_id' => $id])->get()->getRowArray()['score'] ?? 0),
            ];
        };
        return $this->ok([
            'a' => ['pseudo' => $a['pseudo'], 'role' => $a['role'], 'stats' => $stats((int) $a['id'])],
            'b' => ['pseudo' => $b['pseudo'], 'role' => $b['role'], 'stats' => $stats((int) $b['id'])],
        ]);
    }

    /** Day compliance: 240 slots + Discord hello/bye done. */
    public function conformite()
    {
        $uid = $this->currentUserId();
        $date = $this->request->getGet('date') ?: date('Y-m-d');
        $slots = (new SlotDayMaterializer())->ensureDay($uid, $date);
        $count = count($slots);
        $hello = null;
        $bye = null;
        foreach ($slots as $s) {
            if ((int) $s['hour'] === 12 && (int) $s['block_index'] === 7) {
                $hello = $s;
            }
            if ((int) $s['hour'] === 18 && (int) $s['block_index'] === 0) {
                $bye = $s;
            }
        }
        $done = count(array_filter($slots, static fn ($s) => ($s['status'] ?? '') === 'done'));
        $ok = $count === 240
            && $hello
            && $bye
            && ($hello['status'] ?? '') === 'done'
            && ($bye['status'] ?? '') === 'done';

        return $this->ok([
            'date' => $date,
            'conform' => $ok,
            'slots_count' => $count,
            'done_count' => $done,
            'hello_done' => ($hello['status'] ?? '') === 'done',
            'bye_done' => ($bye['status'] ?? '') === 'done',
            'year_target' => 87600,
        ]);
    }
}
