# ADR 0001 — Les « plans » TreeYear sont des profils gratuits assumés

- **Statut** : accepté (12/12/2026)
- **Contexte** : la préface affiche trois cartes tarifaires
  (Essential / Plus / Duo par profil) dont le prix affiché est
  uniformément « Free » et les CTA « Move to Plus » / « Choose Duo »
  laissaient croire à des tiers payants non branchés. L'audit PhD
  (AUD-11) y voyait un théâtre commercial : l'utilisateur ne peut pas
  distinguer une promesse d'un décor.
- **Décision** : TreeYear est **100 % gratuit** tant qu'aucun
  système de facturation n'est branché. Les trois cartes sont des
  **profils d'usage** (même prix, services différenciés par contexte),
  pas des tiers tarifaires.
  1. Le titre de section devient « Profils gratuits TreeYear ».
  2. Les CTA parlent d'usage, pas d'achat (« Créer mon espace »,
     « Passer en Plus », « Choisir Duo »).
  3. La mention « Every TO DO List Tree Year plan is Free » est
     conservée et devient la vérité du produit.
- **Conséquences** :
  - Aucun prix ne peut être affiché sans branchement billing réel (J6).
  - Si un pricing payant est décidé plus tard, nouvel ADR + Stripe
    bout-en-bout avant tout affichage de prix.
  - Le sélecteur « Profile » en amont des cartes reste : il change
    les profils proposés, pas le prix.
- **Alternatives rejetées** :
  - Retirer la section : elle porte l'explication des usages par profil.
  - Brancher un faux checkout : exactement le théâtre dénoncé par l'audit.
