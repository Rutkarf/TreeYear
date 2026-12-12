<?php

namespace App\Libraries;

use App\Models\UserModel;

/**
 * Challenge escrow: debit challenger on create, settle on resolve.
 */
class WagerService
{
    /**
     * @return array{ok:bool,status?:int,error?:string,code?:string,payload?:array<string,mixed>}
     */
    public function create(int $challengerId, string $opponentPseudo, int $wager, string $metric, int $durationH): array
    {
        if ($wager < 1 || $wager > 100) {
            return ['ok' => false, 'status' => 422, 'error' => 'Wager obligatoire entre 1 et 100.', 'code' => 'VALIDATION'];
        }

        $users = new UserModel();
        $db = db_connect();
        $db->transBegin();

        $me = $users->resetDailyIfNeeded($users->find($challengerId));
        if ((int) $me['m4t3r_balance'] < $wager) {
            $db->transRollback();

            return ['ok' => false, 'status' => 422, 'error' => 'Balance insuffisante.', 'code' => 'INSUFFICIENT_BALANCE'];
        }
        if ((int) $me['m4t3r_earned_today'] < $wager) {
            $db->transRollback();

            return ['ok' => false, 'status' => 422, 'error' => 'Wager > M4T3R earned today (cap journalier).', 'code' => 'WAGER_CAP'];
        }

        $opponent = $users->where('pseudo', $opponentPseudo)->first();
        if (! $opponent) {
            $db->transRollback();

            return ['ok' => false, 'status' => 404, 'error' => 'Adversaire introuvable.', 'code' => 'NOT_FOUND'];
        }
        if ((int) $opponent['id'] === $challengerId) {
            $db->transRollback();

            return ['ok' => false, 'status' => 422, 'error' => 'Impossible de se défier soi-même.', 'code' => 'VALIDATION'];
        }

        $now = date('Y-m-d H:i:s');
        $users->update($challengerId, [
            'm4t3r_balance' => (int) $me['m4t3r_balance'] - $wager,
        ]);

        $db->table('challenges')->insert([
            'challenger_id' => $challengerId,
            'opponent_id' => (int) $opponent['id'],
            'wager_m4t3r' => $wager,
            'metric' => $metric,
            'duration_h' => $durationH,
            'status' => 'OPEN',
            'created_at' => $now,
            'ends_at' => date('Y-m-d H:i:s', time() + $durationH * 3600),
        ]);
        $id = (int) $db->insertID();

        if ($db->transStatus() === false) {
            $db->transRollback();

            return ['ok' => false, 'status' => 500, 'error' => 'Escrow impossible', 'code' => 'TX_FAIL'];
        }
        $db->transCommit();

        $challenge = $db->table('challenges')->where('id', $id)->get()->getRowArray();
        $fresh = $users->find($challengerId);

        return [
            'ok' => true,
            'payload' => [
                'challenge' => $challenge,
                'balance' => (int) $fresh['m4t3r_balance'],
            ],
        ];
    }

    /**
     * @return array{ok:bool,status?:int,error?:string,code?:string,payload?:array<string,mixed>}
     */
    public function accept(int $userId, int $challengeId): array
    {
        $db = db_connect();
        $row = $db->table('challenges')->where('id', $challengeId)->get()->getRowArray();
        if (! $row) {
            return ['ok' => false, 'status' => 404, 'error' => 'Challenge introuvable', 'code' => 'NOT_FOUND'];
        }
        if ((int) $row['opponent_id'] !== $userId) {
            return ['ok' => false, 'status' => 403, 'error' => 'Seul l’adversaire peut accepter', 'code' => 'FORBIDDEN'];
        }
        if ($row['status'] !== 'OPEN') {
            return ['ok' => false, 'status' => 422, 'error' => 'Challenge non OPEN', 'code' => 'INVALID_STATUS'];
        }

        $users = new UserModel();
        $me = $users->find($userId);
        $wager = (int) $row['wager_m4t3r'];
        if ((int) $me['m4t3r_balance'] < $wager) {
            return ['ok' => false, 'status' => 422, 'error' => 'Balance insuffisante pour matcher.', 'code' => 'INSUFFICIENT_BALANCE'];
        }

        $db->transBegin();
        $users->update($userId, ['m4t3r_balance' => (int) $me['m4t3r_balance'] - $wager]);
        $db->table('challenges')->where('id', $challengeId)->update(['status' => 'ACTIVE']);
        $db->transCommit();

        return [
            'ok' => true,
            'payload' => [
                'challenge' => $db->table('challenges')->where('id', $challengeId)->get()->getRowArray(),
                'balance' => (int) $users->find($userId)['m4t3r_balance'],
            ],
        ];
    }

