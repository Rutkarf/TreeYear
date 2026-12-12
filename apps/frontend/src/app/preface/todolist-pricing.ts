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

const NOTE = '/ always · no card';

export const TODO_PROFILES: TodoProfile[] = [
  {
    id: 'personnel',
    label: 'Personal',
    short: 'Your tasks, your tree',
    blurb: 'Plan your days in TreeYear: tasks, reminders, and the tree of the year.',
    plans: [
      {
        code: 'ESSENTIEL',
        name: 'Essential',
        price: FREE_LABEL,
        note: NOTE,
        featured: true,
        highlights: ['Unlimited ToDoList', 'Year-tree view', 'PillzBot 3D scene', 'JSON export'],
        cta: 'Créer mon espace',
      },
      {
        code: 'PLUS',
        name: 'Plus',
        price: FREE_LABEL,
        note: NOTE,
        highlights: ['Reminders and recurrences', '12-month history', 'Baltic / Gold themes', 'Email support'],
        cta: 'Passer en Plus',
      },
      {
        code: 'DUO',
        name: 'Duo',
        price: FREE_LABEL,
        note: NOTE,
        highlights: ['2 shared seats', 'Shared lists', 'Shared calendar', 'Priority support'],
        cta: 'Choisir Duo',
      },
    ],
    modules: [
      { title: 'ToDoList', text: 'Create, sort, and close tasks in a few gestures.' },
      { title: 'Tree', text: 'Every task grows on the tree of your year.' },
    ],
  },
  {
    id: 'doctorant',
    label: 'PhD researcher',
    short: 'Thesis, lab, and milestones',
    blurb: 'Thesis milestones, reviews, and deadlines in a spatial ToDoList.',
    plans: [
      {
        code: 'CAMPUS',
        name: 'Campus',
        price: FREE_LABEL,
        note: NOTE,
        highlights: ['Unlimited ToDoList', 'Thesis milestones', 'Year-tree view', 'JSON export'],
        cta: 'Rejoindre Campus',
      },
      {
        code: 'CAMPUS_PRO',
        name: 'Campus Pro',
        price: FREE_LABEL,
        note: NOTE,
        featured: true,
        highlights: ['Deadline reminders', '24-month history', 'Research tags', 'Email support'],
        cta: 'Choisir Campus Pro',
      },
      {
        code: 'LABO',
        name: 'Lab',
        price: FREE_LABEL,
        note: NOTE,
        highlights: ['5 seats', 'Shared boards', 'Shared milestones', 'Priority support'],
        cta: 'Choisir le Labo',
      },
    ],
    modules: [
      { title: 'Milestones', text: 'Split chapters, reviews, and the defense into steps.' },
      { title: 'Arena', text: 'Competitive mode and leaderboards to keep the pace.' },
    ],
  },
  {
    id: 'equipe',
    label: 'Team',
    short: 'Small project teams',
    blurb: 'One shared ToDoList, clear owners, one shared tree.',
    plans: [
      {
        code: 'TEAM_STARTER',
        name: 'Starter',
        price: FREE_LABEL,
        note: NOTE,
        highlights: ['3 seats', 'Shared lists', 'Tree view', 'JSON export'],
        cta: 'Try Starter',
      },
      {
        code: 'TEAM',
        name: 'Team',
        price: FREE_LABEL,
        note: NOTE,
        featured: true,
        highlights: ['Unlimited seats', 'Task assignment', 'Team reminders', 'Skuad and leaderboards'],
        cta: 'Choose Team',
      },
      {
        code: 'TEAM_PLUS',
        name: 'Team +',
        price: FREE_LABEL,
        note: NOTE,
        highlights: ['Unlimited history', 'Roles and permissions', 'Priority support', 'TreeYear API'],
        cta: 'Choose Team +',
      },
    ],
    modules: [
      { title: 'Skuad', text: 'See who is moving what, without another meeting.' },
      { title: 'Sharing', text: 'Lists and trees shared across members.' },
    ],
  },
  {
    id: 'organisation',
    label: 'Organization',
    short: 'Schools, labs, companies',
    blurb: 'Multi-team rollout, SSO, and task governance.',
    plans: [
      {
        code: 'ORGA',
        name: 'Orga',
        price: FREE_LABEL,
        note: NOTE,
        highlights: ['Multi-team', 'Roles and permissions', 'Audit log', 'Priority support'],
        cta: 'Choose Orga',
      },
      {
        code: 'ORGA_PLUS',
        name: 'Orga +',
        price: FREE_LABEL,
        note: NOTE,
        featured: true,
        highlights: ['SSO (soon)', 'TreeYear API', 'Configurable retention', 'Dedicated onboarding'],
        cta: 'Choose Orga +',
      },
      {
        code: 'SUR_MESURE',
        name: 'Custom',
        price: FREE_LABEL,
        note: NOTE,
        highlights: ['Dedicated hosting', 'SLA', 'Integrations', 'Dedicated contact'],
        cta: 'Contact us',
      },
    ],
    modules: [
      { title: 'Governance', text: 'Who can see what, who can change what, with a trace.' },
      { title: 'Rollout', text: 'List import and team onboarding.' },
    ],
  },
];
