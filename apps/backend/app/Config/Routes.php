<?php

use CodeIgniter\Router\RouteCollection;

/** @var RouteCollection $routes */
$routes->get('/', 'Home::index');

$routes->group('api', ['filter' => 'cors'], static function (RouteCollection $routes) {
    // Sonde d'exploitation (uptime, sans auth ni données).
    $routes->get('health', static fn () => service('response')->setJSON([
        'ok' => true,
        'service' => 'treeyear',
        'time' => date(DATE_ATOM),
    ]));
    $routes->options('(:any)', static function () {
        return service('response')->setStatusCode(204);
    });

    // Vrai shell Linux du shell de discussion : bash persistant sandboxé
    // (tmux + bwrap, home dédié par session, réseau coupé). Public — un
    // visiteur n'accède jamais à la machine hôte ; sans tmux/bwrap sur le
    // serveur, 503 et le client garde le comportement Merise/Jarvis.
    // Jamais de 401 ici (l'intercepteur front redirigerait vers /login).
    $routes->post('shell/session', 'Api\ShellController::session');
    $routes->post('shell/run', 'Api\ShellController::run');
    $routes->post('shell/capture', 'Api\ShellController::capture');
    $routes->post('shell/interrupt', 'Api\ShellController::interrupt');
    $routes->post('shell/complete', 'Api\ShellController::complete');
    $routes->post('shell/reset', 'Api\ShellController::reset');

    // Auth (public)
    $routes->get('auth/csrf', 'Api\AuthController::csrf');
    $routes->post('auth/register', 'Api\AuthController::register');
    $routes->post('auth/login', 'Api\AuthController::login');
    $routes->post('auth/logout', 'Api\AuthController::logout');
    // Soft probe: anonymous callers get 200 {user: null} instead of a 401
    // (the splash/dashboard checks the session on every boot).
    $routes->get('auth/me', 'Api\AuthController::me');
    $routes->patch('auth/me', 'Api\AuthController::patchMe', ['filter' => 'auth']);
    $routes->delete('auth/me', 'Api\AuthController::deleteMe', ['filter' => 'auth']);

    // Entonnoir anonymisé (A5) : réception sendBeacon, zéro donnée personnelle.
    $routes->post('analytics/collect', 'Api\AnalyticsController::collect');

    // Jarvis LLM : accès libre dans la Webapp, sans compte (rate-limit IP +
    // global dans le contrôleur, contexte minimisé, réponse texte seule,
    // chaîne de moteurs gratuits côté serveur — zéro installation utilisateur).
    $routes->post('jarvis/llm', 'Api\JarvisController::chat');

    // Public catalogues (no per-user data — browsable before sign-in)
    $routes->get('treeyear/bands', 'Api\TreeYearController::bands');
    $routes->get('treeyear/themes', 'Api\TreeYearController::themes');
    $routes->get('treeyear/leagues', 'Api\OrgController::leagues');
    $routes->get('assets/3d', 'Api\OrgController::assets');
    $routes->get('assets/audio', 'Api\OrgController::audio');

    // Public
    $routes->get('public/leaderboard', 'Api\PublicController::leaderboard');
    $routes->get('public/players/(:segment)', 'Api\PublicController::player/$1');
    $routes->get('public/mirrors', 'Api\PublicController::mirrors');
    $routes->get('public/seeds', 'Api\PublicController::seeds');

    // Tasks (auth)
    $routes->group('', ['filter' => 'auth'], static function (RouteCollection $routes) {
        $routes->get('tasks', 'Api\TasksController::index');
        $routes->post('tasks', 'Api\TasksController::create');
        $routes->get('tasks/(:num)', 'Api\TasksController::show/$1');
        $routes->put('tasks/(:num)', 'Api\TasksController::update/$1');
        $routes->patch('tasks/(:num)', 'Api\TasksController::update/$1');
        $routes->delete('tasks/(:num)', 'Api\TasksController::delete/$1');
        $routes->post('tasks/(:num)/archive', 'Api\TasksController::archive/$1');

        $routes->get('tags', 'Api\TagsController::index');
        $routes->post('tags', 'Api\TagsController::create');
        $routes->post('tasks/(:num)/tags', 'Api\TagsController::attach/$1');
        $routes->delete('tasks/(:num)/tags/(:num)', 'Api\TagsController::detach/$1/$2');

        $routes->get('treeyear', 'Api\TreeYearController::config');
        $routes->get('treeyear/conformite', 'Api\TreeYearController::conformite');
        $routes->get('treeyear/slots', 'Api\TreeYearController::slots');
        $routes->get('treeyear/slots/current', 'Api\TreeYearController::currentSlot');
        $routes->get('treeyear/slots/(:segment)', 'Api\TreeYearController::slot/$1');
        $routes->patch('treeyear/slots/(:segment)', 'Api\TreeYearController::patchSlot/$1');
        $routes->post('treeyear/slots/(:segment)/apply', 'Api\TreeYearController::apply/$1');
        $routes->post('treeyear/slots/(:segment)/start', 'Api\TreeYearController::start/$1');
        $routes->post('treeyear/slots/(:segment)/complete', 'Api\TreeYearController::complete/$1');
        $routes->post('treeyear/slots/(:segment)/skip', 'Api\TreeYearController::skip/$1');
        $routes->post('treeyear/slots/(:segment)/off', 'Api\TreeYearController::off/$1');
        // Body variants (slot_id) — safer than path for odd ids
        $routes->post('treeyear/apply', 'Api\TreeYearController::applyBody');
        $routes->post('treeyear/start', 'Api\TreeYearController::startBody');
        $routes->post('treeyear/complete', 'Api\TreeYearController::completeBody');
        $routes->post('treeyear/skip', 'Api\TreeYearController::skipBody');
        $routes->post('treeyear/game-pickup', 'Api\TreeYearController::gamePickupBody');


        $routes->post('treeyear/challenge', 'Api\TreeYearController::challenge');
        $routes->post('treeyear/challenges/(:num)/accept', 'Api\TreeYearController::acceptChallenge/$1');
        $routes->post('treeyear/challenges/(:num)/resolve', 'Api\TreeYearController::resolveChallenge/$1');
        $routes->get('treeyear/challenges', 'Api\TreeYearController::challenges');
        $routes->get('treeyear/arene/(:segment)/(:segment)', 'Api\TreeYearController::arene/$1/$2');

        $routes->post('faucet/claim', 'Api\FaucetController::claim');

        $routes->post('treeyear/skuad', 'Api\OrgController::createSkuad');
        $routes->get('treeyear/skuad', 'Api\OrgController::mySkuads');
        $routes->post('treeyear/skuad/(:num)/join', 'Api\OrgController::joinSkuad/$1');
        $routes->get('treeyear/skuad/(:num)/treasury', 'Api\OrgController::treasury/$1');
        $routes->post('treeyear/guild/join', 'Api\OrgController::joinGuild');
        $routes->post('treeyear/leagues/(:num)/join', 'Api\OrgController::joinLeague/$1');
        $routes->post('treeyear/skuad/(:num)/union', 'Api\OrgController::union/$1');
        $routes->post('treeyear/skuad/(:num)/rival', 'Api\OrgController::rival/$1');
        $routes->get('export/weekly.(:segment)', 'Api\OrgController::exportWeekly/$1');
        $routes->get('minotor/prefs', 'Api\OrgController::minotorPrefs');
        $routes->put('minotor/prefs', 'Api\OrgController::minotorPrefs');
        $routes->post('discord/punch', 'Api\OrgController::discordPunch');
    });
});