    /**
     * Resolve by metric slots_done in the challenge window; winner takes 2× wager pot.
     *
     * @return array{ok:bool,status?:int,error?:string,code?:string,payload?:array<string,mixed>}
     */
    public function resolve(int $userId, int $challengeId): array
    {
        $db = db_connect();
        $row = $db->table('challenges')->where('id', $challengeId)->get()->getRowArray();
        if (! $row) {
            return ['ok' => false, 'status' => 404, 'error' => 'Challenge introuvable', 'code' => 'NOT_FOUND'];
        }
        if (! in_array($userId, [(int) $row['challenger_id'], (int) $row['opponent_id']], true)) {
            return ['ok' => false, 'status' => 403, 'error' => 'Non participant', 'code' => 'FORBIDDEN'];
        }
        if (! in_array($row['status'], ['OPEN', 'ACTIVE'], true)) {
            return ['ok' => false, 'status' => 422, 'error' => 'Déjà résolu', 'code' => 'INVALID_STATUS'];
        }

        $start = $row['created_at'];
        $end = $row['ends_at'] ?? date('Y-m-d H:i:s');
        $score = static function (int $uid) use ($db, $start, $end): int {
            return (int) $db->table('slot_blocks')
                ->where('user_id', $uid)
                ->where('status', 'done')
                ->where('updated_at >=', $start)
                ->where('updated_at <=', $end)
                ->countAllResults();
        };

        $a = (int) $row['challenger_id'];
        $b = (int) $row['opponent_id'];
        $sa = $score($a);
        $sb = $score($b);
        $wager = (int) $row['wager_m4t3r'];
        $pot = $row['status'] === 'ACTIVE' ? $wager * 2 : $wager; // OPEN: only challenger escrowed

        $winner = null;
        if ($sa > $sb) {
            $winner = $a;
        } elseif ($sb > $sa) {
            $winner = $b;
        }

        $users = new UserModel();
        $db->transBegin();
        if ($winner !== null) {
            $w = $users->find($winner);
            $users->update($winner, ['m4t3r_balance' => (int) $w['m4t3r_balance'] + $pot]);
            $status = 'RESOLVED';
        } else {
            // draw — refund escrow
            if ($row['status'] === 'ACTIVE') {
                $ca = $users->find($a);
                $cb = $users->find($b);
                $users->update($a, ['m4t3r_balance' => (int) $ca['m4t3r_balance'] + $wager]);
                $users->update($b, ['m4t3r_balance' => (int) $cb['m4t3r_balance'] + $wager]);
            } else {
                $ca = $users->find($a);
                $users->update($a, ['m4t3r_balance' => (int) $ca['m4t3r_balance'] + $wager]);
            }
            $status = 'DRAW';
        }
        $db->table('challenges')->where('id', $challengeId)->update([
            'status' => $status,
            'winner_id' => $winner,
        ]);
        $db->transCommit();

        return [
            'ok' => true,
            'payload' => [
                'challenge' => $db->table('challenges')->where('id', $challengeId)->get()->getRowArray(),
                'scores' => ['challenger' => $sa, 'opponent' => $sb],
                'winner_id' => $winner,
            ],
        ];
    }
}
