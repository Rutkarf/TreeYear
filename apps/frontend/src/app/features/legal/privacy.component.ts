import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-privacy',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="legal">
      <h1>Confidentialité & mentions légales</h1>

      <h2>Données collectées</h2>
      <ul>
        <li><strong>Compte</strong> : pseudo, adresse e-mail, mot de passe haché (jamais stocké en clair).</li>
        <li><strong>Tâches et progression</strong> : tes tâches, blocs TreeYear et solde M4T3R liés à ton compte.</li>
        <li><strong>Sécurité</strong> : tentatives de connexion (e-mail testé + adresse IP), conservées
          <strong>7 jours</strong> puis supprimées automatiquement (anti-force-brute).</li>
        <li><strong>Mesure d'audience</strong> : événements anonymes d'entonnoir (gate, création de tâche…),
          sans adresse IP ni contenu de tes tâches ; journal tronqué en rotation (1000 entrées max).</li>
        <li><strong>Stockage local de ton navigateur</strong> : préférences d'affichage (vue des tâches, position
          des panneaux), tampon d'événements d'audience, état de passage de la vérification d'âge (12 mois).</li>
      </ul>

      <h2>Cookies</h2>
      <p>Un seul cookie nécessaire : la session de connexion (<code>ci_session</code>, httpOnly).
        Aucun traceur tiers, aucune publicité, aucun partage à des régies.</p>

      <h2>Tes droits</h2>
      <ul>
        <li><strong>Accès &amp; portabilité</strong> : bouton Export dans les Réglages du panneau latéral.</li>
        <li><strong>Suppression</strong> : bouton « Supprimer mon compte » dans les Réglages —
          suppression immédiate et définitive du compte et de toutes ses données.</li>
        <li><strong>Contact</strong> : via le dépôt GitHub du projet (lien en pied de page du dashboard).</li>
      </ul>

      <h2>Principes</h2>
      <p>TreeYear fonctionne sur la confiance : la vérification d'âge est déclarative
        (auto-déclaration 21 ans et 3 mois), aucun refus n'entraîne de sanction ni de bannissement,
        et aucune adresse IP n'est conservée pour punir un refus.</p>

      <p><a class="legal__back" routerLink="/dashboard">← Retour au tableau de bord</a></p>
    </main>
  `,
  styles: [
    `
      :host {
        display: block;
        padding: 2rem 1rem 4rem;
      }
      .legal {
        max-width: 46rem;
        margin: 0 auto;
        color: var(--fog-1, #eef1f4);
        line-height: 1.6;
      }
      .legal h1 {
        font-size: 1.8rem;
        margin-bottom: 1.5rem;
      }
      .legal h2 {
        font-size: 1.15rem;
        margin-top: 2rem;
        color: var(--gold-2, #e3bf55);
      }
      .legal li {
        margin-bottom: 0.4rem;
      }
      .legal__back {
        display: inline-flex;
        align-items: center;
        min-height: 44px;
        padding: 0.6rem 1.1rem;
        border-radius: 999px;
        background: linear-gradient(180deg, var(--gold-2, #e3bf55), var(--gold, #d9b340));
        color: var(--ink-0, #0a1320);
        font-weight: 700;
        text-decoration: none;
      }
    `,
  ],
})
export class PrivacyComponent {}
