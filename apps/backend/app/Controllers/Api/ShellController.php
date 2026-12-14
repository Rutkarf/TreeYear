<?php

namespace App\Controllers\Api;

use App\Libraries\LinuxShellService;
use CodeIgniter\HTTP\ResponseInterface;

/**
 * Vrai shell Linux du shell de discussion (voir LinuxShellService).
 *
 * Public comme les catalogues (`/api/health`) : en arrivant sur le site, un
 * visiteur obtient un bash sandboxé éphémère (home dédié, réseau coupé,
 * machine hôte invisible) — jamais un accès à la machine réelle, jamais de
 * 401 (l'intercepteur front redirigerait vers /login). Sans tmux/bwrap sur
 * le serveur : 503 SHELL_UNAVAILABLE, et le client retombe sur l'ancien
 * comportement Merise/Jarvis, inchangé.
 */
class ShellController extends BaseApiController
{
    private function shell(): LinuxShellService
    {
        return new LinuxShellService();
    }

    private function wantedId(array $body, bool $required): array
    {
        $id = trim((string) ($body['shellId'] ?? ''));
        if ($id === '') {
            return $required
                ? ['error' => $this->fail('shellId is required.', 422, 'SHELL_ID_REQUIRED')]
                : ['id' => LinuxShellService::newShellId()];
        }
        if (! LinuxShellService::isValidShellId($id)) {
            return ['error' => $this->fail('Invalid shellId.', 422, 'SHELL_ID_INVALID')];
        }

        return ['id' => $id];
    }

    /**
     * Filet de sécurité : toute exception du service (course mkdir, tmux
     * capricieux…) devient une 503 SHELL_UNAVAILABLE propre, jamais un 500
     * HTML — le client affiche la raison au lieu du générique « le serveur
     * n'a pas répondu » qui masquait les vraies causes.
     */
    private function guard(callable $fn): ResponseInterface
    {
        try {
            return $fn();
        } catch (\Throwable $e) {
            log_message('error', 'TreeYear shell error: {msg}', ['msg' => $e->getMessage()]);

            return $this->unavailable(['status' => 503, 'error' => 'SHELL_UNAVAILABLE', 'reason' => 'internal error']);
        }
    }

    private function unavailable(array $result): ResponseInterface
    {
        return $this->fail(
            'Shell Linux indisponible sur ce serveur (tmux/bwrap requis).',
            (int) ($result['status'] ?? 503),
            (string) ($result['error'] ?? 'SHELL_UNAVAILABLE'),
            ['reason' => (string) ($result['reason'] ?? '')],
        );
    }

    public function session(): ResponseInterface
    {
        return $this->guard(fn () => $this->sessionAction());
    }

    private function sessionAction(): ResponseInterface
    {
        $want = $this->wantedId($this->jsonBody(), false);
        if (isset($want['error'])) {
            return $want['error'];
        }
        $res = $this->shell()->ensureSession($want['id']);
        if (! $res['ok']) {
            return $this->unavailable($res);
        }

        return $this->ok([
            'shellId' => $res['shellId'],
            'created' => $res['created'],
            'prompt' => $res['prompt'],
            'cwd' => $res['cwd'],
        ]);
    }

    public function run(): ResponseInterface
    {
        return $this->guard(fn () => $this->runAction());
    }

    private function runAction(): ResponseInterface
    {
        $body = $this->jsonBody();
        $want = $this->wantedId($body, true);
        if (isset($want['error'])) {
            return $want['error'];
        }
        $input = (string) ($body['input'] ?? '');
        if (trim($input) === '') {
            return $this->fail('input is required.', 422, 'INPUT_REQUIRED');
        }
        $waitMs = isset($body['waitMs']) ? (int) $body['waitMs'] : null;
        $res    = $this->shell()->run($want['id'], $input, $waitMs);
        if (! $res['ok']) {
            return $this->unavailable($res);
        }

        return $this->ok(array_merge(['shellId' => $want['id']], $res['result']));
    }

    public function capture(): ResponseInterface
    {
        return $this->guard(fn () => $this->captureAction());
    }

    private function captureAction(): ResponseInterface
    {
        $want = $this->wantedId($this->jsonBody(), true);
        if (isset($want['error'])) {
            return $want['error'];
        }
        $res = $this->shell()->captureDiff($want['id']);
        if (! $res['ok']) {
            return $this->unavailable($res);
        }

        return $this->ok(array_merge(['shellId' => $want['id']], $res['result']));
    }

    public function interrupt(): ResponseInterface
    {
        return $this->guard(fn () => $this->interruptAction());
    }

    private function interruptAction(): ResponseInterface
    {
        $want = $this->wantedId($this->jsonBody(), true);
        if (isset($want['error'])) {
            return $want['error'];
        }
        $res = $this->shell()->interrupt($want['id']);
        if (! $res['ok']) {
            return $this->unavailable($res);
        }

        return $this->ok(array_merge(['shellId' => $want['id']], $res['result']));
    }

    public function complete(): ResponseInterface
    {
        return $this->guard(fn () => $this->completeAction());
    }

    private function completeAction(): ResponseInterface
    {
        $body = $this->jsonBody();
        $want = $this->wantedId($body, true);
        if (isset($want['error'])) {
            return $want['error'];
        }
        $res = $this->shell()->complete($want['id'], (string) ($body['input'] ?? ''));
        if (! $res['ok']) {
            return $this->unavailable($res);
        }
        unset($res['ok'], $res['status']);

        return $this->ok(array_merge(['shellId' => $want['id']], $res));
    }

    public function reset(): ResponseInterface
    {
        return $this->guard(fn () => $this->resetAction());
    }

    private function resetAction(): ResponseInterface
    {
        $want = $this->wantedId($this->jsonBody(), true);
        if (isset($want['error'])) {
            return $want['error'];
        }
        $this->shell()->resetSession($want['id']);

        return $this->ok(['shellId' => $want['id'], 'reset' => true]);
    }
}
