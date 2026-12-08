<?php

namespace App\Models;

use CodeIgniter\Model;

class FaucetClaimModel extends Model
{
    protected $table = 'faucet_claims';
    protected $primaryKey = 'id';
    protected $returnType = 'array';
    protected $allowedFields = [
        'slot_id', 'user_id', 'amount', 'token', 'txid_or_mock', 'proof_url',
        'wallet_or_user', 'skuad_tax_bp', 'claimed_at',
    ];
}
