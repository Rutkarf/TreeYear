export const FREE_LABEL = 'Free';

export type ProfileId = 'personnel' | 'doctorant' | 'equipe' | 'organisation';

export interface TodoPlan {
  code: string;
  name: string;
  price: string;
  note: string;
  featured?: boolean;
  highlights: string[];
  cta: string;
}

export interface TodoProfile {
  id: ProfileId;
  label: string;
  short: string;
  blurb: string;
  plans: TodoPlan[];
  modules: { title: string; text: string }[];
}

export const TODO_PROFILES: TodoProfile[] = [
  {
    id: 'personnel',
    label: 'Particulier',
    short: 'Vos tâches, votre arbre',
    blurb: 'Planifiez vos journées dans TreeYear : tâches, rappels et arbre de l’année.',
    plans: [
      {
        code: 'ESSENTIEL',
        name: 'Essentiel',
        price: FREE_LABEL,
        note: '/ toujours · sans carte',
        featured: true,
        highlights: ['ToDoList illimitée', 'Vue arbre de l’année', 'Scène 3D PillzBot', 'Export JSON'],
        cta: 'Créer mon espace perso',
      },
      {
        code: 'PLUS',
        name: 'Plus',
        price: FREE_LABEL,
        note: '/ toujours · sans carte',
        highlights: ['Rappels & récurrences', 'Historique 12 mois', 'Thèmes Baltique / Or', 'Support e-mail'],
        cta: 'Passer sur Plus',
      },
      {
        code: 'DUO',
        name: 'Duo',
        price: FREE_LABEL,
        note: '/ toujours · sans carte',
        highlights: ['2 sièges partagés', 'Listes communes', 'Agenda commun', 'Support prioritaire'],
        cta: 'Choisir Duo',
      },
    ],
    modules: [
      { title: 'ToDoList', text: 'Créer, trier et clôturer vos tâches en quelques gestes.' },
      { title: 'Arbre', text: 'Chaque tâche pousse sur l’arbre de votre année.' },
    ],
  },
  {
    id: 'doctorant',
    label: 'Doctorant·e',
    short: 'Thèse, labo & jalons',
    blurb: 'Jalons de thèse, relectures et deadlines dans une ToDoList spatiale.',
    plans: [
      {
        code: 'CAMPUS',
        name: 'Campus',
        price: FREE_LABEL,
        note: '/ toujours · sans carte',
        highlights: ['ToDoList illimitée', 'Jalons de thèse', 'Vue arbre de l’année', 'Export JSON'],
        cta: 'Rejoindre Campus',
      },
      {
        code: 'CAMPUS_PRO',
        name: 'Campus Pro',
        price: FREE_LABEL,
        note: '/ toujours · sans carte',
        featured: true,
        highlights: ['Rappels de deadlines', 'Historique 24 mois', 'Étiquettes de recherche', 'Support e-mail'],
        cta: 'Choisir Campus Pro',
      },
      {
        code: 'LABO',
        name: 'Labo',
        price: FREE_LABEL,
        note: '/ toujours · sans carte',
        highlights: ['5 sièges', 'Tableaux partagés', 'Jalons collectifs', 'Support prioritaire'],
        cta: 'Choisir Labo',
      },
    ],
    modules: [
      { title: 'Jalons', text: 'Découpez chapitres, relectures et soutenance en étapes.' },
      { title: 'Arène', text: 'Mode compétitif et classements pour tenir le rythme.' },
    ],
  },
  {
    id: 'equipe',
    label: 'Équipe',
    short: 'Petites équipes projet',
    blurb: 'Une ToDoList commune, des responsables clairs, un arbre partagé.',
    plans: [
      {
        code: 'TEAM_STARTER',
        name: 'Starter',
        price: FREE_LABEL,
        note: '/ toujours · sans carte',
        highlights: ['3 sièges', 'Listes partagées', 'Vue arbre', 'Export JSON'],
        cta: 'Essayer Starter',
      },
      {
        code: 'TEAM',
        name: 'Team',
        price: FREE_LABEL,
        note: '/ toujours · sans carte',
        featured: true,
        highlights: ['Sièges illimités', 'Assignation de tâches', 'Rappels d’équipe', 'Skuad & classements'],
        cta: 'Choisir Team',
      },
      {
        code: 'TEAM_PLUS',
        name: 'Team +',
        price: FREE_LABEL,
        note: '/ toujours · sans carte',
        highlights: ['Historique illimité', 'Rôles & permissions', 'Support prioritaire', 'API TreeYear'],
        cta: 'Choisir Team +',
      },
    ],
    modules: [
      { title: 'Skuad', text: 'Voir qui avance sur quoi, sans réunion de plus.' },
      { title: 'Partage', text: 'Listes et arbres partagés entre membres.' },
    ],
  },
  {
    id: 'organisation',
    label: 'Organisation',
    short: 'Écoles, labos, entreprises',
    blurb: 'Déploiement multi-équipes, SSO et gouvernance des tâches.',
    plans: [
      {
        code: 'ORGA',
        name: 'Orga',
        price: FREE_LABEL,
        note: '/ toujours · sans carte',
        highlights: ['Multi-équipes', 'Rôles & permissions', 'Journal d’audit', 'Support prioritaire'],
        cta: 'Choisir Orga',
      },
      {
        code: 'ORGA_PLUS',
        name: 'Orga +',
        price: FREE_LABEL,
        note: '/ toujours · sans carte',
        featured: true,
        highlights: ['SSO (bientôt)', 'API TreeYear', 'Rétention configurable', 'Onboarding dédié'],
        cta: 'Choisir Orga +',
      },
      {
        code: 'SUR_MESURE',
        name: 'Sur mesure',
        price: FREE_LABEL,
        note: '/ toujours · sans carte',
        highlights: ['Hébergement dédié', 'SLA', 'Intégrations', 'Interlocuteur dédié'],
        cta: 'Nous contacter',
      },
    ],
    modules: [
      { title: 'Gouvernance', text: 'Qui voit quoi, qui modifie quoi, avec traçabilité.' },
      { title: 'Déploiement', text: 'Import de listes et onboarding des équipes.' },
    ],
  },
];
