<?php

namespace App\Controllers\Api;

use App\Libraries\ClaimService;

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
            return $this->fail('slot_id is required', 422, 'VALIDATION');
        }

        $result = (new ClaimService())->claim($uid, $slotId, is_string($proof) ? $proof : null, is_string($wallet) ? $wallet : null);
        if (! $result['ok']) {
            return $this->fail($result['error'] ?? 'Claim failed', $result['status'] ?? 500, $result['code'] ?? 'ERROR');
        }

        return $this->ok($result['payload']);
    }
}
