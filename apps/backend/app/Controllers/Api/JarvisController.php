<?php

namespace App\Controllers\Api;

/**
 * Proxy LLM Jarvis — accès libre dans la Webapp, zéro configuration utilisateur.
 *
 * L'utilisateur n'installe rien, ne crée aucun compte et ne règle rien :
 * sa question part au proxy du serveur (`POST /api/jarvis/llm`, activé par
 * défaut côté client), qui essaie une chaîne de moteurs gratuits au format
 * OpenAI-compatible — le premier qui répond gagne :
 *
 *  1. Provider explicite, si `JARVIS_LLM_URL` est définie côté serveur
 *     (Ollama local, LM Studio, Groq, OpenRouter… ; `JARVIS_LLM_MODEL` et
 *     `JARVIS_LLM_API_KEY` selon le moteur). Aucun repli externe dans ce
 *     cas : l'opérateur a choisi ce moteur, les prompts ne partent pas
 *     ailleurs.
 *  2. Sinon, chaîne gratuite hébergée par défaut :
 *     a. Groq (`llama-3.1-8b-instant`, tier gratuit sans carte, ~1 s) si une
 *        clé serveur est présente (`JARVIS_LLM_API_KEY` ou `GROQ_API_KEY`) —
 *        une clé gratuite posée une fois par l'opérateur du serveur ;
 *        jamais côté client ;
 *     b. LLM7 anonyme (`gpt-oss:20b`) — allowance gratuite sans clé,
 *        best-effort (quota anonyme vite épuisé, échec immédiat sinon) ;
 *     c. Pollinations anonyme (`openai-fast`) — sans clé, limité par le
 *        fournisseur à 1 réponse / 45 s par IP.
 *
 * Accès libre : aucun compte requis (route publique), protégé par un
 * rate-limit IP + global par minute ci-dessous (quota gratuit préservé).
 * Contexte whitelisté et minimisé — compteurs et horaires seuls, aucun
 * titre de tâche, aucun historique, aucun pseudo.
 * Tous les moteurs en échec → 502, le client garde son cerveau local.
 */
class JarvisController extends BaseApiController
{
    private const GROQ_URL             = 'https://api.groq.com/openai/v1/chat/completions';
    private const GROQ_MODEL           = 'llama-3.1-8b-instant';
    private const LLM7_URL             = 'https://api.llm7.io/v1/chat/completions';
    private const LLM7_MODEL           = 'gpt-oss:20b';
    private const POLLINATIONS_URL     = 'https://text.pollinations.ai/openai';
    private const POLLINATIONS_MODEL   = 'openai-fast';
    private const IP_PER_MINUTE        = 10;
    private const GLOBAL_PER_MINUTE    = 25;

    public function chat()
    {
        if (! function_exists('curl_init')) {
            return $this->fail('HTTP client unavailable on this server.', 502, 'LLM_UNAVAILABLE');
        }

        $body    = $this->jsonBody();
        $message = trim((string) ($body['message'] ?? ''));
        if ($message === '') {
            return $this->fail('Message is required.', 422, 'MESSAGE_REQUIRED');
        }
        $message = function_exists('mb_substr') ? mb_substr($message, 0, 1000) : substr($message, 0, 1000);

        if ($this->rateLimited()) {
            return $this->fail('Too many questions in a short time. Try again in a moment.', 429, 'RATE_LIMIT');
        }

        $rawContext = isset($body['context']) && is_array($body['context']) ? $body['context'] : [];
        $timeOrNull = static function ($v) {
            $v = is_string($v) ? $v : '';
            return preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $v) ? $v : null;
        };
        $context = [
            'lang'              => (($rawContext['lang'] ?? 'fr') === 'en') ? 'en' : 'fr',
            'tasksTotal'        => max(0, min(10000, (int) ($rawContext['tasksTotal'] ?? 0))),
            'claimedToday'      => max(0, min(288, (int) ($rawContext['claimedToday'] ?? 0))),
            'currentSlotStart'  => $timeOrNull($rawContext['currentSlotStart'] ?? null),
            'ovniSlotTime'      => $timeOrNull($rawContext['ovniSlotTime'] ?? null),
        ];

        $system = $context['lang'] === 'en'
            ? 'You are Jarvis, a concise and polite TreeYear assistant. Answer in at most 2 short spoken sentences, call the user sir. '
                . 'You only know the counters in the context note; never invent tasks, balances or times.'
            : 'Tu es Jarvis, assistant TreeYear concis et poli (monsieur). Réponds en au plus 2 phrases courtes à dire à voix haute. '
                . 'Tu ne connais que les compteurs de la note de contexte ; n\'invente jamais de tâche, de solde ou d\'horaire.';
        $note = 'Contexte (compteurs uniquement) : ' . json_encode($context);

