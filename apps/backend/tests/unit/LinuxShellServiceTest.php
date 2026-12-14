<?php

use App\Libraries\LinuxShellService;
use CodeIgniter\Test\CIUnitTestCase;

/**
 * Fonctions pures du shell Linux sandboxé (prompt, diff de capture,
 * nettoyage d'entrée/sortie) — aucun tmux/bwrap requis ici.
 *
 * @internal
 */
final class LinuxShellServiceTest extends CIUnitTestCase
{
    public function testShellIdValidation(): void
    {
        $this->assertTrue(LinuxShellService::isValidShellId('abcdef0123456789abcdef0123456789'));
        $this->assertTrue(LinuxShellService::isValidShellId('session-1_test'));
        $this->assertFalse(LinuxShellService::isValidShellId('short'));
        $this->assertFalse(LinuxShellService::isValidShellId('../escape'));
        $this->assertFalse(LinuxShellService::isValidShellId('a b c d e f g'));
        $this->assertFalse(LinuxShellService::isValidShellId(''));
        $this->assertSame(32, strlen(LinuxShellService::newShellId()));
        $this->assertTrue(LinuxShellService::isValidShellId(LinuxShellService::newShellId()));
    }

    public function testParsePromptLine(): void
    {
        $this->assertSame(
            ['prompt' => 'rutkarf@treeyear:~$', 'cwd' => '~'],
            LinuxShellService::parsePromptLine('rutkarf@treeyear:~$'),
        );
        $this->assertSame(
            ['prompt' => 'rutkarf@treeyear:~/projets$', 'cwd' => '~/projets'],
            LinuxShellService::parsePromptLine('rutkarf@treeyear:~/projets$'),
        );
        $this->assertNull(LinuxShellService::parsePromptLine('total 8'));
        $this->assertNull(LinuxShellService::parsePromptLine('$ inspect SLOT_BLOCK'));
        $this->assertFalse(LinuxShellService::isPromptLine('user@othertreeyear:~$'));
    }

    public function testDiffLines(): void
    {
        // Captures tmux : chaque ligne se termine par \n.
        $prev    = "ligne1\nligne2\n";
        $current = "ligne1\nligne2\nligne3\nligne4";
        $this->assertSame(['ligne3', 'ligne4'], LinuxShellService::diffLines($prev, $current));

        // Préfixe rompu (repeinture d'écran) : on repart du préfixe commun.
        $this->assertSame(['autre', 'suite'], LinuxShellService::diffLines("a\nb\nc", "a\nautre\nsuite"));

        $this->assertSame([], LinuxShellService::diffLines('abc', 'abc'));
        $this->assertSame([], LinuxShellService::diffLines('abc', ''));
    }

    public function testCleanOutputDropsPromptLinesAndTrims(): void
    {
        $res = LinuxShellService::cleanOutput([
            '',
            'rutkarf@treeyear:~$',
            'sortie réelle',
            'rutkarf@treeyear:~/sous$',
            '',
        ]);
        $this->assertSame(['sortie réelle'], $res['lines']);
        $this->assertSame('rutkarf@treeyear:~/sous$', $res['prompt']);
        $this->assertSame('~/sous', $res['cwd']);
    }

    public function testSanitizeInputIsSingleLine(): void
    {
        $this->assertSame('ls -la malicious', LinuxShellService::sanitizeInput("ls\r\n-la\rmalicious\n"));
        $this->assertSame('echo ok', LinuxShellService::sanitizeInput("  echo ok\x07  "));
        $this->assertLessThanOrEqual(2000, strlen(LinuxShellService::sanitizeInput(str_repeat('a', 5000))));
    }

    public function testEnsureSessionSurvivesFileBlockingTheSessionDir(): void
    {
        // Régression log 2026-12-13 : un fichier à la place du dossier de
        // session faisait lever mkdir() (« Not a directory ») → 500.
        // seedHome doit écarter le parasite et ensureSession répondre un
        // tableau (ok ou 503 contrôlée), jamais une exception.
        $base = sys_get_temp_dir() . '/ty-shell-test-' . bin2hex(random_bytes(4));
        $id   = str_repeat('a', 32);
        mkdir($base . '/shell', 0700, true);
        file_put_contents($base . '/shell/' . $id, 'parasite');

        $svc = new LinuxShellService($base);
        try {
            $res = $svc->ensureSession($id);
            $this->assertIsArray($res);
            $this->assertArrayHasKey('ok', $res);
            if (! empty($res['ok'])) {
                // tmux/bwrap présents sur cette machine : session créée,
                // le parasite a été remplacé par un vrai dossier.
                $this->assertDirectoryExists($base . '/shell/' . $id . '/home');
            } else {
                $this->assertSame(503, $res['status']);
            }
        } finally {
            $svc->resetSession($id);
            $path = $base . '/shell/' . $id;
            if (is_dir($path)) {
                $it = new RecursiveIteratorIterator(
                    new RecursiveDirectoryIterator($path, FilesystemIterator::SKIP_DOTS),
                    RecursiveIteratorIterator::CHILD_FIRST,
                );
                foreach ($it as $entry) {
                    $entry->isDir() ? @rmdir($entry->getPathname()) : @unlink($entry->getPathname());
                }
                @rmdir($path);
            } elseif (is_file($path)) {
                @unlink($path);
            }
            @rmdir($base . '/shell');
            @rmdir($base);
        }
    }

    public function testStripAnsi(): void
    {
        $dirty = "\x1b[01;32mrutkarf@treeyear\x1b[00m:~\$ \x1b]0;titre\x07restant";
        $clean = LinuxShellService::stripAnsi($dirty);
        $this->assertStringNotContainsString("\x1b", $clean);
        $this->assertStringContainsString('rutkarf@treeyear', $clean);
        $this->assertStringContainsString('restant', $clean);
    }
}
