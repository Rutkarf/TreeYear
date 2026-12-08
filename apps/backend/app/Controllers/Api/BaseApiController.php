<?php

namespace App\Controllers\Api;

use App\Controllers\BaseController;
use CodeIgniter\HTTP\ResponseInterface;

abstract class BaseApiController extends BaseController
{
    protected function ok($data = null, int $code = 200): ResponseInterface
    {
        $payload = ['ok' => true];
        if (is_array($data)) {
            $payload = array_merge($payload, $data);
        } elseif ($data !== null) {
            $payload['data'] = $data;
        }
        return $this->response->setStatusCode($code)->setJSON($payload);
    }

    protected function fail(string $message, int $code = 400, string $error = 'BAD_REQUEST', array $extra = []): ResponseInterface
    {
        return $this->response->setStatusCode($code)->setJSON(array_merge([
            'ok' => false,
            'error' => $error,
            'message' => $message,
        ], $extra));
    }

    protected function currentUserId(): ?int
    {
        $id = session()->get('user_id');
        return $id ? (int) $id : null;
    }

    protected function jsonBody(): array
    {
        $raw = $this->request->getBody();
        if ($raw) {
            $decoded = json_decode($raw, true);
            if (is_array($decoded)) {
                return $decoded;
            }
        }
        return $this->request->getPost() ?: [];
    }
}
