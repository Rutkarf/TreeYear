<?php

namespace App\Libraries;

use App\Models\FaucetClaimModel;
use App\Models\SlotBlockModel;
use App\Models\UserModel;
use CodeIgniter\Database\Exceptions\DatabaseException;

class ClaimService
{
    /**
     * Idempotent +1 M4T3R claim with transaction, daily cap, and streak refresh.
     *
     * @return array{ok:bool,status?:int,error?:string,code?:string,payload?:array<string,mixed>}
     */
    public function claim(int $userId, string $slotId, ?string $proof = null, ?string $wallet = null): array
    {
        $db = db_connect();
        $db->transBegin();

        try {
            $slots = new SlotBlockModel();
            $slot = $slots->find($slotId);
            if (! $slot || (int) $slot['user_id'] !== $userId) {
                $db->transRollback();

                return ['ok' => false, 'status' => 404, 'error' => 'Slot not found or not allowed', 'code' => 'NOT_FOUND'];
            }
            if ($slot['status'] !== 'done') {
                $db->transRollback();

                return ['ok' => false, 'status' => 422, 'error' => 'Claim is only allowed when status=done', 'code' => 'NOT_DONE'];
            }

            $claims = new FaucetClaimModel();
            $existing = $claims->where('slot_id', $slotId)->first();
            $users = new UserModel();
            $user = $users->resetDailyIfNeeded($users->find($userId));

            if ($existing) {
                $db->transCommit();

                return [
                    'ok' => true,
                    'payload' => [
                        'amount' => 1,
                        'token' => 'M4T3R',
                        'txid_or_mock' => $existing['txid_or_mock'],
                        'idempotent' => true,
                        'balance' => (int) $user['m4t3r_balance'],
                        'earned_today' => (int) $user['m4t3r_earned_today'],
                        'claim' => $existing,
                    ],
                ];
            }

            if ((int) $user['m4t3r_earned_today'] >= SlotDayMaterializer::SLOTS_PER_DAY) {
                $db->transRollback();

                return ['ok' => false, 'status' => 422, 'error' => 'Daily cap of 288 M4T3R reached', 'code' => 'DAILY_CAP'];
            }

            $txid = 'mock_' . bin2hex(random_bytes(8));
            $now = date('Y-m-d H:i:s');
            $claimId = $claims->insert([
                'slot_id' => $slotId,
                'user_id' => $userId,
                'amount' => 1,
                'token' => 'M4T3R',
                'txid_or_mock' => $txid,
                'proof_url' => $proof,
                'wallet_or_user' => $wallet,
                'skuad_tax_bp' => 500,
                'claimed_at' => $now,
            ]);

            $users->update($userId, [
                'm4t3r_balance' => (int) $user['m4t3r_balance'] + 1,
                'm4t3r_earned_today' => (int) $user['m4t3r_earned_today'] + 1,
                'earned_day' => date('Y-m-d'),
            ]);
            $slots->update($slotId, ['m4t3r_claimed' => 1, 'updated_at' => $now]);

            $member = $db->table('skuad_members')->where('user_id', $userId)->get()->getRowArray();
            if ($member) {
                $db->table('skuad_treasury_ledger')->insert([
                    'skuad_id' => (int) $member['skuad_id'],
                    'claim_id' => $claimId,
                    'user_id' => $userId,
                    'delta_m4t3r' => 0,
                    'reason' => 'TAX_5PCT',
                    'created_at' => $now,
                ]);
            }

            $fresh = $users->find($userId);
            $dayDone = (int) $db->table('slot_blocks')
                ->where('user_id', $userId)
                ->where('status', 'done')
                ->where('slot_date >=', date('Y-m-d', strtotime('-1 day')))
                ->countAllResults();
            $streak = $this->computeStreak($userId);

            $this->upsertCache($userId, 'all_time', (int) $fresh['m4t3r_balance'], $now);
            $this->upsertCache($userId, 'day_24h', max($dayDone, (int) $fresh['m4t3r_earned_today']), $now);
            $this->upsertCache($userId, 'streak', $streak, $now);

            if ($db->transStatus() === false) {
                $db->transRollback();

                return ['ok' => false, 'status' => 500, 'error' => 'Claim transaction failed', 'code' => 'TX_FAIL'];
            }
            $db->transCommit();

            return [
                'ok' => true,
                'payload' => [
                    'amount' => 1,
                    'token' => 'M4T3R',
                    'txid_or_mock' => $txid,
                    'idempotent' => false,
                    'balance' => (int) $fresh['m4t3r_balance'],
                    'earned_today' => (int) $fresh['m4t3r_earned_today'],
                    'streak' => $streak,
                    'claim' => $claims->find($claimId),
                ],
            ];
        } catch (DatabaseException $e) {
            $db->transRollback();
            // Unique race on faucet_claims.slot_id → treat as idempotent replay
            $claims = new FaucetClaimModel();
            $existing = $claims->where('slot_id', $slotId)->first();
            if ($existing) {
                $users = new UserModel();
                $user = $users->find($userId);

                return [
                    'ok' => true,
                    'payload' => [
                        'amount' => 1,
                        'token' => 'M4T3R',
                        'txid_or_mock' => $existing['txid_or_mock'],
                        'idempotent' => true,
                        'balance' => (int) ($user['m4t3r_balance'] ?? 0),
                        'earned_today' => (int) ($user['m4t3r_earned_today'] ?? 0),
                        'claim' => $existing,
                    ],
                ];
            }

            return ['ok' => false, 'status' => 500, 'error' => 'Claim failed', 'code' => 'SERVER'];
        }
    }

    private function upsertCache(int $userId, string $scope, int $score, string $now): void
    {
        $db = db_connect();
        $row = $db->table('leaderboard_cache')->where(['scope' => $scope, 'user_id' => $userId])->get()->getRowArray();
        if ($row) {
            $db->table('leaderboard_cache')->where('id', $row['id'])->update(['score' => $score, 'updated_at' => $now]);
        } else {
            $db->table('leaderboard_cache')->insert([
                'scope' => $scope,
                'user_id' => $userId,
                'score' => $score,
                'updated_at' => $now,
            ]);
        }
    }

    /** Consecutive Paris calendar days with ≥1 done slot, including today if any. */
    public function computeStreak(int $userId): int
    {
        $db = db_connect();
        $rows = $db->table('slot_blocks')
            ->select('slot_date')
            ->where('user_id', $userId)
            ->where('status', 'done')
            ->groupBy('slot_date')
            ->orderBy('slot_date', 'DESC')
            ->get()
            ->getResultArray();

        if ($rows === []) {
            return 0;
        }

        $dates = array_map(static fn ($r) => $r['slot_date'], $rows);
        $cursor = date('Y-m-d');
        // Allow streak to start from yesterday if today has no done yet
        if (! in_array($cursor, $dates, true)) {
            $cursor = date('Y-m-d', strtotime('-1 day'));
            if (! in_array($cursor, $dates, true)) {
                return 0;
            }
        }

        $streak = 0;
        $set = array_flip($dates);
        while (isset($set[$cursor])) {
            $streak++;
            $cursor = date('Y-m-d', strtotime($cursor . ' -1 day'));
        }

        return $streak;
    }
}
