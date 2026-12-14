import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import {
  applyShellCompletion,
  describeShellError,
  isShellCommandText,
  routeShellText,
  shellCommonPrefix,
  shellHistoryPush,
  shellHistoryStep,
} from './linux-shell.service';

/**
 * Helpers purs du vrai shell Linux (historique ↑/↓, complétion Tab) —
 * la partie réseau/tmux est couverte par les tests PHP + essais curl.
 */
describe('linux-shell helpers', () => {
  it('history push: dedupe consécutif, trim, plafond', () => {
    expect(shellHistoryPush([], '  ls  ')).toEqual(['ls']);
    expect(shellHistoryPush(['ls'], 'ls')).toEqual(['ls']);
    expect(shellHistoryPush(['ls'], 'pwd')).toEqual(['ls', 'pwd']);
    expect(shellHistoryPush(['ls'], '   ')).toEqual(['ls']);
    const many = Array.from({ length: 150 }, (_, i) => `cmd${i}`);
    expect(shellHistoryPush(many, 'last')).toHaveLength(100);
  });

  it('history step: ↑↓ avec restauration du brouillon', () => {
    const history = ['ls', 'pwd', 'whoami'];
    let step = shellHistoryStep(history, -1, 'up', 'bro');
    expect(step).toEqual({ index: 2, value: 'whoami' });
    step = shellHistoryStep(history, step.index, 'up', 'bro');
    expect(step).toEqual({ index: 1, value: 'pwd' });
    step = shellHistoryStep(history, step.index, 'down', 'bro');
    expect(step).toEqual({ index: 2, value: 'whoami' });
    step = shellHistoryStep(history, step.index, 'down', 'bro');
    expect(step).toEqual({ index: -1, value: 'bro' });
    // ↓ hors navigation : rien ne bouge.
    expect(shellHistoryStep(history, -1, 'down', 'bro')).toEqual({ index: -1, value: 'bro' });
  });

  it('common prefix', () => {
    expect(shellCommonPrefix(['fichier.txt', 'fichier2.txt'])).toBe('fichier');
    expect(shellCommonPrefix(['echo', 'ectool'])).toBe('ec');
    expect(shellCommonPrefix(['ls', 'pwd'])).toBe('');
    expect(shellCommonPrefix([])).toBe('');
  });

  it('completion: candidat unique, espace sauf dossier', () => {
    expect(applyShellCompletion('cat fic', 'fic', ['fichier.txt'])).toEqual({
      input: 'cat fichier.txt ',
      list: null,
    });
    expect(applyShellCompletion('cd pro', 'pro', ['projets/'])).toEqual({
      input: 'cd projets/',
      list: null,
    });
  });

  it('routeShellText: le langage naturel part à Jarvis, les commandes à bash', () => {
    // Principe produit : une IA à disposition dans le shell — « hello »,
    // une question, une phrase libre → Jarvis (voix + écrit), pas bash.
    expect(routeShellText('hello')).toEqual({ target: 'jarvis' });
    expect(routeShellText('bonjour tout le monde')).toEqual({ target: 'jarvis' });
    expect(routeShellText('quelle heure est-il ?')).toEqual({ target: 'jarvis' });
    expect(routeShellText('comment ça va ?')).toEqual({ target: 'jarvis' });
    expect(routeShellText('explique-moi les trous noirs')).toEqual({ target: 'jarvis' });
    expect(routeShellText('je veux créer une tâche')).toEqual({ target: 'jarvis' });
    expect(routeShellText('montre la quête swap')).toEqual({ target: 'jarvis' });
    expect(routeShellText('oui')).toEqual({ target: 'jarvis' });

    // Vraies commandes shell → bash sandboxé (inchangé).
    expect(routeShellText('ls -la')).toEqual({ target: 'shell', command: 'ls -la' });
    expect(routeShellText('cd')).toEqual({ target: 'shell', command: 'cd' });
    expect(routeShellText('mkdir essai && cd essai && pwd')).toEqual({
      target: 'shell',
      command: 'mkdir essai && cd essai && pwd',
    });
    expect(routeShellText('echo bonjour | tr a-z A-Z')).toEqual({ target: 'shell', command: 'echo bonjour | tr a-z A-Z' });
    expect(routeShellText('git status')).toEqual({ target: 'shell', command: 'git status' });
    expect(routeShellText('/usr/bin/ls')).toEqual({ target: 'shell', command: '/usr/bin/ls' });
    expect(routeShellText('./script.sh')).toEqual({ target: 'shell', command: './script.sh' });
    expect(routeShellText('NOM=Astro')).toEqual({ target: 'shell', command: 'NOM=Astro' });
    expect(routeShellText('FOO=bar ls -la')).toEqual({ target: 'shell', command: 'FOO=bar ls -la' });
    expect(routeShellText('sudo apt update')).toEqual({ target: 'shell', command: 'sudo apt update' });
    expect(routeShellText('clear')).toEqual({ target: 'shell', command: 'clear' });
    expect(routeShellText('shell-reset')).toEqual({ target: 'shell', command: 'shell-reset' });

    // Forçage explicite : « !cmd » (et « $ cmd ») vont à bash, préfixe retiré
    // (sinon bash interactif expanserait l'historique sur « !ls »).
    expect(routeShellText('!ls')).toEqual({ target: 'shell', command: 'ls' });
    expect(routeShellText('! bilan')).toEqual({ target: 'shell', command: 'bilan' });
    expect(routeShellText('$ pwd')).toEqual({ target: 'shell', command: 'pwd' });

    // Dialogue Jarvis en cours : ses réponses captées avant le shell…
    expect(routeShellText('haute', { pendingJarvis: true })).toEqual({ target: 'jarvis' });
    expect(routeShellText('ls', { pendingJarvis: true })).toEqual({ target: 'jarvis' });
    // …mais l'échappatoire « !… » reste ouverte vers bash.
    expect(routeShellText('!ls', { pendingJarvis: true })).toEqual({ target: 'shell', command: 'ls' });
  });

  it('isShellCommandText: métacaractères, wrappers, phrases exclues', () => {
    expect(isShellCommandText('seq 1 20 > sortie.txt')).toBe(true);
    expect(isShellCommandText('grep -r "SLOT" .')).toBe(true);
    expect(isShellCommandText('export NOM=Astro && echo $NOM')).toBe(true);
    expect(isShellCommandText('command help')).toBe(true);
    expect(isShellCommandText('env FOO=bar ls')).toBe(true);
    expect(isShellCommandText('bonjour')).toBe(false);
    expect(isShellCommandText('qui es-tu ?')).toBe(false);
    expect(isShellCommandText('')).toBe(false);
  });

  it('describeShellError: la vraie raison au lieu du générique', () => {
    // 503 backend (tmux/bwrap manquants) : code + reason du corps JSON.
    const unavailable = describeShellError(
      new HttpErrorResponse({ status: 503, error: { error: 'SHELL_UNAVAILABLE', reason: 'missing: tmux,bwrap' } }),
    );
    expect(unavailable).toContain('503');
    expect(unavailable).toContain('missing: tmux,bwrap');

    // 403 CSRF : piste « recharge la page », pas « réessaie » à l'infini.
    const csrf = describeShellError(new HttpErrorResponse({ status: 403, error: { title: 'SecurityException' } }));
    expect(csrf).toContain('403');
    expect(csrf).toContain('CSRF');

    // Réseau/proxy coupé : status 0 d'Angular.
    expect(describeShellError(new HttpErrorResponse({ status: 0 }))).toContain('injoignable');
    expect(describeShellError('boom')).toContain('injoignable');

    // Autre erreur API : statut + code, pas un fourre-tout.
    const validation = describeShellError(
      new HttpErrorResponse({ status: 422, error: { error: 'SHELL_ID_REQUIRED', message: 'shellId is required.' } }),
    );
    expect(validation).toContain('422');
    expect(validation).toContain('SHELL_ID_REQUIRED');
  });

  it('completion: plusieurs → préfixe commun, sinon liste', () => {
    expect(applyShellCompletion('cat f', 'f', ['fichier.txt', 'fic2.txt'])).toEqual({
      input: 'cat fic',
      list: null,
    });
    expect(applyShellCompletion('e', 'e', ['echo', 'env'])).toEqual({ input: 'e', list: ['echo', 'env'] });
    expect(applyShellCompletion('zzz', 'zzz', [])).toEqual({ input: 'zzz', list: null });
  });
});