        foreach ($this->providerAttempts() as $attempt) {
            $reply = $this->callProvider($attempt['url'], $attempt['model'], $attempt['apiKey'], $system, $note, $message, $attempt['timeout']);
            if ($reply !== '') {
                $reply = function_exists('mb_substr') ? mb_substr($reply, 0, 2000) : substr($reply, 0, 2000);
                return $this->ok(['reply' => $reply]);
            }
        }

        return $this->fail('All LLM providers unavailable.', 502, 'LLM_UNAVAILABLE');
    }

    /**
     * Ordre d'essai des moteurs (premier succès gagne).
     * Provider explicite (`JARVIS_LLM_URL`) seul, sinon chaîne gratuite :
     * Groq si clé serveur, puis relais anonymes LLM7 et Pollinations.
     */
    private function providerAttempts(): array
    {
        $modelOverride = trim((string) (getenv('JARVIS_LLM_MODEL') ?: ''));
        $explicitUrl   = trim((string) (getenv('JARVIS_LLM_URL') ?: ''));
        $apiKey        = trim((string) (getenv('JARVIS_LLM_API_KEY') ?: getenv('GROQ_API_KEY') ?: ''));

        if ($explicitUrl !== '') {
            return [[
                'url'     => $explicitUrl,
                'model'   => $modelOverride !== '' ? $modelOverride : 'qwen2.5:3b',
                'apiKey'  => $apiKey,
                'timeout' => 20,
            ]];
        }

        $attempts = [];
        if ($apiKey !== '') {
            $attempts[] = [
                'url'     => self::GROQ_URL,
                'model'   => $modelOverride !== '' ? $modelOverride : self::GROQ_MODEL,
                'apiKey'  => $apiKey,
                'timeout' => 12,
            ];
        }
        $attempts[] = ['url' => self::LLM7_URL, 'model' => self::LLM7_MODEL, 'apiKey' => '', 'timeout' => 12];
        $attempts[] = ['url' => self::POLLINATIONS_URL, 'model' => self::POLLINATIONS_MODEL, 'apiKey' => '', 'timeout' => 15];

        return $attempts;
    }

    /** Un appel OpenAI-compatible ; '' sur tout échec (réseau, statut, réponse vide). */
    private function callProvider(string $url, string $model, string $apiKey, string $system, string $note, string $message, int $timeout): string
    {
        $payload = [
            'model'       => $model,
            'messages'    => [
                ['role' => 'system', 'content' => $system],
                ['role' => 'system', 'content' => $note],
                ['role' => 'user', 'content' => $message],
            ],
            'temperature' => 0.3,
            'max_tokens'  => 300,
        ];

        $headers = ['Content-Type: application/json'];
        if ($apiKey !== '') {
            $headers[] = 'Authorization: Bearer ' . $apiKey;
        }

        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_POST           => true,
            CURLOPT_POSTFIELDS     => json_encode($payload),
            CURLOPT_HTTPHEADER     => $headers,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => min(3, $timeout),
            CURLOPT_TIMEOUT        => $timeout,
        ]);
        $raw    = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        curl_close($ch);

        if ($raw === false || $status < 200 || $status >= 300) {
            return '';
        }
        $decoded = json_decode((string) $raw, true);
        $reply   = is_array($decoded) ? ($decoded['choices'][0]['message']['content'] ?? '') : '';

        return trim((string) $reply);
    }

    /** Rate-limit accès libre : par IP et global, par minute (cache fichier). Fail-open si cache indisponible. */
    private function rateLimited(): bool
    {
        try {
            $cache  = service('cache');
            $window = (string) intdiv(time(), 60);
            $ipKey  = 'jarvis_llm_ip_' . sha1($this->request->getIPAddress()) . '_' . $window;
            if ($this->bump($cache, $ipKey, 120) > self::IP_PER_MINUTE) {
                return true;
            }
            $globalKey = 'jarvis_llm_global_' . $window;

            return $this->bump($cache, $globalKey, 120) > self::GLOBAL_PER_MINUTE;
        } catch (\Throwable $e) {
            return false;
        }
    }

    private function bump($cache, string $key, int $ttl): int
    {
        $count = (int) ($cache->get($key) ?? 0) + 1;
        $cache->save($key, $count, $ttl);

        return $count;
    }
}
