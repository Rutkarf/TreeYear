<?php

namespace App\Controllers\Api;

use App\Models\FaucetClaimModel;
use App\Models\SlotBlockModel;
use App\Models\UserModel;

class FaucetController extends BaseApiController
{
    public function claim()
    {
        $uid = $this->currentUserId();
        $body = $this->jsonBody();
        $slotId = (string) ($body['slot_id'] ?? '');
        $proof = $body['proof_url'] ?? null;
        $wallet = $body['wallet_or_user'] ?? null;

        if ($slotId === '') {
            return $this->fail('slot_id requis', 422, 'VALIDATION');
        }

        $slots = new SlotBlockModel();
        $slot = $slots->find($slotId);
        if (! $slot || (int) $slot['user_id'] !== $uid) {
            return $this->fail('Slot introuvable ou non autorisé', 404, 'NOT_FOUND');
        }
        if ($slot['status'] !== 'done') {
            return $this->fail('Claim uniquement si status=done', 422, 'NOT_DONE');
        }

        $claims = new FaucetClaimModel();
        $existing = $claims->where('slot_id', $slotId)->first();
        if ($existing) {
            // idempotent
            $users = new UserModel();
            $user = $users->find($uid);
            return $this->ok([
                'amount' => 1,
                'token' => 'M4T3R',
                'txid_or_mock' => $existing['txid_or_mock'],
                'idempotent' => true,
                'balance' => (int) $user['m4t3r_balance'],
                'claim' => $existing,
            ]);
        }

        $users = new UserModel();
        $user = $users->resetDailyIfNeeded($users->find($uid));
        if ((int) $user['m4t3r_earned_today'] >= 240) {
            return $this->fail('Cap journalier 240 M4T3R atteint', 422, 'DAILY_CAP');
        }

        $txid = 'mock_' . bin2hex(random_bytes(8));
        $now = date('Y-m-d H:i:s');
        $claimId = $claims->insert([
            'slot_id' => $slotId,
            'user_id' => $uid,
            'amount' => 1,
            'token' => 'M4T3R',
            'txid_or_mock' => $txid,
            'proof_url' => $proof,
            'wallet_or_user' => $wallet,
            'skuad_tax_bp' => 500,
            'claimed_at' => $now,
        ]);

        $users->update($uid, [
            'm4t3r_balance' => (int) $user['m4t3r_balance'] + 1,
            'm4t3r_earned_today' => (int) $user['m4t3r_earned_today'] + 1,
            'earned_day' => date('Y-m-d'),
        ]);
        $slots->update($slotId, ['m4t3r_claimed' => 1, 'updated_at' => $now]);

        // Skuad 5% tax stub (fractional ledger as 0 when amount=1 — record intent)
        $db = db_connect();
        $member = $db->table('skuad_members')->where('user_id', $uid)->get()->getRowArray();
        if ($member) {
            $db->table('skuad_treasury_ledger')->insert([
                'skuad_id' => (int) $member['skuad_id'],
                'claim_id' => $claimId,
                'user_id' => $uid,
                'delta_m4t3r' => 0, // 5% of 1 rounded — tracked as TAX_5PCT event
                'reason' => 'TAX_5PCT',
                'created_at' => $now,
            ]);
        }

        // refresh leaderboard caches
        $fresh = $users->find($uid);
        foreach (['all_time' => (int) $fresh['m4t3r_balance'], 'day_24h' => (int) $fresh['m4t3r_earned_today']] as $scope => $score) {
            $row = $db->table('leaderboard_cache')->where(['scope' => $scope, 'user_id' => $uid])->get()->getRowArray();
            if ($row) {
                $db->table('leaderboard_cache')->where('id', $row['id'])->update(['score' => $score, 'updated_at' => $now]);
            } else {
                $db->table('leaderboard_cache')->insert(['scope' => $scope, 'user_id' => $uid, 'score' => $score, 'updated_at' => $now]);
            }
        }

        return $this->ok([
            'amount' => 1,
            'token' => 'M4T3R',
            'txid_or_mock' => $txid,
            'idempotent' => false,
            'balance' => (int) $fresh['m4t3r_balance'],
            'earned_today' => (int) $fresh['m4t3r_earned_today'],
            'claim' => $claims->find($claimId),
        ]);
    }
}
