# DECISIONS

Choix techniques autonomes du projet Piloti. Une décision = un paragraphe (Contexte / Choix / Conséquences). Toute évolution remplace ou amende l'entrée existante — on n'efface pas le passé, on documente le changement.

---

## D-001 — Layout `src/app/` plutôt que `app/` à la racine

**Contexte** : le scaffold `create-next-app` posait `app/` à la racine. Le prompt et la plupart des projets Next.js de cette taille placent les routes sous `src/`.

**Choix** : déplacer `app/ → src/app/` via `git mv` (historique préservé), aligner l'alias `tsconfig.json` `@/* → ./src/*`.

**Conséquences** : tous les imports applicatifs passent par `@/…`. La racine reste réservée à la config (next.config.ts, eslint.config.mjs, prisma/, traefik/, etc.).

---

## D-002 — Tailwind v4 CSS-first, pas de `tailwind.config.ts`

**Contexte** : Tailwind v4 supporte une configuration entièrement CSS via `@theme`. Le plan évoquait un `tailwind.config.ts` par habitude v3.

**Choix** : aucun fichier de config TypeScript. Les tokens (couleurs SGDF, fontes, ombres, rayons) sont définis dans `src/app/globals.css` dans un bloc `@theme inline`. Les variantes utilisables sont générées par Tailwind à partir des `--color-…` / `--font-…` exposés.

**Conséquences** : un seul fichier à modifier pour le design system. Pas de duplication TS↔CSS. Les utilitaires `bg-forest`, `text-earth`, `bg-primary` (shadcn) fonctionnent en parallèle parce que les tokens shadcn sont aliasés sur les tokens SGDF.

---

## D-003 — shadcn/ui en primitive, customisé pour SGDF

**Contexte** : le prompt laisse libre le choix de la lib UI. shadcn/ui = composants Radix owned-in-repo, skinnable, accessibles.

**Choix** : `pnpm dlx shadcn@latest add` pour scaffolder Button/Card/Input/Label/Badge/Dialog/Sheet/Tabs/Select/Checkbox/Textarea/Avatar/DropdownMenu. Le `<Toaster/>` vient directement de `sonner` (importé dans `layout.tsx`) plutôt que via le wrapper shadcn — pas de raison d'ajouter une couche.

**Conséquences** : on possède le code des composants ; les mises à jour shadcn ne cassent rien. Le Button est customisé `rounded-full` + `font-bold` conforme à la spec SGDF, avec une variante `info` (`bg-sky`). Toute future modification d'un composant primitif se fait en éditant `src/components/ui/…` directement.

---

## D-004 — Mapping shadcn ↔ SGDF dans `@theme`

**Contexte** : shadcn utilise des tokens sémantiques (`--color-primary`, `--color-background`, `--color-destructive`, etc.). Les nôtres sont nommés (`forest`, `sand`, `brick`).

**Choix** : dans `globals.css`, `--color-primary` etc. sont définis comme alias des tokens SGDF (`var(--color-forest)`). Les composants shadcn héritent automatiquement de la palette sans modification.

**Conséquences** : un changement de palette se fait uniquement sur les tokens SGDF (`--color-forest`) — tout shadcn suit. Si une future refonte demande des composants hors-SGDF, on override localement.

---

## D-005 — Next.js 16 `proxy.ts` au lieu de `middleware.ts`

**Contexte** : Next.js 16 a renommé `middleware.ts` en `proxy.ts` (changement breaking documenté). Le prompt initial mentionnait `middleware.ts`.

**Choix** : la protection de routes se fera dans `src/proxy.ts` (Phase 2).

**Conséquences** : tout exemple/référence en ligne mentionnant `middleware.ts` doit être adapté. Documenté ici et dans `CLAUDE.md` pour éviter qu'un futur Claude propose un `middleware.ts` qui ne sera jamais exécuté en Next 16.

---

## D-006 — `next.config.ts` en mode `standalone`

**Contexte** : le runner Docker doit être minimal et indépendant de `node_modules`.

**Choix** : `output: 'standalone'` activé dès Phase 0. La build copie l'auto-extracteur dans `.next/standalone/` ; Phase 9 (Dockerfile) s'en sert pour produire un runner léger.

**Conséquences** : `pnpm build` génère `.next/standalone/server.js`. Une démarche dev locale n'est pas affectée (`pnpm dev` reste inchangé).

---

## D-007 — Polices : Nunito (UI) + JetBrains Mono (code)

**Contexte** : le Design System SGDF impose Nunito (sans) et JetBrains Mono (mono).

**Choix** : `next/font/google` charge Nunito avec les poids 400-900 (variable `--font-nunito`) et JetBrains Mono (variable `--font-jetbrains-mono`). Ces variables sont posées sur `<html>` puis liées à `--font-sans` / `--font-mono` dans `@theme`.

**Conséquences** : aucune dépendance externe / CDN à runtime, les polices sont servies depuis `/_next/static`. Utilitaires `font-sans` / `font-mono` standards.

---

## D-008 — Catégories de matériel dynamiques (DB) plutôt qu'enum fixe

**Contexte** : un enum TypeScript pour les catégories aurait obligé une migration Prisma + redéploiement pour chaque nouvelle catégorie. Les groupes scouts ajoutent régulièrement du matériel atypique.

**Choix** : les catégories sont stockées en table `Category` (DB), gérées depuis l'interface admin → Catégories. Le champ `equipment.category` est une string libre liée à `Category.slug`.

**Conséquences** : un admin peut créer/renommer des catégories sans toucher au code. Prisma ne valide pas l'appartenance via FK (SQLite) — la validation se fait au niveau Server Action. Les catégories d'origine sont insérées via `db:seed` et via l'interface admin.

---

## D-009 — Politique de mot de passe partagée via `password-policy.ts`

**Contexte** : plusieurs points d'entrée nécessitent la même politique (inscription, reset de mdp, changement admin). Dupliquer les règles Zod risquait de les faire diverger.

**Choix** : `src/lib/password-policy.ts` exporte `passwordSchema` (Zod, 12 car. min + majuscule + minuscule + chiffre) et `PASSWORD_HINT` (texte affiché à l'utilisateur). Toutes les actions qui valident un mot de passe importent ce module.

**Conséquences** : une seule modification pour changer la politique globale. Le validateur `better-auth` (`minPasswordLength: 12`) est aligné manuellement — il n'utilise pas le schéma Zod mais applique la même limite.

---

## D-010 — Premier lancement via `/setup` (pattern n8n)

**Contexte** : forcer un `pnpm db:seed` au premier lancement en prod est une mauvaise expérience (nécessite accès shell). L'alternative "comptes prédéfinis dans la migration" est un risque de sécurité.

**Choix** : à la détection d'une base vide (`db.user.count() === 0`) dans `src/proxy.ts`, toute navigation redirige vers `/setup`. Cette page propose un formulaire de création du premier compte admin. Une fois soumis, le proxy retrouve des utilisateurs et `/setup` devient inaccessible.

**Conséquences** : le workflow de production est : `docker compose up -d` → ouvrir l'URL → remplir le formulaire de setup. Aucun accès shell requis. La détection n'est faite que sur les requêtes non-authentifiées pour ne pas coûter une requête DB sur chaque appel protégé.

---

## D-011 — Soft-delete des utilisateurs (préservation FK) → RGPD-04 : anonymisation complète

**Contexte** : Prisma + SQLite n'ont pas de `ON DELETE SET NULL` automatique sur les relations `AuditLog.user`, `Loan.borrower`, `Incident.reporter`. Un hard-delete violerait les contraintes FK et détruirait l'historique.

**Choix** : "suppression" = passage du statut à `DELETED` + anonymisation complète de la PII portée par `User` (email → `deleted+<id>@piloti.invalid`, `name`/`firstName`/`lastName` → valeurs génériques, `phone`/`birthDate`/`image`/`rejectedReason`/`calendarToken`/`profession`/`skills`/`availability`/`helpNotes` → `null`, `skillsConsent` → `false`), ainsi que des snapshots de nom qui subsistaient ailleurs : `Loan.dryingPersonName` (contact de séchage, `dryingContactId=userId`) et `Donation.donorName` (don soumis, `donorId=userId`) sont réécrits à `"Compte supprimé"`. `User.socialBracketId` (tranche sociale, FK vers `SocialBracket`) n'est volontairement PAS réinitialisé : ce n'est pas une donnée identifiante une fois le compte anonymisé, et elle peut rester utile pour des statistiques agrégées. Les sessions et comptes (mots de passe) sont supprimés pour empêcher toute connexion. Les données liées (prêts, incidents, audit) restent intactes — seul le lien vers une personne identifiable disparaît. Logique portée par `src/lib/anonymize.ts` (`anonymizeUserInTx`), appelée dans la même transaction que l'`AuditLog` (RGPD-04).

**Conséquences** : l'historique d'audit reste cohérent, sans PII résiduelle (la metadata de l'`AuditLog` `USER_DELETED` ne contient plus que `targetUserId` + `mode`). L'utilisateur ne peut plus se connecter. L'email est libéré pour ré-inscription. L'interface admin filtre les comptes `DELETED` de la liste principale. L'effacement reste réservé à l'admin (V1 — pas de self-service).

**Suivi possible (hors périmètre V1)** : les notes pédagogiques concernant un jeune effacé (`PedagogicalNote.content` et données pédagogiques sans FK vers `User`) ne sont pas nettoyées par cette anonymisation. De même, `Equipment.notes` peut contenir un texte libre recopiant le nom du donateur à la validation d'un don (« Don de X ») — on ne tente pas de nettoyer ce texte libre de façon fuzzy ; résidu connu, non traité en V1.

---

## D-012 — `auth.handler` synthétique pour `forgetPassword`

**Contexte** : `auth.api.forgetPassword` n'est pas exposé comme méthode typée dans better-auth v1.6 (seul `resetPassword` l'est). Un appel HTTP direct `fetch("http://localhost:3000/api/auth/forget-password")` est impossible dans Docker car le réseau `internal: true` interdit l'egress Internet/loopback.

**Choix** : dans `src/app/(auth)/forgot-password/actions.ts`, on construit une `Request` synthétique et on l'injecte directement dans `auth.handler(req)`. Pas de réseau, pas de port, juste un appel in-process.

**Conséquences** : fonctionne quel que soit le contexte réseau (dev local, Docker isolé, prod). Si better-auth expose `forgetPassword` dans une version future, on peut migrer vers `auth.api.forgetPassword` sans changer la logique.

---

## D-013 — Resend pour les emails transactionnels

**Contexte** : l'envoi d'emails de reset de mot de passe nécessite un service SMTP ou API. SMTP en prod (Cloudflare tunnel, réseau `internal: true`) n'est pas trivial. Resend offre une API REST simple, un plan gratuit généreux (3 000 emails/mois), et un SDK npm.

**Choix** : `resend` ajouté aux dépendances. Le client `new Resend(key)` est instancié de façon paresseuse (à l'intérieur du callback `sendResetPassword`) pour éviter une erreur à `next build` quand la clé n'est pas disponible.

**Conséquences** : si `RESEND_API_KEY` est absent, le lancement de l'app ne plante pas — seul le flux "mot de passe oublié" renvoie une erreur. En production, la clé est injectée dans `.env.production` (jamais commitée).

---

## D-014 — Consentement RGPD : table `Consent` append-only + contenu légal versionné en code

**Contexte** : RGPD-01 (pages légales) et RGPD-02 (consentement à l'inscription) exigent une preuve durable du consentement donné (qui, quand, quelle version des textes), y compris pour l'attestation d'un responsable légal quand l'inscrit est mineur de moins de 15 ans. Un simple booléen sur `User` ne suffit pas : il serait écrasable et ne garderait pas l'historique des versions acceptées.

**Choix** : table `Consent` (append-only, jamais modifiée ni supprimée hors cascade de suppression du compte) — un enregistrement par inscription, avec `type` (SELF | PARENTAL), `privacyVersion`/`termsVersion` (figées au moment de l'acceptation), `guardianName` pour le cas mineur, `ipAddress`/`userAgent`. Les versions des textes légaux (`PRIVACY_VERSION`, `TERMS_VERSION`, `LEGAL_VERSION`) vivent en code dans `src/lib/legal/versions.ts`, pas en base : le contenu légal évolue avec le code, pas via une interface d'admin. L'écriture du `Consent` + l'`AuditLog` (`USER_REGISTERED`) se fait dans une seule transaction (`withAudit`) ; si elle échoue après la création du compte par better-auth, le compte tout juste créé est immédiatement supprimé (hard-delete) — jamais de compte sans preuve de consentement.

**Conséquences** : pas de ré-consentement rétroactif des comptes existants lors d'une évolution mineure des textes (hors périmètre V1). Le contenu réel des pages légales (dénomination du groupe, adresse, contact, hébergeur) contient des placeholders `[À COMPLÉTER : …]` à remplir avant mise en production.

**RGPD-04 (effacement)** : à l'anonymisation d'un compte, `Consent.guardianName`/`ipAddress`/`userAgent` sont scrubés (`null`) — ces champs identifient une personne (le responsable légal, l'adresse IP) et n'ont plus de raison d'être conservés une fois le compte effacé. `type`/`privacyVersion`/`termsVersion`/`acceptedAt` restent intacts : c'est la preuve du consentement donné, qui doit survivre à l'effacement de son titulaire.

---

## D-015 — OSS-02 : migrations Prisma versionnées, procédure de baseline

**Contexte** : `prisma/migrations/` était ignoré par git (généré en dev via `db push`/`migrate dev` sans être commité). Pour un projet open-source, l'historique des migrations doit être versionné et reproductible. La migration `20260514210509_init` a été régénérée depuis le schéma courant (elle n'a pas été construite incrémentalement au fil de l'historique réel du projet) : elle contient donc déjà toutes les tables telles qu'elles existent aujourd'hui.

**Choix** : `prisma/migrations/` est désormais suivi par git (retrait de la ligne correspondante dans `.gitignore`). `pnpm prisma migrate diff --from-migrations prisma/migrations --to-schema prisma/schema.prisma --exit-code` confirme qu'il n'y a aucune divergence entre les migrations versionnées et le schéma courant.

**Conséquences** : sur une base **vierge**, `prisma migrate deploy` s'applique normalement. Sur un environnement **existant** créé avant ce commit (via `db push`, donc sans table `_prisma_migrations`), un `migrate deploy` échouera avec « table already exists » puisque les tables sont déjà là. Il faut d'abord **baseliner** cet environnement avant le premier déploiement versionné :
```
pnpm prisma migrate resolve --applied 20260514210509_init
pnpm prisma migrate resolve --applied 20260716120000_add_consent_and_birthdate
pnpm prisma migrate deploy
```
Cette étape de baseline n'est à faire qu'une seule fois, sur les environnements pré-existant à ce commit (typiquement la prod actuelle si elle est déjà en service).

---

## D-016 — CI GitHub Actions : deux jobs (qualité / sécurité), outils OSS sans jeton payant

**Contexte** : le dépôt n'avait aucune CI. Le dépôt est très probablement privé, ce qui exclut d'office tout ce qui suppose GitHub Advanced Security (CodeQL, upload SARIF vers code-scanning) ou une licence payante (`gitleaks-action` exige une licence sur dépôt privé — la licence porte sur l'action GitHub elle-même, pas sur le binaire `gitleaks`, qui reste MIT). Il n'y a pas de runner de tests dans ce repo (pas de script `test`).

**Choix** : `.github/workflows/ci.yml`, deux jobs sur `push`/`pull_request`, `concurrency` (annule les runs obsolètes d'une même branche/PR) et `permissions: contents: read` au niveau du workflow.
- **`quality`** : `pnpm install --frozen-lockfile` → `prisma generate` → `pnpm lint` → `pnpm typecheck` → `pnpm build`. Le build a besoin d'un `DATABASE_URL` résolvable (`prisma.config.ts` appelle `env("DATABASE_URL")` dès le chargement de la config, y compris pour `prisma generate`) et d'un `BETTER_AUTH_SECRET` (fail-fast volontaire dans `src/lib/auth.ts`) — deux valeurs placeholder inertes suffisent : le build ne requête jamais réellement la base (aucune page ne fait de fetch DB au build, tout est SSR à la demande).
- **`security`** : détection de secrets (`gitleaks` v8.30.1, image Docker officielle invoquée directement — pas `gitleaks/gitleaks-action`, gatée par une licence sur dépôt privé), audit de dépendances (`pnpm audit`), SAST (`semgrep` v1.170.0, rulesets publics `p/security-audit` + `p/typescript` + `p/react`, `--metrics=off`, image Docker officielle — `semgrep-action`, le wrapper GitHub Marketplace historique, est archivé/déprécié depuis 2024).
- Toutes les actions/images sont pinnées sur un tag de version précis (`actions/checkout@v7`, `actions/setup-node@v7`, `pnpm/action-setup@v6`, `zricethezav/gitleaks:v8.30.1`, `semgrep/semgrep:1.170.0`), jamais sur une branche mouvante.
- Politique bloquant/avertissant sur l'audit de dépendances : **bloquant uniquement à partir de `critical`**. À la rédaction, `pnpm audit` remonte 18 vulnérabilités (2 low / 11 moderate / 5 high) toutes dans des dépendances transitives d'outillage de build (chaîne ESLint, `@prisma/dev` embarqué par `prisma`), sans correctif amont et sans exposition en production — bloquer la CI dessus la rendrait rouge en permanence pour un risque non actionnable. Un second step `--audit-level=moderate` en `continue-on-error: true` garde ces entrées visibles dans les logs sans casser le pipeline.
- SAST bloquant dès le départ (`--error`) : le scan de référence ne remonte aucun finding sur les 394 fichiers suivis par git, donc pas de dette à absorber avant d'activer le blocage.

**Conséquences** : un push/une PR qui casse le lint, le typecheck, le build, qui introduit un secret commité, une vulnérabilité `critical`, ou un finding SAST fera échouer la CI. Les vulnérabilités moderate/high déjà connues restent visibles sans bloquer tant qu'aucun correctif amont n'existe — à repasser en bloquant dès qu'un correctif est disponible pour les entrées listées ci-dessus. `pnpm-workspace.yaml` (`allowBuilds`) limite déjà les scripts d'installation exécutables lors du `pnpm install` en CI, indépendamment de ce choix.

**Découverte annexe (hors périmètre de ce choix)** : en testant `prisma migrate deploy` sur une base neuve pour vérifier ce que le job `quality` devait réellement fournir, la migration `20260516000000_add_categories` échoue (`P3018`, table `Category` déjà créée par `20260514210509_init`) — un environnement vierge ne peut pas appliquer l'historique de migrations tel quel aujourd'hui. Sans rapport avec la CI elle-même (le build ne dépend pas de `migrate deploy`), mais à corriger dans `prisma/migrations` — hors périmètre de cette entrée.

---

## D-017 — CD : staging et prod déployés automatiquement, sur le même hôte via runner self-hosted

> **Approche remplacée par D-018.** Cette entrée est conservée telle quelle pour l'historique (le repo a bien été public depuis le début — le risque n'a été correctement mesuré qu'après coup) ; c'est D-018 qui décrit le modèle réellement en place.

**Contexte** : le projet n'a qu'une CI (D-016), aucun déploiement automatisé. Le besoin est double : (1) un environnement de **staging** pour valider `develop` avant merge sur `main`, sans jamais exposer de données réelles (mineurs, finances) — exigence RGPD non négociable ; (2) déployer automatiquement `main` en **prod** une fois la CI verte, sans casser l'architecture « zéro port entrant » (Internet → Cloudflare → cloudflared → Traefik → app) qui interdit tout accès SSH entrant à l'hôte.

**Choix** :
- **Isolation staging/prod** : `docker-compose.staging.yml` est une stack Compose parallèle sur le même hôte que la prod, avec projet Compose distinct (`COMPOSE_PROJECT_NAME=piloti-staging`), volumes nommés explicitement (`piloti-staging-data`, `piloti-staging-uploads`, différents de `piloti-data`/`piloti-uploads`), réseaux et labels Traefik référençant le réseau du projet staging (`piloti-staging_internal`, jamais `piloti_internal`). Aucune ressource Docker n'est partagée avec `docker-compose.yml` (prod), qui n'est pas modifié.
- **Données factices en staging** : le volume est vierge à chaque déploiement (pas de restauration depuis la prod). Un service one-shot `seed` (basé sur l'image `migrate`, mêmes dépendances : `tsx`, Prisma) enchaîne `migrate → seed → app` via `depends_on: condition: service_completed_successfully`, et lance `pnpm db:seed` (données factices) — jamais un export de prod.
- **Accès restreint au staging** : Cloudflare Access (Zero Trust) restreint le sous-domaine staging à l'email du propriétaire, posé au niveau du dashboard Cloudflare (hors dépôt, documenté dans `docs/DEPLOYMENT.md`). Le tunnel Cloudflare du staging est **distinct** de celui de la prod (token séparé).
- **Déclenchement du déploiement** : `deploy-staging.yml` (`develop` → staging) et `deploy-prod.yml` (`main` → prod) utilisent tous deux `workflow_run` sur le workflow `CI`, filtré sur `types: [completed]` + `conclusion == 'success'` + la branche concernée — jamais de déploiement d'une branche dont la CI a échoué. Pour la prod, le vrai garde-fou reste la protection de branche sur `main` (relecture + merge humain) : le pipeline ne fait que rejouer un état déjà validé par un humain.
- **Runner self-hosted, pas de port SSH** : les deux workflows tournent sur un runner GitHub Actions self-hosted installé sur l'hôte (connexion sortante vers GitHub, symétrique à `cloudflared` vers Cloudflare) — cohérent avec l'interdiction de tout port entrant. Un seul runner physique porte les deux labels `piloti-staging` et `piloti-prod` (en plus de `self-hosted`) : ce n'est pas une isolation technique (même machine), mais ça rend explicite, à la lecture de chaque workflow, quel environnement est ciblé, et transforme une éventuelle erreur de copier-coller entre les deux fichiers en échec explicite (« aucun runner disponible ») plutôt qu'en déploiement silencieux au mauvais endroit.
- **Secrets** : le staging introduit ses propres secrets/variables GitHub (`STAGING_*`, jamais réutilisés depuis la prod) ; `deploy-prod.yml` n'en ajoute aucun — il relance `docker compose -f docker-compose.yml up -d`, qui continue de lire le `.env` de prod déjà en place sur l'hôte, exactement comme un lancement manuel aujourd'hui.

**Conséquences** : `develop` et `main` ont chacun un pipeline de déploiement continu symétrique, sans jamais partager de conteneur/réseau/volume/secret entre staging et prod. Les étapes hors dépôt (création du second tunnel Cloudflare, politique Access, installation du runner avec ses deux labels, secrets/variables GitHub) sont manuelles et documentées dans `docs/DEPLOYMENT.md` — ce choix ne peut pas être validé de bout en bout depuis le repo seul, seule la syntaxe (`docker compose config`, `actionlint`) l'a été. Le runner self-hosted a, par construction, un accès complet à l'hôte de prod (Docker socket, `.env` en clair) : sa compromission équivaut à un accès root à la prod, à protéger avec la même rigueur qu'un accès SSH root (cf. `docs/DEPLOYMENT.md`).

---

## D-018 — CD sans runner : déploiement pull-based côté hôte (remplace D-017)

**Contexte** : le dépôt est et reste **public**, et l'hôte visé par D-017 pour porter le runner self-hosted est le **PC personnel Windows** du propriétaire — celui qui héberge déjà la prod (Docker Desktop) **et** des données personnelles (gestionnaire de mots de passe, etc.), pas une machine dédiée. Un runner GitHub Actions self-hosted enregistré sur un dépôt public exécute, par défaut, les workflows déclenchés par **n'importe quelle PR**, y compris depuis un fork — GitHub le documente explicitement comme dangereux sur repo public : un contributeur malveillant peut ouvrir une PR dont le workflow exécute du code arbitraire sur le runner, donc sur ce PC personnel. D-017 mentionnait bien le risque (« traiter sa compromission avec la même rigueur qu'un accès SSH root ») mais sous-estimait sa probabilité réelle compte tenu de la visibilité publique du dépôt et de la nature mixte (perso + prod) de la machine : ce n'est pas un risque théorique à isoler, c'est une machine à ne jamais exposer à du code non fusionné.

**Choix** : remplacer les deux workflows `deploy-staging.yml` / `deploy-prod.yml` (déclenchés par GitHub Actions, donc capables in fine de tourner sur du code de fork) par un modèle **pull-based** : c'est l'hôte qui va chercher le code, jamais GitHub qui pousse de l'exécution vers l'hôte.
- **`scripts/deploy.ps1 -Environment staging|prod`** : dans un répertoire de déploiement **dédié par environnement** (jamais le répertoire de dev du propriétaire — configurable via `$env:PILOTI_DEPLOY_ROOT`), fait `git fetch` puis `git reset --hard origin/develop` (staging) ou `origin/main` (prod), puis `docker compose build` + `up -d` avec le fichier compose et le `COMPOSE_PROJECT_NAME` de l'environnement (`piloti-staging` / `piloti`), puis `docker image prune -f`. Aucun secret dans le script : les valeurs viennent de `.env.staging` / `.env.production`, fichiers locaux à l'hôte, jamais commités.
- **Pourquoi c'est sûr sur un repo public** : le script ne déploie jamais autre chose que ce qui a été **fusionné** sur `develop` ou `main`. Sur un repo public, seul le propriétaire a les droits de push sur ces deux branches — une PR d'un fork ne peut ni les modifier ni déclencher quoi que ce soit côté hôte tant qu'elle n'a pas été relue et fusionnée par un humain. Le seul point d'exécution reste `git fetch` + `git reset --hard` déclenché *localement*, jamais par un event GitHub externe.
- **Deux modes d'usage**, tous deux documentés dans `docs/DEPLOYMENT.md` : manuel (`scripts/deploy.ps1 -Environment staging` lancé à la main après un merge) et automatique (tâche planifiée Windows qui relance le script à intervalle régulier — le script étant idempotent, un poll sans changement de branche ne fait rien d'observable).
- **Secrets/variables GitHub `STAGING_*`** créés pour l'ancien modèle (D-017) : **abandonnés**, ils ne sont plus lus par rien. Les mêmes valeurs vivent désormais dans `.env.staging` en local sur l'hôte (le contenu de `docker-compose.staging.yml`, conservé tel quel, référence toujours des variables `STAGING_*` — mais désormais lues depuis ce fichier local via `--env-file`, plus depuis GitHub Actions).
- Le runner self-hosted et son installation (D-017 §3) ne sont plus nécessaires et ne doivent **pas** être mis en place.

**Conséquences** : plus aucun code déclenché par GitHub Actions ne s'exécute sur le PC personnel du propriétaire — l'exposition d'un repo public devient sans incidence sur cette machine. La contrepartie est la perte du déclenchement instantané post-merge : en mode automatique, le délai de déploiement dépend de l'intervalle de la tâche planifiée (poll), pas d'un webhook. `docker-compose.staging.yml` n'a pas été modifié par ce changement (repris tel quel depuis PR #7) : il reste valide, seul son mode de déclenchement change. Si l'hôte de prod change un jour pour une machine dédiée (plus de données perso dessus), un retour à un modèle runner self-hosted redeviendrait raisonnable — décision à reprendre explicitement le cas échéant, pas à réintroduire tacitement.

---

## D-019 — Correctif P3018 : suppression des migrations redondantes avec le squash `init` (complète D-015/D-016)

**Contexte** : la « découverte annexe » de D-016 est confirmée et creusée. `prisma migrate deploy` sur une base **vierge** échoue en P3018 dès `20260516000000_add_categories` (« table `Category` already exists ») car `20260514210509_init` a été **régénérée depuis le schéma courant** (D-015) : elle contient déjà, dans leur forme finale, toutes les tables/colonnes/index que les migrations suivantes recréent ou modifient. Le rejeu confirme que le problème dépasse largement `Category` : `20260601093203_add_category_behaviors` échoue aussi (« duplicate column name: `returnWeightKg` » sur `Loan`), et par construction chacune des **49 migrations** entre `20260516000000_add_categories` et `20260614170800_rename_unit_channels` (inclus) est intégralement redondante avec `init` — leur effet cumulé y est déjà baked-in. Seule `20260716120000_add_consent_and_birthdate`, postérieure au squash, apporte un delta réel (`birthDate` sur `User`, table `Consent`).
Inspection en lecture seule de `_prisma_migrations` en prod (volume `piloti_piloti-data`) : les 50 migrations jusqu'à `20260614170800_rename_unit_channels` sont marquées `finished_at` non nul, appliquées par **baseline** (`prisma migrate resolve --applied`, D-015) en deux salves de timestamps quasi-identiques (~16 ms d'écart), donc jamais réellement exécutées sur cette base — seul leur checksum est enregistré. `20260716120000_add_consent_and_birthdate` n'est **pas encore appliquée** en prod (dernier `migrate` du service a tourné avant son introduction). Vérification : le checksum enregistré en prod pour `20260516000000_add_categories` (`8af48330…`) correspond exactement au SHA-256 du **blob git** du fichier (fin de ligne LF) — pas du fichier tel que checké out localement sur Windows (`core.autocrlf=true` le convertit en CRLF, ce qui change le hash local sans changer le blob commité). Toute édition du contenu de ce fichier, quelle qu'elle soit, change donc son checksum côté prod et ferait échouer le prochain `migrate deploy` du service `migrate` au boot (P3006 « migration modified after it was applied »), qui bloquerait le démarrage de l'app.

**Choix** : ne **jamais éditer** le contenu des 49 migrations déjà appliquées (donc déjà checksummées en prod) — **les supprimer purement et simplement** du dépôt (`prisma/migrations/20260516000000_add_categories` → `prisma/migrations/20260614170800_rename_unit_channels`), en conservant `20260514210509_init` et `20260716120000_add_consent_and_birthdate` inchangées. C'est le mécanisme de squash « à la main » documenté par Prisma : `prisma migrate deploy` ne valide le checksum que des migrations **encore présentes sur disque** ; une ligne de `_prisma_migrations` dont le dossier a disparu n'est ni revalidée ni signalée en erreur. Vérifié empiriquement (pas supposé) :
- Rejeu complet sur base SQLite vierge (`prisma migrate deploy`) : succès, seules `init` puis `add_consent_and_birthdate` s'appliquent ; `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` confirme zéro divergence avec le schéma courant.
- Réplique de l'état prod exact (mêmes 50 lignes `_prisma_migrations`, mêmes checksums, extraites en lecture seule du volume prod, tables reconstruites via `db push` sur le schéma juste avant `add_consent_and_birthdate`) : `prisma migrate deploy` avec les 49 dossiers absents applique seulement la migration manquante, **sans aucune erreur de checksum**.

**Conséquences** : le rejeu depuis zéro (nouvel environnement, CI, restauration) fonctionne sans intervention manuelle. **Aucune action requise sur la prod actuelle** — le prochain boot du service `migrate` appliquera normalement `20260716120000_add_consent_and_birthdate` (déjà en attente avant ce correctif) puis se retrouvera à jour ; les 49 lignes historiques de `_prisma_migrations` restent inertes et ne sont jamais revalidées. `prisma/migrations/CLAUDE.md` reste valide tel quel (« ne jamais éditer une migration déjà commitée » — ce correctif la respecte : il supprime, il n'édite pas). Toute nouvelle divergence future entre `init` et un point de squash ultérieur devra suivre le même principe : squash = régénération d'`init` + suppression des migrations absorbées, jamais édition d'une migration déjà appliquée quelque part.

---

## D-021 — Correctif régression post-D-019 : les données par défaut supprimées avec les 49 migrations n'étaient pas dans `init`

**Contexte** : D-019 a supprimé 49 migrations en constatant qu'elles étaient **redondantes côté schéma** avec `20260514210509_init` (régénérée depuis le schéma courant, D-015). Mais plusieurs de ces migrations portaient aussi des **données par défaut** (`INSERT OR IGNORE`) — catégories d'inventaire (US-31), salons/catégories de salons de communication (US-C09) et leur matrice d'accès par rôle (US-32) — qu'`init`, migration de schéma pure, ne recrée pas. Conséquence vérifiée sur un environnement staging neuf : `Channel`=0, `Category`=0 — aucun salon, aucune catégorie de matériel, et l'application n'offre aucune action pour en créer depuis l'interface. Toute nouvelle base (staging, CI, futur déploiement) était donc inutilisable en pratique, bien que D-019 ait résolu le blocage `migrate deploy` (P3018) qu'elle visait.

**Choix** : nouvelle migration `20260723212606_restore_default_data`, ne contenant que des `INSERT OR IGNORE` (aucun changement de schéma, vérifié par `prisma migrate diff --from-migrations --to-schema --exit-code` = 0). Son contenu n'est pas la simple concaténation des `INSERT` d'origine (qui auraient ensuite été reconfigurés puis renommés par les migrations suivantes, elles aussi supprimées) mais l'**état final cumulé** que produisait tout cet historique — reconstitué en lisant le SQL des migrations supprimées dans l'historique git (`05c149c~1`) *et* confirmé en inspectant la prod en lecture seule (`sqlite3 -readonly` sur le volume `piloti_piloti-data`) : les salons n'étant créés que par migration, la prod contient exactement le set par défaut, ce qui a servi de source de vérité pour les salons/catégories de salons (accès par rôle, slugs renommés vers les branches SGDF, salons doublons archivés lors de la fusion couleur→branche). Pour les catégories d'inventaire, seul le set de `20260601090000_ensure_default_categories` (TENTE/MALLE/CUISINE/BIVOUAC/JEU/AUTRE) a été repris — la prod en a depuis deux de plus, ajoutées manuellement via l'admin, qui ne sont pas des valeurs par défaut et ne doivent pas être dupliquées ailleurs.

**Conséquences** : une base vierge (`prisma migrate deploy`) obtient désormais 6 catégories, 2 catégories de salons et 10 salons (dont 2 archivés, doublons historiques de la fusion couleur→branche) — identique à l'état réel de la prod. Aucun impact sur la prod : `INSERT OR IGNORE` sur des lignes déjà présentes (vérifié en rejouant le SQL deux fois de suite sur une même base, sans doublon ni erreur). Reste un résidu assumé : les deux salons archivés (`verts`, `rouges`), doublons vides créés par la fusion couleur→branche (D-019 historique), sont recréés tels quels sur une base neuve plutôt qu'omis — cohérent avec le principe « reproduire l'état final réel », mais sans utilité fonctionnelle nouvelle (ils restent archivés, invisibles des listes actives).
## D-020 — SAFE-02 : `Report` polymorphe (`targetType`/`targetId`) + masquage plutôt que suppression

**Contexte** : `Message` (salon) et `DirectMessage` (privé) n'ont aucun parent commun dans le schéma — deux tables distinctes, deux flux de lecture (`queries.ts` / `dm-queries.ts`) sans hiérarchie partagée. Le signalement de contenu doit pourtant fonctionner identiquement sur les deux. Ajouter deux modèles de signalement dupliqués (un par type de message) aurait doublé la logique de permission/notification pour un gain nul.

**Choix** : un modèle `Report` unique, polymorphe par convention (`targetType` ∈ `CHANNEL_MESSAGE | DIRECT_MESSAGE` + `targetId`, sans FK Prisma vers la cible — les deux requêtes de résolution du contenu visé se font manuellement dans `moderation-queries.ts`). La modération **masque** (`hiddenAt`/`hiddenById` sur `Message` et `DirectMessage`) plutôt que de supprimer : le contenu disparaît des lectures normales (filtré `hiddenAt: null` dans `queries.ts`/`dm-queries.ts`/`actions.ts`) mais reste consultable dans la file de modération, cohérent avec l'invariant « pas de mutation sans trace » (`withAudit`) et avec le choix déjà fait pour la suppression de compte (RGPD-04 : anonymisation, pas de `DELETE`).

**Conséquences** : toute nouvelle catégorie de contenu signalable (ex. futur commentaire, sondage) s'ajoute à `REPORT_TARGET_TYPES` (`src/lib/enums.ts`) et à la résolution polymorphe de `moderation-queries.ts`, sans nouveau modèle. Le masquage n'est pas réversible dans cette version (pas d'action « démasquer ») — un arbitrage laissé à l'humain si le besoin apparaît. `moderation.view` (CHEF + RESPONSABLE_GROUPE, lecture) et `moderation.review` (CHEF, traitement) suivent le même principe « lecture RG / mutation CHEF » que le reste de la matrice (US-32).

---

## D-022 — Quotient familial masqué côté UI (code et schéma conservés)

**Contexte** : le groupe ne souhaite pas, pour l'instant, exposer ni collecter le quotient familial (donnée de revenu, sensible) via Piloti. La fonctionnalité existante — tranches (`SocialBracket`, coefficient en pour-mille), `User.socialBracketId`, pondération dans `computeTiers`/`tiers.ts`, `brackets.ts`, `budget.ts` — reste correcte et potentiellement utile si la décision est revue plus tard ; le sujet est une question d'usage/exposition, pas de qualité du code.

**Choix** : masquage **présentation uniquement**, rien touché côté schéma Prisma, migrations, Server Actions (`bracket-actions.ts`) ni logique de calcul (`tiers.ts`, `brackets.ts`, `budget.ts`, `campaigns.ts`, `campaign-scheduler.ts`) :
- Entrée de nav « Tranches QF » retirée de `nav-items.ts`.
- `/finances/tranches` (page) redirige désormais inconditionnellement vers `/finances/cotisations` ; `BracketsAdmin.tsx` reste en place mais n'est plus importé nulle part (dead code assumé).
- Fiche membre (`membres/[id]/page.tsx`) : le sélecteur de tranche (`BracketSelect.tsx`, conservé mais plus importé) et sa récupération (`listBrackets`) retirés du rendu.
- Budget d'événement : le lien/texte explicatif vers `/finances/tranches` retiré de `BudgetManager.tsx` ; le badge de tranche par inscrit retiré de `EventPaymentRow.tsx` (la prop `bracketName` reste dans l'interface, simplement non rendue).
- Non touché dans cette première passe : les tarifs différenciés « 2e enfant » / « cas social » des campagnes de cotisation (`CampaignForm.tsx`, `RecordPaymentRow.tsx`) — mécanisme distinct (taille de fratrie / décision ponctuelle du trésorier), qui ne collecte ni n'affiche de donnée de revenu ; cf. amendement ci-dessous, la décision a ensuite été étendue à ces tarifs.

**Conséquences** : toute tranche déjà assignée en base continue d'être appliquée silencieusement par `computeTiers`/`budget.ts` (aucune régression de calcul), mais plus personne ne peut en créer, modifier ou assigner une nouvelle depuis l'UI. Si la décision est un jour inversée, il suffit de réintroduire les imports/rendus retirés (rien à reconstruire côté schéma ou logique).

**Amendement — tarifs différenciés « 2e enfant » / « cas social » également masqués** : le responsable a étendu la décision aux tarifs différenciés des campagnes de cotisation, considérés eux aussi comme des données sensibles à ne pas exposer côté UI pour l'instant, même s'ils ne portent pas sur le revenu. Masquage présentation uniquement, même principe que ci-dessus, rien touché côté schéma, Server Actions (`campaign-actions.ts` : `createCampaign`, `toggleSocialCase`) ni calcul (`tiers.ts`, `campaigns.ts`, `campaign-scheduler.ts`) :
- `CampaignForm.tsx` : champs de saisie « Tarif 2e enfant (€) » / « Tarif cas social (€) » et le texte explicatif associé retirés ; `createCampaign` tolère déjà leur absence dans le `FormData` (`secondChild`/`social` optionnels, retombent sur `null`), aucune modification côté action.
- `RecordPaymentRow.tsx` : badges « 2e enfant » / « Cas social » et bouton « Marquer/Retirer cas social » (`toggleSocialCase`) retirés du rendu ; la prop `tier` reste dans l'interface (`PaymentRowVM`), simplement non rendue, même logique que `bracketName` plus haut.
- `cotisations/[id]/page.tsx` : ligne récapitulative des tarifs (`secondChildCents`/`socialCents`) retirée.
- `/finances/tranches` passe de la redirection à un vrai **404** (`notFound()`) — décision du responsable, la page ne doit plus laisser deviner qu'une fonctionnalité de tarification différenciée par revenu existe encore.

**Conséquences (amendement)** : tout tarif 2e enfant / cas social déjà configuré en base continue d'être appliqué silencieusement par `computeTiers` (aucune régression de calcul), mais plus personne ne peut en saisir, modifier ou (dé)marquer un cas social depuis l'UI. `toggleSocialCase` reste exporté par `campaign-actions.ts` (dead code assumé côté UI, cf. `bracket-actions.ts`) au cas où la décision serait inversée. `/finances/tranches` en URL directe renvoie désormais 404 au lieu de rediriger.

**Limite du « masquage présentation » — à connaître (audit vague 2)** : « non rendu » n'est pas « non transmis ». `EventPaymentRow.tsx` est un composant `"use client"` et sa prop `bracketName` — laissée dans l'interface par la décision ci-dessus — est **sérialisée dans le payload RSC envoyé au navigateur**, donc lisible dans le source de la page par toute personne pouvant charger l'écran de budget (`budget.view` = CHEF, TRESORIER, RG, sans périmètre d'unité). Le masquage protège du regard, pas de l'inspection.

Ce n'est pas une contradiction de D-022 : c'est exactement la portée que la décision s'était donnée (« masquage **présentation uniquement**, rien touché côté `budget.ts` »). Mais la conséquence n'avait pas été énoncée. Deux options si le sujet devient bloquant, à trancher par le responsable :
- **cesser d'émettre** `bracketName` depuis `budget.ts` (et retirer la prop) — la donnée ne quitte plus le serveur, au prix de rendre l'inversion de D-022 un peu moins triviale ;
- **borner la lecture** du budget au périmètre d'unité, ce qui réduit l'audience sans supprimer l'exposition.

Tant que rien n'est tranché, l'exposition est **assumée et documentée ici**. À noter : `coefficientPermille` n'est transmis à aucun composant client — seul le nom de la tranche l'est.

---

## D-023 — SAFE-01 : le verrou de profil incomplet vit dans le proxy, et la date de naissance n'est plus réécrivable

**Contexte** : la date de naissance est le pivot de la protection des mineurs — `dm-policy.ts` en dérive l'autorisation d'échanger en messagerie privée. Trois failles subsistaient après la première passe SAFE-01, toutes reproduites en local sur une base seedée :

1. **Le verrou de profil incomplet ne bloquait pas.** Il vivait dans le layout de `(app)` uniquement. En **navigation client** entre deux routes partageant ce layout, Next ne le réexécute pas (rendu partiel) : son `redirect()` ne part jamais. Mesuré — un compte sans date de naissance obtenait `/stock` en **200** via une requête RSC, là où le chargement direct renvoyait bien `307`.
2. **`completeBirthDate` était un écrasement inconditionnel.** Nommée « complétion », elle ne vérifiait pas que le champ était vide : n'importe quel compte pouvait rejouer le formulaire pour se redéclarer majeur. L'écran `/completer-profil` restait par ailleurs atteignable une fois la date posée, affichant « Votre date de naissance n'a pas été renseignée » (faux) avec son formulaire de réécriture.
3. **`birthDateSchema` n'exigeait que « après 1900 » et « pas dans le futur ».** Le sens dangereux est le haut : `1900-01-01` suffisait à un jeune pour se déclarer centenaire — donc majeur — et débloquer la messagerie privée dès l'inscription. Une saisie à quelques mois passait tout aussi bien.

**Choix** :
- Le verrou passe dans **`src/proxy.ts`**, qui voit chaque requête, fetchs RSC compris. Il lit `birthDate` depuis la session better-auth (aucun `cookieCache` configuré, donc valeur fraîche, sans requête DB supplémentaire).
- **L'écran `/completer-profil` est supprimé, pas réparé.** En le corrigeant, on s'est aperçu qu'il n'avait plus de population : les **quatre** chemins de création d'un `User` imposent tous la date de naissance (`register`, `setup`, `createChildAccount`, `seed`). Un compte ACTIVE sans date ne pouvait venir que d'une base antérieure à la migration `20260716120000_add_consent_and_birthdate` — or rien n'est encore en production. C'était donc une rampe de migration sans migrant : le seul chemin *self-service* d'écriture sur le champ le plus sensible de l'app, maintenu pour personne. Deux des trois failles ci-dessus vivaient dedans. Supprimer l'écran supprime la surface, et rejoint la règle d'âge du 2026-08-08 : la date d'un mineur est **attestée par un tiers**, jamais déclarée par l'intéressé.
- En conséquence, `birthDate` manquant devient une **anomalie de données**, traitée comme un compte non-ACTIVE : le proxy refuse la session et balaie le cookie ; `signInAction` renvoie un message explicite (« contacte un responsable ») plutôt qu'une boucle de connexion silencieuse. Le layout de `(app)` et le transport `x-pathname` qui n'existaient que pour cet écran disparaissent avec lui.
- Nouveau chemin de correction : **`setUserBirthDate`** (`modules/admin/actions.ts`), calqué sur `setUserUnit` — `ensureCan("user.manage")` + `assertCanManageTarget` (une secrétaire ne corrige pas un ADMIN/RG) + `withAudit` sous l'action `USER_BIRTHDATE_CHANGED`, dont les métadonnées conservent l'ancienne **et** la nouvelle valeur, sans quoi la trace ne dirait pas ce qui a changé. Monté dans `/admin/utilisateurs/[id]/modifier`, à côté de `UnitEditor`.
- Bornes de plausibilité `MIN_PLAUSIBLE_AGE = 5` (marge sous les Farfadets, 6 ans) et `MAX_PLAUSIBLE_AGE = 110`, appliquées partout puisque tous les chemins d'écriture partagent `birthDateSchema`. Les deux contrôles deviennent des `refine`, évalués à la validation : le `.max(new Date())` précédent figeait « maintenant » au chargement du module et dérivait sur un serveur au long cours.
- `prisma/seed.ts` renseigne désormais une date pour les quatre comptes de démo. Ce n'est pas cosmétique : sans elle, le verrou désormais étanche refuse **tous** les comptes seedés, et l'app devient inutilisable en développement.

**Conséquences** : la date de naissance est posée à la création du compte et n'est modifiable que par un administrateur, avec trace nominative. Il n'existe plus aucun chemin self-service, ni pour l'écrire ni pour la corriger. En contrepartie, une faute de frappe à l'inscription **exige l'intervention d'un administrateur** — c'est le prix assumé de la protection des mineurs, et la raison pour laquelle l'éditeur admin est livré dans le même lot plutôt que renvoyé à plus tard. Deuxième contrepartie, assumée elle aussi : un compte dont la date disparaîtrait (anomalie, script, restauration partielle) est **verrouillé dehors** au lieu d'être invité à se dépanner lui-même ; c'est le comportement voulu sur un champ qui gouverne la protection des mineurs. Vérifié en local : `RSC=200` sans le verrou proxy contre `RSC=307` avec, et une session forgée directement via l'API better-auth pour un compte sans date est refusée sur toutes les pages, cookie balayé.

**Note de portée** : la règle d'âge sous-jacente (attestation parentale *sous 15 ans*, comptes de moins de 15 ans connectables) a été remise en cause le 2026-08-08 — aucun compte connectable sous 15 ans, attestation parentale pour *tout* mineur. Le présent correctif reste valable tel quel, mais ses seuils (`PARENTAL_CONSENT_AGE`, l'auto-attestation du formulaire d'inscription) sont appelés à changer. `MIN_PLAUSIBLE_AGE = 5` reste correct : les fiches de membres existent dès 6 ans, seule la *connexion* est fermée sous 15 ans.

---

## D-024 — Périmètre d'unité : un CHEF est chef de SA branche, pas du groupe

**Contexte** : `can()` n'évaluait que les **rôles**. La branche (`User.unit`) n'y intervenait qu'une fois, pour un cas anecdotique (un JEUNE Pios/Compas peut créer un prêt). Conséquence : un `CHEF` était de facto chef du groupe entier — il pouvait valider une étape, attribuer un badge, lire et écrire les **notes de suivi sensibles** (US-S07) d'un jeune d'une autre branche, et pointer les présences d'une unité qui n'est pas la sienne. Le tableau de bord des présences était pire : l'unité venait de `?unit=` sans aucun contrôle, et le repli `UNITS[0]` ouvrait la première branche à n'importe quel chef. Seule la modération (SAFE-02, `canModerateReport`) bornait réellement par unité, mais la règle était restée locale à son module.

**Choix** :
- **Une primitive, pas une colonne de matrice** : `inUnitScope(user, targetUnit)` dans `src/lib/permissions.ts`, appelée **en plus** de `can()`. Le rôle donne le droit, l'unité en donne l'étendue. ADMIN (superutilisateur) et RESPONSABLE_GROUPE (vue groupe) ne sont pas bornés. `canModerateReport` en devient un cas d'usage (`canModerate(user) && inUnitScope(...)`), corps identique, ses 20 tests inchangés.
- **Fail-closed des deux côtés** : un CHEF sans `unit` n'encadre aucune branche, et une ressource sans unité n'appartient à personne. Le cas inverse — une ressource « de groupe », ex. un événement `unit === null` ouvert à tout l'encadrement — se traite **au site d'appel** (`unit === null || inUnitScope(...)`) : la primitive ne devine pas la sémantique du `null`, qui diffère selon la table.
- **Périmètre volontairement restreint à l'écriture pédagogique et au pointage** (arbitrage du responsable). La **lecture** reste ouverte à tout l'encadrement — `pedago.view`, annuaire, calendrier — parce qu'un groupe scout fonctionne en entraide : préparer un camp inter-branches ou remplacer un chef absent ne doit pas demander un admin. Le planning (`event.manage`) n'est **pas** borné pour la même raison ; c'est un choix, pas un oubli.
- `scopedUnits(user, catalog)` (pendant de `assignableRoles`) dérive la liste des branches accessibles pour filtrer une requête ou un sélecteur, afin qu'aucune page n'ait à tester un rôle en dur — liste complète = non borné, liste vide = aucun périmètre.
- **Sur une action multi-jeunes (`awardBadge`), refus en bloc** dès qu'un jeune sort du périmètre, jamais de filtrage silencieux : sinon l'`AuditLog` dirait « badge attribué » sur un sous-ensemble sans que le chef sache qui a été écarté.
- **`User.unit` reste un champ unique** (arbitrage du responsable) : pas de `unitsJson` multi-branches. Un chef couvrant deux branches se traite par un rôle non borné, pas par le modèle.

**Conséquences** : un chef ne peut plus écrire dans le suivi pédagogique d'un jeune hors de sa branche, ni pointer/consulter le bilan de présences d'une autre unité. Contrepartie directe du choix « `unit` unique » : **tout compte CHEF dont `unit` est `null` ou `ADULTES` perd l'écriture pédagogique**, sans recours autre qu'un administrateur qui renseigne sa branche — à vérifier en base **avant** tout déploiement. Le périmètre s'arrête là où l'arbitrage l'a posé : un chef peut toujours modifier et **supprimer** un événement d'une autre branche (`event.manage` non borné) ; si l'usage montre que c'est de trop, l'extension consiste à ajouter le même couple `can()` + `inUnitScope()` dans `planning/actions.ts`, sans rien changer à la primitive.

**Amendement — le périmètre est étendu aux événements et à leur budget.** Mis en service, l'arbitrage initial (« pédagogie + pointage seulement ») s'est révélé intenable : un chef pouvait toujours modifier, **supprimer** et budgéter les événements des autres branches, ce qui est plus lourd de conséquences que d'écrire une note. Le périmètre couvre désormais toute action portant sur un événement — `createEvent` (branche cible), `updateEvent` (branche actuelle **et** branche cible, sans quoi il suffisait de changer le champ pour transférer l'événement), `deleteEvent`, `setAttendance`, et les cinq actions de `budget-actions.ts` y compris `addEventTicket`.

Ce déplacement a imposé un raffinement de la primitive. `inUnitScope` n'exemptait qu'ADMIN et RG, ce qui suffisait tant que les actions bornées n'appartenaient qu'au CHEF. Or `budget.manage` est partagé avec le **TRÉSORIER**, et `expense.create` avec le responsable matériel, la secrétaire, le RG : les borner aurait cassé la trésorerie, ces rôles n'ayant pas de `unit`. D'où **`canActOnUnit(user, action, targetUnit)`** : on ne borne que si le droit ne vient QUE de rôles rattachés à une branche (`UNIT_BOUND_ROLES = {CHEF}`). Un compte CHEF **et** TRÉSORIER gère donc tous les budgets, tout en restant borné sur `event.manage`, réservé aux chefs. La sémantique « `unit === null` = événement de groupe, ouvert à tous » est nommée une fois dans `modules/planning/event-scope.ts` (`canActOnEvent`, `refuseIfEventOutOfScope`), partagé par le planning et la finance, plutôt que recopiée à chaque garde.

**Ce qui reste délibérément non borné** : toutes les **lectures** (fiche d'événement, liste des réponses, consultation d'un budget, progression d'un jeune) — un groupe scout fonctionne en entraide, et masquer l'information gênerait sans rien protéger. Les **tâches** (`task.manage`) ne le sont pas non plus, faute de branche dans le modèle `Task` : elles sont group-wide par construction. Le suivi pédagogique conserve son garde dédié (`requirePedagoScope`), équivalent ici puisque `pedago.manage` n'appartient qu'au CHEF.

**Conséquences (amendement)** : le formulaire d'événement ne propose plus que les branches du chef, plus « Tout le groupe » ; les boutons Modifier / Supprimer / Pointer disparaissent hors périmètre, la fiche restant lisible. Le risque de régression s'est déplacé sur les rôles transverses : si un jour un rôle rattaché à une branche autre que CHEF apparaît, c'est `UNIT_BOUND_ROLES` qu'il faut mettre à jour — et rien d'autre.

**Amendement — fermeture des chemins de contournement (audit de sécurité).** L'audit du diff a montré que le périmètre était correct là où il était posé, mais contournable par des actions sœurs écrivant sur la même ressource :
- `createExpense` (`finance/actions.ts`) acceptait un `eventId` arbitraire du `FormData` sans contrôle : une note de frais en `PENDING` compte immédiatement dans le budget réel de l'événement (`getEventBudget` agrège tout ce qui n'est pas `REJECTED`), ce qui vidait de sa substance le garde posé sur `addEventTicket`. Le rattachement hors périmètre est désormais **refusé**, et non silencieusement ramené à `null` : retomber sur `null` ferait croire au déclarant que sa dépense est imputée au camp.
- `linkEventToPlace` (`camp/place-actions.ts`) met à jour `Event.campPlaceId` avec le seul `can("event.manage")` — second chemin de modification d'un événement d'une autre branche, borné comme `updateEvent`.
- Le **référentiel d'étapes** (`pedagogy/referential-actions.ts` : `createStep`, `updateStep`, `moveStep`, `archiveStep`) n'était pas borné alors que `ProgressionStep.unit` porte la branche. L'archivage était le plus dommageable : `listSteps` filtre sur `archived: false`, l'étape disparaît de la progression des jeunes concernés et laisse les `StepValidation` déjà posées orphelines. Les **badges** restent volontairement transverses (`Badge.unitsJson`, `[]` = toutes branches).

Non borné après examen : le rattachement d'un **prêt** à un événement (`loan-actions.ts`) et le champ `eventId` d'un **avis de lieu** (`place-actions.ts`) — aucun des deux ne modifie l'événement, le matériel est une ressource de groupe, et `loan.create` appartient aussi au responsable matériel, rôle transverse.

`prisma/seed-branches.ts` refuse désormais de s'exécuter si `NODE_ENV === "production"` : contrairement à `seed.ts` dont le `deleteMany` initial le cantonne de lui-même au développement, il est additif et se serait exécuté sans signal sur une base de production, y créant des comptes ACTIVE dont les mots de passe sont en clair dans un dépôt public.

**Amendement — rattachement familial, pointage et annonces (#83, #99, #112).** Trois écritures échappaient encore au périmètre, toutes reproduites en recette :
- **Rattachement familial** (`family/actions.ts`) : le lien parent ↔ jeune ouvre des droits sur un mineur (progression, inscriptions, messagerie privée). `linkFamily` et `unlinkFamily` passent par `canActOnUnit(actor, "member.family.manage", child.unit)`. La limite porte sur la branche **du jeune** de chaque lien : sur la fiche d'un parent, un chef ne voit le bouton « Retirer » que pour les enfants de sa branche. Secrétaire, RG et ADMIN restent non bornés. S'y ajoutent trois contrôles serveur (SAFE-01, recette du 2026-09-11) : pas de rattachement de soi-même, rôle `PARENT` exigé du parent, rôle `SCOUT` exigé de l'enfant. Un chef pouvait en effet se déclarer parent d'un enfant, puis lui écrire en privé. Le refus vaut pour tous les rôles, y compris dans le cas légitime, courant dans un groupe scout, d'un chef parent d'un jeune du groupe : le rattachement passe alors par un autre gestionnaire (secrétaire ou RG), et le message d'erreur l'indique. Pas de contrôle d'âge : `birthDate` est facultative, et refuser faute de date bloquerait des parents légitimes.
- **Pointage** (`setAttendance`) : l'action vérifiait le droit sur l'événement, jamais que la personne pointée figure sur la feuille. La règle « jeune actif concerné par l'événement » est nommée une fois (`isOnAttendanceSheet`, `planning/audience.ts`), partagée avec `addRegistration`.
- **Annonces** (`createAnnouncement`) : `canPublishAnnouncementTo` (`communication/audience.ts`) ramène l'audience à une branche et appelle `canActOnUnit`. Un chef publie vers **sa** branche, en urgent compris (arbitrage du responsable). « Tout le groupe » et « Tous les parents » n'ont pas de branche : fail-closed pour le chef, ouverts au RG et à l'ADMIN. Le formulaire ne propose que les audiences autorisées.

Aucune de ces gardes ne compare `user.unit` en dur. Le périmètre de l'acteur passe par `canActOnUnit` ; l'appartenance de la personne ciblée passe par `isConcernedByEvent`. Le passage à l'appartenance multiple (#128) ne touchera donc que ces deux fonctions.

**Amendement — les notes de suivi sensibles font exception à la lecture ouverte (#98).** La progression d'un jeune reste lisible par tout l'encadrement et le RG (`pedago.view`), mais les **notes de suivi** (US-S07) ne l'étaient qu'en apparence : la page les chargeait pour tout `pedago.view` et ne les affichait qu'aux chefs de la branche. Elles partaient donc dans le HTML et le payload RSC d'un chef d'une autre branche et du RG, lisibles par « Afficher la source ». Désormais une seule règle, `canReadPedagoNotes(user, jeuneUnit)` (`src/lib/permissions.ts`, alias de `canActOnUnit(user, "pedago.manage", …)`), décide à la fois du chargement et de l'affichage : **chefs de la branche du jeune et ADMIN**. Sans ce droit, `getProgression` ne requête pas les notes et renvoie `notes: null`. **Le RG ne les lit pas** — tranché par défaut (notes sensibles sur des mineurs, comportement déjà affiché), à revoir si le responsable en décide autrement : il suffirait alors d'élargir `canReadPedagoNotes`, sans toucher aux pages.

---

## D-025 — On ne s'inscrit qu'aux événements qui nous concernent

**Contexte** : `rsvpEvent` (US-P04) ne regardait **jamais** `Event.unit`. Ses seuls contrôles étaient : réponse valide, cible = soi ou un enfant rattaché, événement existant, inscriptions ouvertes, date limite non dépassée. N'importe quel compte actif pouvait donc s'inscrire à n'importe quel événement ouvert — un Louveteau de 8 ans au week-end Pionniers. Ce n'était pas une régression : le comportement existait depuis l'origine de l'US.

L'incohérence est devenue visible avec US-P05, qui ajoute le chemin encadré `addRegistration` : celui-ci vérifie `(!event.unit || target.unit === event.unit)`. Un chef ne pouvait donc pas inscrire un jeune hors branche, alors que ce même jeune le pouvait tout seul — **le libre-service était plus permissif que le chemin encadré**.

**Choix** :
- Une règle **pure et sans dépendance**, `isConcernedByEvent(eventUnit, targetUnit)` dans `modules/planning/audience.ts`, partagée par la Server Action (qui refuse) et par la fiche événement (qui n'affiche pas le contrôle). L'écran ne propose jamais une inscription que le serveur rejettera. Testée : c'est de la logique pure, donc dans le périmètre Vitest du projet, contrairement à la règle `WITHDRAWN` qui reste enfouie dans `rsvpEvent`.
- C'est la branche de la **personne inscrite** qui compte, pas celle de qui remplit le formulaire : un parent n'a pas de branche, c'est son **enfant** qui doit être concerné. `enfantsConcernes` filtre donc la liste « Inscrire mes enfants ».
- **Une exception, pour l'encadrant et pour lui seul** : un chef peut s'inscrire à l'événement d'une autre branche. Un chef vient volontiers prêter main-forte sur la sortie d'une autre unité, et il ne pollue pas la feuille de pointage, qui ne liste que les jeunes de l'unité. L'exemption ne vaut **pas** pour un enfant : personne, chef compris, n'inscrit un jeune hors de sa branche.
- Un événement de groupe (`unit === null`) concerne tout le monde, comme partout ailleurs (cf. D-024).

**Conséquences** : un jeune et son parent ne voient plus qu'un message de lecture seule sur les événements des autres branches. Les inscriptions hors branche **déjà en base** ne sont pas nettoyées par ce correctif — il empêche les nouvelles, pas les anciennes. Limite de vérification assumée : le masquage des contrôles a été exercé dans l'application avec trois comptes réels (jeune, parent, chef), mais le refus **serveur** face à un appel forgé n'a pas été reproduit — une Server Action se déclenche par un POST signé difficile à forger hors navigateur. Ce qui est démontré, c'est la fonction pure et son branchement relu.

---

## D-026 — US-CM-04 : plus aucune auto-inscription sous 15 ans

**Contexte** : le formulaire d'inscription demandait une attestation de responsable légal en dessous de 15 ans — mais **c'est l'enfant lui-même qui cochait la case**. Un jeune de 10 ans obtenait donc un compte connectable en s'auto-attestant, et tout le mécanisme de consentement RGPD-02 se contournait d'un clic. Contrairement à l'intuition, aucune règle automatique ne l'en empêchait : `canLogin` a pour défaut `true`, et le seul endroit du code qui le passe à `false` est `createChildAccount`, l'écran admin « Nouveau jeune » (US-CM-01). Un compte né de l'inscription publique était connectable quel que soit l'âge.

**Choix** :
- `MIN_LOGIN_AGE = 15` et `canSelfRegister()` dans `src/lib/legal/age.ts`, source unique déjà partagée par la Server Action et le formulaire. Fail-closed sur date inconnue : la règle ne se contourne pas en vidant le champ.
- Le refus est **sec** et vient **avant** le contrôle de consentement parental, qui est court-circuité. Afficher en plus « il manque l'autorisation parentale » laisserait croire qu'une case cochée débloquerait l'inscription, alors qu'aucune case ne le peut. Le message oriente vers la seule voie possible : « demande à un parent ou à un chef de créer ta fiche ».
- `PARENTAL_CONSENT_AGE` passe de **15 à 18 ans** (amendement RGPD-02 du 2026-08-08) : tout mineur inscrit requiert désormais l'autorisation d'un responsable légal, là où les 15-17 ans n'avaient plus rien à fournir. Numériquement égal à `MAJORITY_AGE`, mais conceptuellement distinct — l'un est une règle de consentement, l'autre la minorité légale — d'où deux constantes maintenues.
- Côté formulaire, le refus s'affiche **dès la saisie de la date** et désactive le bouton, plutôt que de laisser remplir dix champs pour un rejet final.

**Portée volontairement réduite** : la fiche US-CM-04 exige aussi que les 15-17 ans passent par une **invitation** plutôt que par l'auto-inscription. Ce critère dépend d'US-CM-05 (mécanisme d'invitation), qui n'existe pas : l'appliquer maintenant enfermerait dehors tous les 15-17 ans sans fiche. Ce lot livre donc le sous-ensemble déployable — refus sous 15 ans, consentement étendu à 18 — qui ferme la non-conformité **sans bloquer personne**. La fermeture de l'auto-inscription des 15-17 ans viendra avec US-CM-05. Rappel de la fiche : ce lot doit être déployé **avant** US-CM-06, sinon un compte révoqué pourrait se recréer entre les deux déploiements.

**Vérification** : pour la première fois de cette série, le refus **serveur** a été exercé sur un **appel forgé**, en reconstituant l'encodage natif d'une Server Action Next (`$ACTION_REF_1`, `$ACTION_1:0`, `$ACTION_1:1`, `$ACTION_KEY`, extraits du HTML rendu). Un POST direct, interface entièrement contournée, pour un enfant de 10 ans avec **toutes les cases parentales cochées**, reçoit le refus d'âge et ne crée aucun compte (vérifié en base). Un jeune de 16 ans sans autorisation reçoit le refus de consentement — et non le refus d'âge. Ce mode de vérification lève la limite signalée en D-024 et D-025, où seul le masquage des contrôles avait pu être démontré.

---

## D-027 — OSS-01 : licence AGPL-3.0-or-later, copyright personnel

**Contexte** : le dépôt n'avait aucun fichier `LICENSE`. En droit d'auteur, l'absence de licence ne signifie pas « libre » mais **« tous droits réservés »** : aucun autre groupe ne pouvait légalement déployer ni forker Piloti, y compris avec un dépôt public. Bloquant pour l'objectif OSS. La question n'était donc pas *s'il fallait* une licence, mais laquelle — et le choix dépend d'une caractéristique du produit : Piloti est une **application web que des tiers vont héberger**, pas une bibliothèque qu'ils vont importer.

**Choix** : **AGPL-3.0-or-later**, texte verbatim de la FSF dans `LICENSE`, copyright au nom de Mathis Capart.
- **Pourquoi pas MIT** : un prestataire pourrait héberger Piloti en SaaS pour des groupes scouts, garder ses améliorations fermées, et laisser le projet d'origine à maintenir seul. MIT l'autorise explicitement.
- **Pourquoi pas GPL-3.0** : la GPL déclenche ses obligations à la **distribution du binaire**. Héberger un service ne distribue rien — c'est le « SaaS loophole », et il rend la GPL inopérante pour une application web. L'article 13 de l'AGPL le ferme en déclenchant l'obligation dès que des utilisateurs **interagissent avec le logiciel à distance**.
- **Pourquoi pas EUPL-1.2** : candidat sérieux (copyleft réseau, version française juridiquement valide, recommandée par la DINUM), mais mal connue des contributeurs et de l'outillage, pour un bénéfice — la compatibilité institutionnelle — qui n'existera que si la SGDF nationale s'intéresse un jour au projet. L'EUPL étant explicitement compatible avec l'AGPL, commencer par l'AGPL ne ferme pas cette porte.
- **`-or-later` plutôt que `-only`** : bénéficie automatiquement d'une éventuelle AGPL-4.0 sans avoir à recontacter les contributeurs. Recommandation de la FSF.
- **Copyright personnel** plutôt qu'associatif : tant qu'aucune contribution externe n'est fusionnée, l'auteur unique peut relicencier. Le mettre au nom du groupe imposerait un accord formel de l'association pour toute évolution.
- **Compatibilité des dépendances vérifiée** avant le choix : 21 MIT, 4 Apache-2.0, 2 BSD-2-Clause, 1 ISC, 1 MPL-2.0 (`web-push`). Le seul copyleft du lot, MPL-2.0, liste explicitement l'AGPL-3.0 comme *Secondary License* (§3.3). Aucun blocage.
- `LICENSE` reste **strictement verbatim** : le texte interdit lui-même sa modification, et la détection automatique de GitHub compare au texte canonique. Le copyright vit donc dans le `README`, `package.json` et `src/lib/legal/license.ts`, pas dans `LICENSE`.

**Conséquences** :
- **L'article 13 est une obligation de code, pas de fichier.** L'accès au code source de la version déployée doit être offert aux utilisateurs du service. Trois points d'exposition : `AppFooter` (monté dans `(app)/layout.tsx`, donc présent sur **toute** page authentifiée), le footer du groupe `(public)` pour les visiteurs non connectés, et une section dédiée des mentions légales. Une entrée dans le `UserMenu` a été implémentée puis **écartée** : « Code source » détonne dans un menu de compte personnel, et le footer couvre déjà chaque page — la redondance ne rachetait pas l'incohérence sémantique. Le lien est visible **pour tous les rôles, sans condition de permission** : c'est une obligation, pas une fonctionnalité.
- **`AppFooter` corrige au passage un manque antérieur** : un utilisateur connecté n'avait **aucun chemin** vers `/mentions-legales`, `/cgu` ou `/confidentialite`. Ces pages n'étaient liées que depuis le formulaire d'inscription et le footer du groupe `(public)`, inaccessible une fois dans l'app. Le footer porte donc les trois liens légaux en plus du lien source. Contrainte de layout : le `pb-20 md:pb-0` qui dégageait la `BottomNav` (`fixed`, hors flux) a été déplacé de `<main>` vers le conteneur, sans quoi le footer passait sous la barre de navigation mobile.
- `src/lib/legal/license.ts` centralise `SOURCE_URL` et les métadonnées. **Un déploiement qui modifie Piloti doit y pointer son propre dépôt** : le §13 exige l'accès au code *réellement exécuté*, pas à celui d'amont. Un fork qui laisse l'URL d'origine est en violation sans le savoir.
- **La relicence se ferme au premier merge d'une PR externe** sans CLA. Ce n'est pas un problème, mais c'est une porte qui se referme silencieusement — à décider avant, pas après.
- **La licence ne couvre pas les marques.** L'AGPL porte sur le droit d'auteur du code ; « Scouts et Guides de France », « SGDF » et les éléments visuels de l'association nationale restent des marques protégées. Un fork peut réutiliser le code, pas se présenter comme un outil officiel SGDF. Mentionné dans le `README` et les mentions légales.
- `LEGAL_VERSION` passe à `2026-08-22` : le contenu des mentions légales change, et la convention de `src/lib/legal/versions.ts` l'impose. `PRIVACY_VERSION` et `TERMS_VERSION` sont **inchangées** — elles sont figées dans les enregistrements `Consent`, les bumper redemanderait un consentement à tous les utilisateurs sans raison.
- `package.json` déclare `"license": "AGPL-3.0-or-later"`. `"private": true` est **conservé** : ce champ empêche un `npm publish` accidentel et n'a aucun rapport avec l'ouverture du code.

---

## D-028 — RGPD-04 : effacement des messages, sauf ceux visés par un signalement

**Contexte** : l'app annonce « suppression = anonymisation », mais `anonymize.ts` ne touchait pas au texte que la personne avait écrit elle-même — `Message.body`, `DirectMessage.body`, `Report.reason`. Ce sont des champs libres, et c'est exactement là qu'on écrit son identité (« c'est Marie Dupont au 06 12 34 56 78 », une adresse, le prénom d'un enfant). Après effacement, l'auteur s'affichait « Compte supprimé » mais son texte restait mot pour mot, et restait attribuable par le contexte de la conversation. Une demande d'effacement RGPD ne l'effaçait donc pas. Contrairement aux autres résidus — supprimables sans dommage parce qu'ils n'appartenaient qu'à la personne — celui-ci met deux droits en conflit.

**Options écartées** :
- **Ne rien faire et documenter** (comme D-011 pour `PedagogicalNote.content`). Défendable juridiquement si l'intérêt légitime est motivé, mais ici il ne l'est pas : rien ne justifie de conserver un numéro de téléphone écrit dans un salon d'annonces.
- **Supprimer les messages en dur.** Détruit les preuves de modération : un `Report` pointe vers un message, le supprimer vide les dossiers SAFE-02, y compris ceux qui concernent des mineurs. Laisse aussi des trous muets dans le fil des autres participants.
- **Scruber tout, sans exception.** Même perte de preuves de modération, pour un gain nul par rapport à l'option retenue.

**Choix** : effacer le **corps** des messages écrits par la personne — le message lui-même est conservé, son contenu est remplacé par `[Contenu effacé à la demande de son auteur]` — **sauf** les messages visés par un `Report`, conservés intacts.

- Le message n'est pas supprimé : le fil des autres participants garde un trou **explicite** plutôt qu'un message disparu sans explication. Ils perdent tout de même le contenu auquel ils répondaient : c'est le coût irréductible d'un effacement réel, et il est assumé.
- `Message.attachments` est vidé en même temps : ce champ porte des chemins `/uploads`, et laisser une photo jointe en effaçant le texte n'aurait aucun sens — l'image identifie davantage que la phrase.
- **`Report.reason` est conservé sans condition.** C'est par nature une pièce de modération : le motif est la justification du dossier. Le scruber viderait de son sens le signalement qu'il documente.
- L'exception est **motivée par la protection des mineurs**, pas par le confort d'exploitation. C'est ce qui la rend opposable : conserver des données malgré une demande d'effacement suppose un intérêt à faire valoir, et la conservation de preuves de modération concernant des mineurs en est un. Une conservation *non documentée* n'en serait pas un.

**Conséquences** :
- L'exception est calculée sur la table `Report` **au moment de l'anonymisation**. Un signalement créé APRÈS l'effacement d'un compte ne retrouvera pas le contenu déjà remplacé — acceptable : on ne signale pas un message qu'on ne peut plus lire.
- Le filtre est construit en omettant la clause `id` quand aucun message n'est signalé : `notIn: []` n'est pas un no-op fiable selon les versions de Prisma, et une régression silencieuse ici n'effacerait plus rien.
- **Résidu connu, non traité par ce lot** : les fichiers joints restent sur le disque après le vidage de `attachments`. Seul l'avatar est réellement supprimé (`deleteUser`, hors transaction). Supprimer des fichiers depuis `anonymizeUserInTx` mêlerait une opération non transactionnelle à une transaction Prisma — à traiter séparément, du côté appelant.

---

## D-029 — LEGAL-02 : les textes légaux énoncent la règle, pas le parcours qui l'applique

**Contexte** : les CGU et la politique de confidentialité publiées affirmaient encore « pour les mineurs de moins de 15 ans, la création d'un compte est subordonnée à l'autorisation d'un responsable légal » — l'inverse de la règle en vigueur depuis US-CM-04 (D-026) et de l'amendement RGPD-02 du 2026-08-08 (`PARENTAL_CONSENT_AGE` passé de 15 à 18). Ce sont les documents que les utilisateurs acceptent à l'inscription : l'écart n'est pas cosmétique, il rend le consentement recueilli sur une base fausse.

Le critère d'origine du ticket demandait d'écrire « entre 15 et 18 ans, le compte est activé par invitation ». Or US-CM-05 (le mécanisme d'invitation) n'est pas livré : aujourd'hui un jeune de 15 à 17 ans s'inscrit lui-même en déclarant son responsable légal (`register/actions.ts`, `Consent.type = "PARENTAL"`). Publier ce texte aurait remplacé une affirmation fausse par une autre, dans l'autre sens.

**Choix** : les textes légaux décrivent **le droit, jamais le mécanisme d'interface**. On écrit « l'ouverture d'un compte est subordonnée à l'autorisation d'un responsable légal, recueillie et conservée avec la fiche du jeune » — vrai avec l'auto-inscription attestée d'aujourd'hui comme avec l'invitation de demain. Les trois paliers (aucun compte sous 15 ans, autorisation parentale de 15 à 18, inscription libre au-delà) sont sortis dans une section dédiée de chaque document plutôt que noyés dans « Compte utilisateur ».

Le même lot aligne la politique de confidentialité sur D-028 : l'effacement n'y était décrit que comme « anonymisation de l'email », alors qu'il efface aussi le corps des messages, avec l'exception des messages signalés. Une exception de conservation non annoncée dans la politique n'est pas opposable — c'est ce qui la rendait obligatoire ici, pas le confort rédactionnel.

**Conséquences** :
- `PRIVACY_VERSION` et `TERMS_VERSION` passent à `2026-08-23`. Conformément à D-014, **aucun ré-consentement rétroactif** : seuls les consentements postérieurs référencent cette version.
- La livraison de US-CM-05 (invitation) ne devrait **pas** exiger un nouveau bump de `TERMS_VERSION` : le texte reste vrai. Un bump ne redevient nécessaire que si un *droit* change, pas un écran.
- Les placeholders `[À COMPLÉTER : …]` (dénomination du groupe, contact RGPD, hébergeur) restent ouverts — cf. D-014, à remplir avant mise en production.

---


## D-030 — PROD-02 : sauvegarde chiffrée par conteneur jetable, vérifiée par restauration réelle

**Contexte** : aucune sauvegarde n'existait. Une instance SQLite mono-fichier, auto-hébergée sur une machine unique, contenant l'annuaire d'un groupe scout — mineurs inclus — n'est pas déployable en v1.0 dans cet état. La CI protège déjà une restauration (garde-fou P3018, qui vérifie que l'historique de migrations est rejouable sur base vierge) qu'on n'avait pas les moyens d'exécuter.

**Options écartées** :
- **`Copy-Item` du fichier `.db`.** Un SQLite copié pendant qu'une transaction est en cours donne une archive corrompue de façon intermittente — et on ne l'apprend qu'à la restauration, c'est-à-dire trop tard. Écarté sans hésitation.
- **`docker compose stop app` avant la copie.** Cohérent, mais impose une coupure de service à chaque sauvegarde, donc décourage de sauvegarder souvent. `VACUUM INTO` donne la même cohérence sans arrêter l'application.
- **Installer sqlite3/openssl sur l'hôte.** Crée une dépendance hôte invisible : le jour d'une réinstallation après incident, le script ne tourne plus, exactement quand il compte.

**Choix** : `scripts/backup.ps1`, côté hôte comme `deploy.ps1` (D-018), s'appuyant sur un conteneur Alpine jetable pour tout l'outillage.

- **Cohérence** : `VACUUM INTO` produit un instantané transactionnel pendant que l'app écrit.
- **Chiffrement** : AES-256 (openssl, PBKDF2, 200 000 itérations) appliqué *dans le tube*, avant écriture — le `.db` en clair n'existe jamais hors du conteneur. La passphrase passe par `docker run -e NOM` sans valeur, forme qui la reprend du shell appelant sans l'inscrire dans la configuration du conteneur (`docker inspect` la révélerait).
- **Restauration vérifiée** : `-Verify` redéchiffre, réextrait et contrôle (`PRAGMA integrity_check`, comptage `User`/`AuditLog`) l'archive tout juste écrite. C'est l'étape habituellement sautée et la seule qui distingue une sauvegarde d'un fichier opaque.
- **Rotation après succès seulement** : on ne supprime jamais une ancienne archive avant qu'une nouvelle ait été écrite *et* vérifiée.
- La restauration écrit dans un **dossier**, jamais directement dans le volume de prod : réinjecter les données reste un acte humain délibéré, jamais l'effet de bord d'une commande de lecture.

**Conséquences** :
- **La sauvegarde reste locale tant que `PILOTI_BACKUP_REMOTE` n'est pas définie.** En l'état elle protège d'une migration ratée ou d'une fausse manœuvre, pas d'un vol, d'un incendie ni d'un rançongiciel — les trois scénarios pour lesquels on sauvegarde vraiment. Le « off-site » de PROD-02 n'est donc pas encore satisfait ; la destination est une décision d'exploitation, pas de code.
- **Perdre `BACKUP_PASSPHRASE` rend toutes les archives définitivement illisibles.** Elle doit vivre hors de la machine sauvegardée.
- Le script n'est pas encore planifié ni appelé par `deploy.ps1` avant `migrate deploy` : la sauvegarde pré-déploiement relève de PROD-03 (procédure de mise à jour et rollback).
- Convention d'encodage des `.ps1` du repo : **UTF-8 avec BOM et CRLF**, comme `deploy.ps1`. Sans BOM, PowerShell 5.1 lit le fichier en ANSI et les accents cassent l'analyse. Les scripts shell embarqués sont transmis au conteneur en base64 après normalisation en LF : PowerShell découpe un argument natif contenant des sauts de ligne, et `busybox sh` refuse une fin de ligne Windows.

**Amendement 2026-08-23 — chiffrement `age` à clé publique, en remplacement d'`openssl enc`** :

Le choix initial (`openssl enc -aes-256-cbc -pbkdf2 -iter 200000`) assurait la confidentialité mais **pas l'authenticité** : CBC n'a pas de MAC, une archive modifiée n'est pas détectée comme falsifiée. `openssl enc` ne gère pas non plus les modes AEAD (il n'écrit ni ne vérifie le tag GCM) : la lacune n'était pas corrigeable par un réglage. Tant que les archives dorment sur la machine, la confidentialité suffit ; dès qu'elles partent hors-site — c'est-à-dire l'objectif même de PROD-02 — la destination devient un endroit où un tiers peut écrire, et l'intégrité devient le vrai sujet.

Remplacé par `age` (ChaCha20-Poly1305), disponible dans `alpine:3.21`. Deux conséquences, dont la seconde n'était pas recherchée au départ et pèse plus lourd que la première :

- **Chiffrement authentifié** : une archive altérée est rejetée au déchiffrement, jamais restaurée à moitié.
- **Chiffrement à clé publique** : `age -p` (passphrase) exige un terminal et échoue dans un conteneur non interactif — vérifié, pas supposé. On utilise donc une paire de clés. L'hôte ne détient que la clé publique (`BACKUP_AGE_RECIPIENT`) : il produit des sauvegardes qu'il ne peut pas relire. Une machine compromise ou chiffrée par un rançongiciel n'ouvre pas l'historique — ce qu'aucune passphrase stockée sur cette même machine n'aurait permis.

**Contrepartie assumée** : `-Verify` et la restauration exigent la clé privée (`BACKUP_AGE_IDENTITY`), donc la sauvegarde quotidienne planifiée tourne **sans vérification**. Le régime d'exploitation devient : sauvegarde quotidienne sans clé privée sur l'hôte, vérification périodique à la main avec la clé montée le temps de l'opération. Le script refuse `-Verify` sans clé **avant** de sauvegarder, pour ne jamais laisser croire qu'une archive a été contrôlée, et rejette une valeur `AGE-SECRET-KEY-…` posée par erreur dans `BACKUP_AGE_RECIPIENT` — l'erreur mettrait la clé privée exactement sur la machine dont on cherche à se protéger.

Testé sur staging : sauvegarde avec la seule clé publique, refus de `-Verify` sans clé privée, vérification complète avec clé, restauration, rejet d'une archive dont un octet a été modifié, rejet d'une clé privée en `RECIPIENT`.

---

## D-031 — L'éditeur du site n'est pas le groupe local : `ORG_NAME` et `ORG_GROUP` sont distincts

**Contexte** : les trois pages légales, écrites lors de LEGAL-02/CONF-01 (D-029), supposaient que l'éditeur du site *était* le groupe local — « ce site est édité par le groupe local X, association affiliée à l'association nationale des Scouts et Guides de France ». Deux erreurs superposées.

D'abord une erreur de fait : les Scouts et Guides de France sont **une seule association déclarée** (SIREN 775 682 024, siège 21-37 rue de Stalingrad, 94110 Arcueil), dotée d'une personnalité morale unique. Un groupe local n'est pas une « association affiliée » : ce n'est pas une association du tout. Il ne peut donc être ni éditeur au sens de la LCEN, ni responsable de traitement au sens du RGPD — ces rôles supposent une personne, physique ou morale.

Ensuite une erreur de modèle : la première instance déployée tourne sur le domaine personnel de son développeur, auto-hébergée chez lui, sous son copyright. L'éditeur y est une **personne physique**, distincte du groupe desservi. Une variable unique ne pouvait pas porter les deux rôles ; renseigner le nom de l'éditeur dans `ORG_NAME` produisait littéralement « le groupe local Mathis Capart, association affiliée… ».

**Choix** : séparer les deux rôles.

- `ORG_NAME` — **l'éditeur** au sens LCEN : qui publie l'instance et, dans la politique de confidentialité, qui détermine les finalités et les moyens du traitement.
- `ORG_GROUP` — **le groupe desservi** : l'usage auquel l'instance est destinée, nommé dans les CGU.
- Les coordonnées de l'association nationale (nom, forme juridique, SIREN, siège) sont **en dur** dans `organization.ts` : elles sont identiques pour tout déploiement SGDF, donc ce n'est pas de la configuration.
- Les mentions légales énoncent désormais explicitement que le groupe local n'est pas une association distincte **et** que l'association nationale n'est pas l'éditeur du site. Sans cette phrase, un lecteur pourrait croire que le national engage sa responsabilité sur une instance qu'il n'a ni validée ni hébergée.

**Conséquences** :
- Un déploiement où l'éditeur *est* l'association (par exemple une instance portée par le national) renseigne simplement la même valeur dans les deux variables. Le modèle couvre les deux cas sans code conditionnel.
- `ORG_GROUP` est **obligatoire** au même titre que les cinq autres (`${VAR:?}`) : sans elle, les CGU ne nomment plus le groupe auquel l'outil est réservé.
- **Le responsable de traitement est désormais nommément l'éditeur.** Ce n'est pas une formalité : c'est la personne vers qui se tournent les familles pour l'accès, la rectification et l'effacement des données de leurs enfants, et celle à qui la CNIL s'adresse. Le rôle doit être assumé en connaissance de cause, pas hérité d'un défaut de rédaction. ORG-02 (désignation d'un référent/DPO) devient d'autant plus pertinent.

---

## D-032 — RGPD-09 : le propriétaire d'un lieu valide, mais son silence ne détruit rien

**Contexte** : la fiche d'un lieu de camp stocke `ownerName`, `ownerPhone`, `ownerEmail` — les données personnelles d'un **tiers** qui n'utilise pas l'application. Tout le dispositif RGPD de Piloti (consentement à l'inscription, effacement du compte, anonymisation) suppose une personne qui a un compte. Le propriétaire d'une prairie n'en a pas et ne peut pas en avoir : il ne peut ni consentir par les voies habituelles, ni se connecter pour demander l'effacement. Il n'était par ailleurs informé de rien, son numéro était visible par six rôles, et l'effacer supposait de supprimer le lieu entier.

**Options écartées** :
- **Information seule (art. 14) sans validation.** C'est ce que le RGPD exige au minimum pour une collecte indirecte, et c'était le critère d'origine du ticket. Écarté à la demande explicite : on veut que le propriétaire ait la main, pas seulement l'information.
- **Consentement strict, avec purge après N jours sans réponse.** Le plus protecteur en théorie, mais il fait dépendre la conservation d'un email qui peut finir en indésirables : une boîte morte détruirait le contact d'un propriétaire fidèle. Il supposerait en outre une tâche planifiée fiable (PROD-08, non commencé) — sans elle, la purge ne tourne jamais et la promesse n'est pas tenue.
- **Restreindre `place.view` en bloc.** Excessif : le trésorier a de bonnes raisons de consulter un lieu pour le budget d'un camp. C'est le **champ** qu'il faut protéger, pas la ressource.

**Choix** : base légale = **intérêt légitime** (organiser un camp), et la validation du propriétaire vient s'y **ajouter comme garantie interne**, non comme base légale.

- Statut `ownerConsentStatus` : `PENDING` → contact stocké mais **invisible dans l'app** ; `GRANTED` → visible pour `CHEF` et `RG` ; `REFUSED` → les trois champs sont vidés dans la même transaction que l'enregistrement de la décision.
- Le silence ne détruit rien et n'expose rien. C'est ce qui rend le dispositif tenable sans tâche planifiée.
- Nouvelle permission **`place.owner_contact.view`** (`CHEF`, `RG`), distincte de `place.view` (six rôles) : minimisation au niveau du champ. Le bloc et les boutons « Appeler / Email » sont masqués, pas seulement inertes — cf. la règle d'UI du projet.
- Lien public porteur d'un jeton (`/proprietaire/<jeton>`), même principe que `calendarToken` : URL non devinable, sans session, invalidée dès la décision prise. Une relance émet un nouveau jeton, ce qui neutralise l'ancien lien.
- Page générique `/information-tiers` pour les propriétaires dont on n'a que le téléphone.

**Conséquences** :
- **Les lieux existants passent tous en `PENDING`** : leur contact devient invisible tant que le propriétaire n'a pas été sollicité. Choix conservateur et réversible — un bouton « Envoyer la demande » relance depuis la fiche.
- L'email est envoyé **hors transaction**, à dessein : un envoi est un effet de bord irréversible, il n'a rien à faire dans un `withAudit()`, et son échec ne doit pas annuler la création du lieu. `sendEmail` dégrade proprement si Resend n'est pas configuré ; le contact reste alors simplement en attente.
- **Limite connue** : `AuditLog.userId` est obligatoire et pointe vers un `User`. La décision du propriétaire ne peut donc pas lui être imputée. L'entrée est attribuée au chef créateur du lieu, avec `metadata.actor = "OWNER_VIA_TOKEN"` qui dit la vérité. Le correctif propre — `userId` nullable, ou un acteur système — touche le socle d'audit et déborde ce lot. Si le créateur a été supprimé, la mise à jour se fait sans entrée d'audit : refuser un effacement RGPD faute de savoir à qui imputer la ligne serait une inversion des priorités.
- La politique de confidentialité gagne une section « Personnes extérieures au groupe » ; `PRIVACY_VERSION` passe à `2026-08-24`.

**Amendement 2026-08-24 — revue de sécurité de l'envoi** :

Le lot transformait un champ stocké passif (`CampPlace.ownerEmail`) en **destinataire d'un envoi réel**, sans que cette bascule s'accompagne des contrôles correspondants. Cinq correctifs.

- **`ownerEmail` n'était validé nulle part côté serveur** — le `type="email"` du formulaire est purement client. N'importe quel `CHEF` pouvait donc faire émettre un message vers une adresse arbitraire, avec un sujet contenant du texte qu'il contrôle : l'application devenait un relais. Validation Zod (`src/modules/camp/types.ts`), appliquée à la création **et** à la modification — sans quoi la modification serait le chemin de contournement — plus un dernier verrou juste avant l'envoi.
- **Sujet non filtré** : un sujet est un en-tête, les retours à la ligne y sont structurants. Neutralisation des caractères de contrôle par leur code plutôt que par une classe d'échappements, et longueur bornée.
- **Aucun anti-rejeu sur la relance** : le bouton permettait d'inonder une boîte mail d'un clic répété. Délai minimal de 15 minutes. Le destinataire n'étant pas utilisateur, il n'a aucun moyen de se désabonner de nos envois — l'auto-limitation est la seule protection dont il dispose.
- **Le nom du propriétaire ne part plus dans le corps du message.** Sur une faute de frappe du chef, saluer la personne par son nom divulguait son identité à un inconnu. Le lien, lui, n'expose les données qu'à qui détient le jeton — comportement voulu.
- **La lecture par jeton a été sortie du fichier `"use server"`.** Tout export d'un tel fichier devient un endpoint réseau appelable avec des arguments arbitraires ; cette lecture n'étant appelée que depuis un composant serveur, l'exposer était une surface offerte pour rien.

La relance est par ailleurs gardée par `place.owner_contact.view` plutôt que `.erase` : on ne sollicite pas une personne dont on n'a pas à connaître les coordonnées. `parseOwnerEmail` est couvert par des tests — un contrôle de sécurité non testé se dégrade en silence.

**Amendement 2026-08-25 — contenu générique, confirmation serveur, expiration du lien** :

Trois défauts trouvés après coup, dont deux qu'aucune relecture n'aurait attrapés.

- **Le mail contenait du texte rédigé par un utilisateur.** La validation de l'adresse traitait le canal, pas la charge utile : `placeName` est un champ libre, et partait dans le sujet comme dans le corps. Un lieu nommé « URGENT : votre colis est bloqué » produisait un hameçonnage parfait, signé du domaine du groupe et accompagné d'un lien légitime. Le message est désormais **entièrement générique** — seul le nom du groupe, issu de l'environnement, y varie. Les paramètres correspondants ont été retirés de la signature : la fuite est impossible par construction, pas interdite par convention.
- **Le jeton n'est plus consommé à la décision.** Il l'était, jusqu'à ce que les captures d'écran montrent « lien expiré » dans la seconde suivant le clic : une Server Action re-rend toujours la route courante, donc le serveur ne retrouvait plus rien. Un état local côté client ne pouvait pas survivre à ce re-rendu — la solution devait être serveur. Le jeton survit, et la page cesse d'exposer quoi que ce soit : ni coordonnées, ni nom de lieu. Le lien devient une preuve consultable de la décision, avec sa date.
- **Le lien expire à 90 jours** (`OWNER_CONSENT_LINK_TTL_DAYS`). L'entropie du jeton (256 bits) le rend inattaquable ; c'est la **durée d'exposition** qui constitue le risque — email transféré, journal d'accès conservé, historique d'un poste partagé. Rien n'est détruit à l'échéance : seul le lien cesse de fonctionner, la fiche reste en attente donc invisible, et le chef en émet un nouveau d'un clic. Le contrôle vit dans la lecture **et** dans l'action de décision, celle-ci étant appelable sans passer par la page. Une date d'émission absente vaut périmée : le défaut ferme.

Deux bugs de typographie corrigés au passage, invisibles à la lecture du source : JSX supprime l'espace après `</strong>` quand le texte se poursuit à la ligne suivante, ce qui produisait « invisiblesdans » et « viennent-elles ?Elles ». Le motif à risque subsiste ailleurs dans `(public)` — à traiter séparément.


**Amendement 2026-08-25 — PROD-02 complété : hors-site et automatisation** :

Les deux exigences restées ouvertes sont livrées, et le ticket est clos.

- **Hors-site** : `PILOTI_BACKUP_REMOTE` pointe vers un dossier iCloud Drive, donc répliqué hors de la machine. Ce choix n'est possible que parce que l'archive est chiffrée **et authentifiée** : la destination n'a besoin d'être ni de confiance — Apple ne peut pas lire l'archive — ni protégée en écriture, une altération étant rejetée à la restauration. C'est ce qui rend le « off-site » atteignable sans monter d'infrastructure.
- **Automatisation** : `scripts/register-backup-task.ps1` enregistre une tâche Windows quotidienne. `StartWhenAvailable` est actif — si la machine dormait à l'heure dite, la sauvegarde se rattrape au réveil plutôt que d'être sautée.

**La tâche tourne sans la clé privée**, donc sans `-Verify`. Ce n'est pas une omission : c'est ce qui donne son sens au chiffrement à clé publique. L'hôte fabrique des archives qu'il ne peut pas relire, et un rançongiciel qui l'atteint n'ouvre pas l'historique. La vérification reste un geste manuel et périodique, clé montée le temps de l'opération.

La tâche relit le `.env.production` du répertoire de **déploiement** à chaque exécution : changer de clé ou de destination ne demande pas de la réenregistrer.

Elle journalise chaque passage dans `piloti-backups/journal-<env>.log`, succès comme échec. Ce détail compte autant que la sauvegarde : une tâche planifiée qui cesse de fonctionner ne prévient personne, et c'est la panne la plus dangereuse — on continue de se croire protégé. Une ligne datée par jour rend le silence détectable.

**Résidu connu** : la clé privée reste sur la machine sauvegardée tant que son propriétaire ne l'a pas déplacée. Tant qu'elle y est, la protection contre un rançongiciel est théorique — l'attaquant obtient la base ET de quoi déchiffrer les archives, y compris celles répliquées hors-site.

**Amendement 2026-09-21 — l'accord vaut pour une personne, pas pour une fiche (#97)** :

L'accord `GRANTED` survivait à toute modification du contact. Un chef qui remplaçait le propriétaire par une autre personne la faisait apparaître aussitôt comme ayant consenti ; un contact effacé puis ressaisi héritait de l'accord précédent ; un contact qui avait refusé pouvait être ressaisi à l'identique.

- **Email ou téléphone modifié** → retour à `PENDING`, **nouveau jeton**, contact masqué, nouvelle demande si un email existe. Ce sont eux qui désignent la personne jointe. Le jeton est renouvelé même si l'accord était déjà en attente : l'ancien lien montrerait sinon le nouveau contact à l'ancien destinataire.
- **Nom seul modifié** → statut inchangé. Corriger une faute de frappe ne justifie pas de solliciter à nouveau le propriétaire.
- **Contact vidé** (bouton d'effacement ou formulaire) → `PENDING` **sans jeton** : plus de contact, plus de lien.
- **Ressaisie après un refus : avertissement, pas interdiction.** Le refus vide les champs. Reconnaître ensuite la même personne supposerait de conserver une empreinte de ses coordonnées, par exemple un hachage de l'email. On s'y refuse : une empreinte d'email reste une donnée personnelle, facile à retrouver par dictionnaire, et la garder contredirait l'effacement demandé. Le formulaire affiche donc « Le précédent contact a refusé le JJ/MM. N'enregistrez pas à nouveau ses coordonnées. », et toute nouvelle saisie repasse en `PENDING` avec un nouveau jeton. Si c'est la même personne, elle reçoit une nouvelle demande et peut refuser de nouveau. Aucun contact n'est jamais affiché sans son accord.
- La transition est une fonction pure (`nextOwnerConsent`, `src/modules/camp/owner-consent.ts`), testée. Chaque retour en attente est tracé par `PLACE_OWNER_CONSENT_RESET` (statut précédent et motif, jamais les coordonnées), dans la même transaction que la modification.

**Résidu connu** : les fiches déjà modifiées avant ce correctif peuvent porter un `GRANTED` donné par une autre personne. Rien ne permet de les distinguer après coup. Elles se corrigent à la prochaine modification de l'email ou du téléphone, ou en effaçant le contact (la relance est refusée sur un accord `GRANTED`).

**Amendement 2026-09-21 — le formulaire ne montre pas le contact en attente, et la demande est limitée par adresse (#136, #137)** :

Deux défauts laissés par #97.

- **Le formulaire « Modifier le lieu » pré-remplissait le contact en attente** (#136), alors que la fiche le masque. Sans accord `GRANTED`, les trois valeurs ne sont plus transmises au navigateur — ni en props, ni donc dans le payload RSC. Le formulaire affiche « Un contact est enregistré, en attente de l'accord du propriétaire » et propose **conserver** (par défaut) ou **remplacer**. Ne pas pré-remplir ne suffisait pas : `updatePlace` enregistre ce qu'il reçoit, et des champs vides auraient effacé le contact à la moindre modification du lieu. Le choix passe donc par un champ explicite, `ownerContact` (`keep` | `replace`), validé par Zod et **obligatoire** en modification. `keep` n'écrit aucune colonne de contact : ni le statut ni le jeton ne bougent. `replace` reprend #97. Des champs vides ne valent jamais « conserver ».
- **La demande pouvait partir en boucle** (#137). Seule la relance respectait le délai de 15 minutes. La modification renvoyait une demande à chaque changement de téléphone, et la création en envoyait une par lieu. La règle vit désormais dans une fonction pure testée (`isOwnerConsentRequestTooSoon`, `owner-consent.ts`). Création, modification et relance l'appliquent toutes. Elle vaut **par adresse, tous lieux confondus** : appliquée par lieu, la création en série la contournerait. Envoi différé : le contact reste `PENDING`, et le chef voit « Une demande a déjà été envoyée récemment à cette adresse ». Il peut relancer plus tard. Si l'email n'a pas changé (correction du téléphone), le jeton **n'est pas renouvelé**. Sinon, le lien que le propriétaire vient de recevoir cesserait de fonctionner, et aucun autre ne lui parviendrait avant la relance. C'est le même destinataire, et la page lit le contact à jour à partir du jeton. Si l'accord avait déjà été donné, le lien qui a servi à le donner redevient actif tant qu'il n'a pas expiré, et le propriétaire peut accepter ou refuser le contact corrigé. Le délai d'expiration n'est pas repoussé : il court toujours depuis la date où le lien a été émis. Si l'email a changé, un nouveau jeton est émis comme le prévoit #97, sans être envoyé : l'ancien lien montrerait sinon le nouveau contact à l'ancien destinataire.
- **Pas de nouvelle colonne.** La trace d'une demande est `ownerConsentRequestedAt`, la date d'émission du jeton, lue sur tous les lieux qui portent l'adresse. Un envoi différé émet quand même un jeton, et il compte donc comme une demande. Cette approximation est conservatrice : en éditant sans cesse, on repousse l'envoi, on ne le multiplie pas (hormis le résidu ci-dessous). La lecture se fait dans la transaction qui pose le jeton, pour que deux enregistrements simultanés ne passent pas ensemble. La relance lit hors transaction, comme avant.
- L'audit indique si l'envoi a été différé (`ownerConsentRequestDeferred` sur `PLACE_CREATED`, `requestDeferred` sur `PLACE_OWNER_CONSENT_RESET`). Il ne contient jamais l'adresse.

**Hors périmètre** : l'admin, qui n'a pas `place.owner_contact.view`, voit toujours le contact pré-rempli dans le formulaire quand l'accord est `GRANTED`. Le comportement est conservé en attendant une décision.

**Résidu connu** : la règle repose sur l'adresse que porte **aujourd'hui** chaque fiche. Si un chef alterne deux **emails** sur une même fiche (x → y → x), l'envoi vers x n'est plus visible une fois la fiche passée à y, et x peut recevoir une deuxième demande avant la fin des 15 minutes. Même effet en vidant le contact puis en ressaisissant x (x → vide → x), par le formulaire ou par le bouton d'effacement : sans contact, la fiche perd son jeton et sa date de demande, donc toute trace de l'envoi. Il faut deux enregistrements par envoi, et chacun laisse un `PLACE_OWNER_CONSENT_RESET` dans l'audit. Pour fermer ce trou, il faudrait garder une trace des adresses sollicitées, c'est-à-dire une empreinte, ce qu'on s'interdit (amendement #97). La seule autre option serait de limiter aussi par fiche, mais cela différerait la correction légitime d'une faute de frappe dans l'email.

**Amendement 2026-09-22 — un formulaire resté ouvert ne ressuscite plus un contact effacé ou refusé (#151)** :

`updatePlace` lisait l'état du contact au moment de l'enregistrement, sans savoir sur quel état le formulaire avait été ouvert. Scénario : un chef ouvre « Modifier le lieu » sur un contact `GRANTED` (mode « remplacer », champs pré-remplis). Pendant ce temps, le RG efface le contact à la demande du propriétaire, ou le propriétaire refuse par son lien. Le chef enregistre pour changer la capacité, et les anciennes coordonnées sont réécrites avec un nouveau jeton. Un email repart alors vers la personne qui venait de demander l'effacement. C'est contraire au principe ci-dessus : un refus ou un effacement est définitif pour ces coordonnées.

- **Empreinte du contact dans le formulaire.** La page de modification calcule `ownerContactFingerprint` (`src/modules/camp/owner-consent.ts`), un HMAC-SHA256 du statut, des trois coordonnées et de la date de décision. La clé est `BETTER_AUTH_SECRET`. Le formulaire la renvoie dans `ownerContactVersion`. En mode « remplacer », `updatePlace` la recalcule sur la ligne actuelle : si elle est absente, l'enregistrement est refusé (« Formulaire invalide. ») ; si elle diffère, le chef voit « Le contact du propriétaire a changé entre-temps. Rechargez la page. ». Le jeton n'entre pas dans l'empreinte : une relance ne change pas la personne jointe. La date de décision y entre : sans elle, deux refus successifs (fiche vide dans les deux cas) seraient indiscernables.
- **Pourquoi un HMAC et pas un simple hachage ni `updatedAt`.** Un hachage sans clé recalculable à partir d'une adresse devinée ferait sortir le contact en attente vers le navigateur, ce que #136 interdit. `updatedAt` bloquerait aussi une modification concurrente en mode « conserver », que ce correctif ne doit pas gêner. L'empreinte n'est **jamais stockée** : elle ne contredit pas l'interdiction de garder une trace des contacts refusés (amendement #97).
- **Écriture conditionnelle dans la transaction.** L'empreinte prouve que le formulaire a vu l'état lu par l'action. Il reste à garantir que cet état tient jusqu'à l'écriture, et le géocodage s'intercale entre les deux. L'écriture est donc un `updateMany` filtré sur les colonnes de contact lues (`ownerContactUnchanged`). Si `count === 0`, la transaction est annulée, audit compris. En mode « conserver », aucune colonne de contact n'est écrite et aucun filtre n'est posé.
- **Actions sœurs.** La même garde s'applique à toutes les écritures sur le contact : `erasePlaceOwnerContact` n'efface que le contact affiché (un contact remplacé entre-temps appartient peut-être à une autre personne) ; `submitOwnerDecision` ne décide que si la fiche porte encore **ce** jeton en `PENDING`, sinon un accord ou un refus s'appliquerait au nouveau contact ; `resendOwnerConsentRequest` ne remplace le jeton que si l'email, le statut et le jeton lus sont inchangés, sinon le lien du nouveau contact partirait vers l'ancienne adresse. La création n'est pas concernée : il n'y a pas d'état antérieur.
- **Données existantes** : l'empreinte se calcule à partir des colonnes existantes, donc aucune migration n'est nécessaire. Un formulaire ouvert avant le déploiement n'envoie pas d'empreinte. En « remplacer », il est refusé avec « Formulaire invalide. » : il suffit de recharger la page.

**Résidu connu** : la page publique du propriétaire n'envoie pas d'empreinte. Si le chef corrige le téléphone sans changer l'email pendant que la page est ouverte, et qu'une demande est déjà partie vers cette adresse il y a moins de 15 minutes, l'envoi est différé et le jeton conservé (amendement #137). Le propriétaire accepte alors un contact dont il a vu l'ancienne version. Le correctif serait la même empreinte sur la page publique, et il sort du périmètre de #151.

## D-033 — RGPD-05 : un compte refusé est anonymisé après 30 jours, et l'anonymisation expurge l'audit

**Contexte** : refuser une inscription passait le compte en `REJECTED` sans rien effacer (#124). Nom, email, date de naissance, IP et navigateur du consentement restaient en base sans finalité ni durée, parfois pour des mineurs de 15 à 17 ans. Le compte n'apparaissait dans aucune liste, et seule une URL tapée à la main permettait de le supprimer. Par ailleurs, l'anonymisation d'un compte laissait des données personnelles en clair dans `AuditLog.metadata` (#94) : la date de naissance avant et après correction (`USER_BIRTHDATE_CHANGED`) et le motif de refus (`USER_REJECTED`).

**Options écartées** :
- **Anonymiser dès le refus.** C'est l'option la plus simple, mais elle efface le motif que la personne lit à sa tentative de connexion, et elle ne laisse aucun délai pour un recours ou pour corriger un refus par erreur.
- **90 jours.** Aucun besoin identifié ne justifie une fenêtre aussi longue.
- **Liste noire des clés d'audit à expurger** (`from`, `to`, `reason`). Chaque nouvelle action qui écrirait une donnée personnelle sous un autre nom passerait au travers sans que personne s'en aperçoive.

**Choix** :
- `User.rejectedAt` date le refus. Un compte refusé depuis **30 jours** est anonymisé par le scheduler interne (`src/lib/scheduler.ts`) avec `anonymizeUserInTx`. L'`AuditLog` `USER_DELETED` porte `trigger: "retention"`. Aucun utilisateur système n'existe, donc l'auteur de l'entrée est le compte lui-même.
- `/admin/utilisateurs` ajoute un filtre « Refusés », avec la date d'anonymisation prévue et un bouton « Supprimer maintenant ». `/confidentialite` indique la durée.
- `anonymizeUserInTx` repasse, dans la même transaction, sur les entrées d'audit qui référencent la personne. Il ne garde que les clés d'une **liste blanche** (identifiants et valeurs structurelles), puis marque l'entrée `redacted: true`. L'entrée elle-même (action, date, auteur) est conservée : la trace « date corrigée par X le J » suffit comme preuve.

**Conséquences** :
- Le scheduler tourne dans le process Node : la purge a lieu au premier passage après un redémarrage. Si l'app reste arrêtée, la durée de 30 jours est dépassée d'autant.
- **Au déploiement**, la migration remplit `rejectedAt` avec `updatedAt` pour les refus existants. Un compte refusé il y a plus de 30 jours est donc anonymisé au premier passage, sans délai de grâce. C'est voulu : ces données n'avaient déjà plus de raison d'être conservées.
- Un compte refusé ne sort de `REJECTED` que par l'effacement. `suspendUser` n'accepte qu'un compte `ACTIVE`, et `reactivateUser` qu'un compte `SUSPENDED`. Sans ces verrous, le passage « Suspendre » puis « Réactiver » faisait entrer un inscrit refusé sans `user.approve`, et le soustrayait à la purge.
- Toute nouvelle clé de `metadata` d'audit dont la valeur est une **chaîne** non personnelle doit être ajoutée à la liste blanche, sinon elle disparaît à l'anonymisation. Le défaut est donc protecteur. Les nombres et les booléens sont toujours conservés : montants, quantités, présences et exonérations relèvent de l'historique comptable et n'identifient personne.
- **Limite connue** : seules les entrées d'audit dont une valeur de premier niveau vaut l'id de la personne sont expurgées. Un texte libre qui la nomme sans porter son id (note d'incident, `Equipment.notes`…) n'est pas nettoyé, dans la continuité des résidus déjà consignés en D-011.
- `deleteUser` refuse un compte déjà `DELETED` : un second effacement réécrirait l'audit et ferait disparaître la mention de la purge automatique.
- Les actions continuent d'écrire des données personnelles brutes dans l'audit tant que la personne existe. Ne plus les écrire du tout est une piste distincte, non traitée ici.

## D-034 — #92 : la preuve d'un message signalé est une copie prise au signalement

**Contexte** : l'auteur d'un message de salon signalé pouvait le modifier puis le supprimer (suppression en dur). La modération perdait alors le contenu, et le signalement devenait intraitable : la page n'affichait « Résoudre » et « Rejeter » que si le message existait encore. `editMessage` et `deleteMessage` échappaient en outre à `withAudit()`.

**Options écartées** :
- **Bloquer la modification et la suppression d'un message signalé.** Le message offensant resterait visible des jeunes jusqu'au traitement. Laisser l'auteur le retirer réduit le mal fait.
- **Suppression logique.** Inutile une fois la copie en place.

**Choix** (modèle Discord, décision du 2026-09-18 sur l'issue) :
- `Report.targetSnapshot` (JSON `{ body, authorId }`) est rempli par `reportMessage`, pour les salons comme pour les messages privés. L'auteur est un id, jamais un nom : le nom se résout à la lecture, pour que l'anonymisation s'applique.
- L'auteur n'est jamais bloqué. `editMessage` et `deleteMessage` passent par `withAudit()` (`MESSAGE_EDITED` avec l'ancien texte, `MESSAGE_DELETED` avec le texte supprimé). Agir sur le message d'un autre exige `can(user, "message.manage_any")`, réservé à l'ADMIN.
- La file de modération affiche la copie et l'état actuel (« Modifié depuis le signalement » / « Supprimé depuis le signalement » — amendé par #150 : l'ADMIN peut aussi supprimer). « Résoudre » et « Rejeter » restent disponibles quand la cible a disparu. L'exclusion de l'auteur (#91) lit l'auteur dans la copie.

**Conséquences** :
- `anonymizeUserInTx` ne touche pas `Report` : la copie survit à l'effacement de l'auteur, comme les messages signalés (D-028). L'ancien texte présent dans l'audit, lui, est expurgé (clé `authorId`, cf. D-033).
- **Limite acceptée** : un message modifié ou supprimé **avant** tout signalement n'est tracé que dans le journal d'audit.
- Les signalements antérieurs n'ont pas de copie. Ils s'affichent comme avant, à partir du message actuel s'il existe encore (sauf auteur indéterminable, cf. amendement #150).

**Amendement #150 (2026-09-22)** — quand l'auteur d'un signalement est indéterminable (pas de copie ou copie illisible, message disparu), l'auteur mis en cause pouvait revoir et rejeter le signalement.
- Fail-closed : seuls l'ADMIN et le RG voient et traitent un tel signalement (`canModerateReport`). La file (`listReports`) et le compteur du tableau de bord appliquent désormais exactement la règle des actions.
- Pas de migration de remplissage : aucun signalement n'existe encore en production, il n'y a pas d'historique sans copie à rattraper. Le fail-closed est donc une défense en profondeur : depuis D-034, `reportMessage` prend toujours la copie, un auteur indéterminable ne vient plus que d'une copie illisible ou d'une base de dev ancienne.
- Un compte RG + CHEF n'est plus borné à son unité dans la file (`isGroupWideModerator`), comme il ne l'était déjà pas dans les actions ni les notifications.
- **Limite acceptée** : un RG auteur d'un message au signalement sans copie exploitable voit ce signalement. L'ADMIN aussi, par construction.

## D-035 — #147 : limite anti-bruteforce en mémoire, dans les hooks better-auth

**Contexte** : le limiteur intégré de better-auth ne s'applique qu'aux requêtes HTTP (`/api/auth/*`). La doc le dit : « Server-side requests made using `auth.api` are not affected by rate limiting ». Or la connexion, l'inscription, « mot de passe oublié » et la réinitialisation passent par des Server Actions qui appellent `auth.api.*`. Reproduit : 10 échecs de connexion puis une connexion réussie par le formulaire, et 10 emails de réinitialisation en rafale. En prod, ce limiteur voyait de plus une seule IP pour tout le groupe : Traefik réécrit `X-Forwarded-For` avec l'IP du conteneur cloudflared.

**Options écartées** :
- **Compteur en base (`rateLimit.storage: "database"` ou table dédiée).** Chaque tentative ferait une écriture SQLite. Une attaque deviendrait un ralentissement de toute l'application, dont la base n'accepte qu'un écrivain à la fois. Une seule instance tourne : la mémoire suffit.
- **fail2ban ou limite au niveau de Traefik.** Aucun des deux ne connaît l'issue d'une connexion (échec ou succès) ni l'email visé. Traefik garde sa limite large par IP (`middlewares.yml`), contre l'abus de volume.
- **Contrôle dans chaque Server Action.** Quatre points à tenir alignés, et la route HTTP resterait couverte par une autre règle. Les hooks better-auth s'exécutent pour le routeur HTTP **et** pour `auth.api.*` (`dispatchAuthEndpoint`) : un seul point couvre les deux chemins.
- **Faire passer les Server Actions par `auth.handler(new Request(...))`.** Le limiteur intégré s'appliquerait, mais le plugin `nextCookies` ne pose plus le cookie sur ce chemin. Et la clé reste IP + route : aucune limite par email.

**Choix** :
- `rate-limiter-flexible`, `RateLimiterMemory`, branché dans `hooks.before` / `hooks.after` de `src/lib/auth.ts`. Logique dans `src/lib/auth-rate-limit.ts`, testée par Vitest. Les compteurs suivent le modèle « Login endpoint protection » de la librairie :
  - connexion : 5 échecs consécutifs par email + IP en 15 min, remis à zéro par une connexion réussie ; 30 échecs par IP en 1 h. Le point est consommé **avant** la vérification du mot de passe, puis rendu si ce n'était pas un échec : sinon des requêtes simultanées passeraient toutes le contrôle (vérifié : 10 requêtes parallèles, 5 essais réels) ;
  - mot de passe oublié : 3 demandes par email ciblé en 1 h, et 10 par IP en 1 h, toutes adresses confondues ;
  - inscription : 5 par IP en 1 h ;
  - réinitialisation : 10 par IP en 15 min.
- Dépassement : `APIError` 429 (code `RATE_LIMITED`), message français identique que le compte existe ou non.
- Connexion bloquée : le formulaire propose « Réinitialiser mon mot de passe ». Le titulaire du compte est prévenu (notification `SECURITY_ALERT`, forcée : email, push et in-app quelles que soient ses préférences) quand une série d'échecs atteint le seuil. Au plus une alerte par compte et par heure, pour qu'un attaquant qui change d'IP n'inonde pas sa boîte. L'alerte part sans être attendue par la réponse : une réponse plus lente quand le compte existe trahirait son existence.
- IP lue dans `Cf-Connecting-Ip`, posé par l'edge Cloudflare, seul point d'entrée en prod. `advanced.ipAddress.ipAddressHeaders: ["cf-connecting-ip"]` pour que le limiteur intégré voie aussi la vraie IP.
- Limiteurs rangés dans `globalThis`, **aussi en prod** : Next peut charger le module dans plusieurs bundles, qui doivent partager les mêmes compteurs.

**Conséquences** :
- Aucun verrouillage définitif : chaque compteur expire à la fin de sa fenêtre. Un attaquant depuis une autre IP ne bloque pas la connexion du titulaire (clé email + IP). Il peut en revanche rendre « mot de passe oublié » indisponible pour une adresse aussi longtemps qu'il renouvelle 3 demandes par heure : c'est le prix d'une limite par adresse contre l'inondation d'emails. Chaque fenêtre expire, mais l'attaquant peut la relancer. Recours : un ADMIN change le mot de passe du compte (`changeUserPassword`).
- Les compteurs repartent de zéro au redémarrage de l'application. Limite acceptée.
- Une IP partagée (wifi d'un local ou d'un camp) partage le compteur par IP, d'où les seuils larges par IP.
- Passer à plusieurs instances imposerait un stockage partagé (`RateLimiterRedis`…) : la même API, une autre classe.

**Amendement (#153)** :
- **Changement de mot de passe** : 5 mots de passe actuels erronés par compte en 15 min (remis à zéro par un changement réussi) et 30 par IP en 1 h. Sans limite, une session volée servait d'oracle pour retrouver le mot de passe en clair. Exception au « point unique » des hooks : leur `before` tourne avant `sensitiveSessionMiddleware`, sans session résolue, donc sans le compte à qui imputer l'échec. `changeOwnPassword` (`src/app/(app)/compte/actions.ts`), seul appelant (l'appel HTTP est refusé), encadre donc `auth.api.changePassword` avec `enforcePasswordChangeLimit` / `recordPasswordChangeOutcome`.
- **`/verify-password` désactivée** (`disabledPaths`) : better-auth l'expose en HTTP à toute session et répond « mot de passe faux », le même oracle. L'application ne l'utilise pas.
- **Compteurs par IP consommés en premier, et une requête refusée ne coûte que sur le compteur qui refuse** : la consommation s'arrête au premier refus, donc une IP bloquée n'entame plus le quota d'une adresse ciblée et ne crée plus de clé par email ; les points déjà pris par la requête refusée sont rendus, donc un compte bloqué qui insiste n'épuise pas le compteur de son IP (wifi partagé).
- **Clés par email hachées (SHA-256)** : sur le chemin HTTP, l'email vient du corps brut, non validé, et peut être arbitrairement long (vérifié : better-auth accepte un email de 200 000 caractères). Le condensat borne la clé sans confondre deux adresses, contrairement à une troncature.
- **Au seuil du changement de mot de passe, la session qui fait le dernier essai est fermée et le titulaire prévenu** (choix produit validé le 2026-09-22). Cinq mots de passe actuels faux sur un compte en 15 min, toutes sessions confondues, sont un signal fort de session volée : refuser ne suffit pas, l'attaquant garderait ses droits. La session est supprimée dans la même transaction que son audit (`USER_SESSION_REVOKED`), son cookie est effacé (nom exact de better-auth, préfixe `__Secure-` compris en https), puis redirection vers `/login?locked=1`. Le titulaire reçoit une `SECURITY_ALERT` forcée, au plus une par heure et par compte, envoyée après la réponse (`after()`). Les autres sessions du compte restent ouvertes, pour épargner le titulaire connecté ailleurs. Conséquence acceptée : si une session volée fait 4 essais et que le titulaire se trompe au 5e, c'est la session du titulaire qui est fermée. L'alerte le prévient alors, et il peut réinitialiser son mot de passe, ce qui ferme toutes les autres sessions. Une autre session qui essaie pendant le blocage est refusée sans être fermée. La fenêtre étant fixe (15 min), une session volée qui s'arrête à 4 échecs par fenêtre n'atteint jamais le seuil : son débit est borné (environ 384 essais par jour), mais elle agirait en silence. D'où un second compteur par compte, sur 24 h, qui **ne bloque jamais** : au 10e échec en 24 h, le titulaire reçoit une `SECURITY_ALERT` « essais répétés » (au plus une par 24 h), sans fermeture de session (choix produit validé le 2026-09-22). Un changement réussi remet ce compteur à zéro. Risques acceptés : un titulaire qui se trompe 10 fois en 24 h reçoit une alerte pour rien ; et cette fenêtre est fixe, comptée depuis le premier échec, donc un attaquant qui s'arrête à 9 échecs par fenêtre de 24 h passe encore en silence, avec un débit résiduel d'environ 9 essais par jour.

**Amendement (#155)** : les hooks couvrant aussi `auth.api.*`, la limite frappait les scripts de jeu de données. `prisma/seed.ts` et `prisma/seed-branches.ts` créaient leurs comptes par `auth.api.signUpEmail`, dans un seul processus et sans en-tête : au-delà de 5 comptes, tout tombait sur la clé IP `unknown` et `db:seed`, `db:reset` et le déploiement du staging échouaient. Ces comptes ne sont pas des inscriptions publiques. Ils sont désormais créés par `prisma/seed-account.ts`, qui reprend le chemin de l'endpoint d'inscription (`password.hash`, `internalAdapter.createUser`, `linkAccount`) sans passer par ses hooks. Écartés : une variable d'environnement ou un en-tête qui désactiverait la limite, activable en prod ; une IP fictive par compte, qui simule un client au lieu de dire ce qu'est l'appel. La limite des inscriptions reste entière pour `/register` et `/api/auth/sign-up/email`.

## D-036 — #121 : trop-perçu confirmé, paiement annulé plutôt que compensé

**Contexte** : un paiement supérieur au reste dû était accepté sans alerte. Le « Reste » d'une campagne se calculait globalement (`attendu − encaissé`), si bien qu'un trop-perçu chez un jeune masquait ce que devaient les autres. Aucune saisie ne pouvait être corrigée, ni sur une cotisation ni sur un événement.

**Options écartées** :
- **Refuser tout trop-perçu.** Un parent peut régler deux enfants d'un seul chèque : le refus bloquerait un cas réel.
- **Paiement négatif de régularisation.** L'historique devient une suite d'écritures qui s'annulent, difficile à relire pour un trésorier bénévole.
- **Table `EventPayment` pour le détail des encaissements d'événement.** Cela impose une migration et une reprise des cumuls existants, pour un besoin que la correction du cumul couvre.

**Choix** :
- Le reste, le trop-perçu et le pourcentage se calculent **jeune par jeune**, puis se somment (`summarizeCollection`, `src/modules/finance/collection.ts`). Le pourcentage est plafonné à 100 %, et le trop-perçu s'affiche à part.
- Un paiement au-delà du reste dû est **refusé côté serveur tant qu'il n'est pas confirmé** : l'action renvoie `overpaymentCents`, et l'interface propose « Confirmer le trop-perçu de X € ».
- **Cotisation** : annulation logique d'un `CampaignPayment` (`cancelledAt`, `cancelledById`, `cancelReason`), avec motif obligatoire et audit `CAMPAIGN_PAYMENT_CANCELLED`. Le paiement reste visible, barré, dans l'historique du jeune.
- **Événement** : `EventRegistration` ne garde qu'un cumul (`paidCents`). On corrige donc ce cumul, avec motif obligatoire et audit `EVENT_PAYMENT_CORRECTED`, qui garde l'ancienne valeur.

**Conséquences** :
- Toute lecture de `CampaignPayment` qui somme des montants doit filtrer `cancelledAt: null` (détail et liste des campagnes, relances, tableau de bord).
- Le bouton « Paiement » disparaît d'une ligne soldée. Pour corriger, on annule le paiement fautif, puis on ressaisit le bon montant.
- Côté événement, le détail des encaissements n'existe que dans l'audit. Si ce détail devient nécessaire à l'écran, il faudra la table écartée ci-dessus.

## D-037 — le texte d'un message de salon modifié ou supprimé reste dans le journal d'audit

**Contexte** : depuis #92, `editMessage` et `deleteMessage` (`src/modules/communication/actions.ts`) recopient le texte d'origine dans `AuditLog.metadata` (`previousBody`, `body`), pour tous les messages de salon, signalés ou non. La revue avant promotion vers `main` a relevé deux effets : le RG, qui a `audit.view`, lit dans `/admin/audit` le texte de salons qui lui sont fermés, et un message supprimé par son auteur reste lisible dans le journal.

**Option écartée** : ne tracer que les identifiants (`messageId`, `channelId`, `authorId`). La copie du signalement (D-034) suffit comme preuve pour un message signalé, mais un message problématique supprimé **avant** tout signalement ne laisserait alors aucune trace.

**Choix** : on garde le texte dans l'audit, au titre de la modération et de la protection des mineurs. Le RG et l'ADMIN, qui lisent le journal, sont les responsables du groupe : qu'ils voient le texte d'un salon restreint est accepté.

**Conséquences** :
- La politique de confidentialité le dit (`PRIVACY_VERSION` 2026-09-22) : supprimer un message le retire des salons, pas du journal.
- À l'anonymisation de l'auteur, `previousBody` et `body` sont retirés par `redactAuditMetadata` (liste blanche, #94).
- ~~Aucune durée de conservation n'est fixée pour ces textes : le journal d'audit n'est jamais purgé. Suivi dans #163.~~

**Amendement (2026-09-23, #163)** : le texte (`previousBody`, `body`) est retiré des lignes `MESSAGE_EDITED` / `MESSAGE_DELETED` de plus d'**1 an** par le planificateur. La ligne reste (qui, quoi, quand) et porte `redacted: true`. Durée fixe, non configurable : elle laisse le temps d'un signalement tardif sur une année scoute. Détail dans D-040.

## D-038 — migration de données : emails mis en minuscules, audit sans acteur humain

**Contexte** : avant #149, `updateUserAccount` enregistrait l'email saisi par l'admin tel quel. better-auth cherche `email.toLowerCase()` et SQLite compare en tenant compte de la casse : un compte dont l'email contient une majuscule ne peut plus se connecter ni réinitialiser son mot de passe. La saisie est désormais normalisée, mais des comptes déjà en prod peuvent être touchés.

**Choix** : une migration SQL (`20260923120000_lowercase_user_email`) met ces emails en minuscules au démarrage. Elle écrit d'abord une ligne `AuditLog` `USER_EMAIL_LOWERCASED` par compte modifié, avec le même filtre, pour respecter l'invariant « aucune mutation sans trace ». Faute d'acteur humain, `userId` est le compte lui-même. L'adresse n'est pas recopiée dans `metadata`.

**Option écartée** : laisser les admins réenregistrer chaque fiche. Cela suppose de connaître les comptes touchés, et le titulaire reste bloqué d'ici là.

**Conséquences** :
- Deux comptes qui ne diffèrent que par la casse ne sont **pas** modifiés : l'index unique ferait échouer la migration et donc le démarrage de la prod. Ils restent à traiter à la main (requête de contrôle en tête du fichier SQL).
- `lower()` de SQLite ne traite que l'ASCII, contrairement à `toLowerCase()`. C'est sans effet ici : la validation Zod refuse déjà les adresses non ASCII.

## D-039 — #111 : une seule audience d'annonce, sans les comptes sans connexion

**Contexte** : une annonce d'unité notifiait les parents des jeunes, mais la page `/annonces` ne la leur montrait pas (visibilité comparée à `user.unit`, vide pour un parent). Le compteur « N/M lu » comptait au numérateur des lecteurs hors audience (encadrement d'autres unités, qui voit tout) et au dénominateur des comptes qui ne peuvent pas lire (enfants gérés, `canLogin: false`).

**Choix** (décision du 2026-09-23) :
- Une seule fonction pure, `audienceUserIds` (`src/modules/communication/audience.ts`), sert aux destinataires, à la relance, à la visibilité, au marquage « lu », au compteur et à la liste des lecteurs. Pour une unité : ses membres et les parents actifs rattachés à ses jeunes.
- Un compte sans connexion n'est jamais destinataire, quelle que soit l'audience. Il reste compté comme jeune pour inclure son parent, qui reçoit l'annonce à sa place.
- Le compteur affiche un seul total (jeunes, parents et encadrement de l'unité, auteur exclu), sans séparer jeunes et parents.
- Gérer l'annonce d'un autre (lecteurs, relance, suppression, statistiques) exige `can(user, "announcement.manage_any")`, réservé à l'ADMIN, sur le modèle de `message.manage_any` (D-034). L'auteur gère les siennes.

**Conséquences** :
- Un parent dont le compte n'est pas actif n'est plus notifié.
- `markAnnouncementsRead` ignore les annonces hors audience : un chef qui ouvre `/annonces` ne se compte plus comme lecteur des autres unités. Les anciennes lectures hors audience restent en base, mais le compteur les filtre.

## D-040 — #163 : durée de conservation du journal d'audit, réglable par instance

**Contexte** : le journal d'audit n'était jamais purgé (RGPD art. 5-1-e) et `/confidentialite` n'en donnait pas la durée (art. 13-2-a). Il contient en outre, depuis #92, le texte des messages de salon modifiés ou supprimés (D-037).

**Choix** (décision du 2026-09-23) :
- **Texte des messages** : retiré après 1 an (`MESSAGE_TEXT_RETENTION_YEARS`, `src/lib/audit-retention.ts`), durée fixe.
- **Journal entier** : supprimé après `AUDIT_RETENTION_YEARS` années. C'est une **variable d'environnement**, 10 par défaut (historique comptable). Elle accepte un entier de 1 à 100 ; toute autre valeur empêche le démarrage (`src/instrumentation.ts`). Le minimum de 1 garantit que le journal n'est jamais purgé avant le texte des messages.
- Les deux purges tournent dans le planificateur (`src/modules/admin/audit-purge.ts`), par lots de 500 sur `createdAt` (indexé). Chaque lot est une transaction `withAudit` qui écrit une ligne récapitulative (`AUDIT_MESSAGE_TEXT_REDACTED` ou `AUDIT_LOG_PURGED` : nombre de lignes, date seuil).
- Frontière : une ligne créée **strictement avant** `maintenant − N ans` (années calendaires, UTC) est expirée. Une ligne qui a exactement l'âge limite attend le passage suivant (6 h plus tard).
- `/confidentialite` lit la durée de l'instance au rendu (page déjà `force-dynamic`), jamais une valeur codée en dur.

**Option écartée** : un réglage en base, modifiable depuis l'admin. Aucun mécanisme de réglage d'instance n'existe en base. L'identité légale de l'instance vit déjà dans l'environnement (`ORG_*`, cf. `organization.ts`) et la durée de conservation est de même nature : une décision du responsable de traitement, pas une opération courante.

**Conséquences** :
- Pas d'acteur système (limite connue, cf. D-032) : la ligne récapitulative est attribuée au plus ancien ADMIN actif, avec `metadata.actor = "SCHEDULER"`. Sans ADMIN actif, aucune purge n'a lieu (pas de mutation sans trace).
- Les lignes récapitulatives sont elles-mêmes purgées au bout de la même durée.
- Modifier `AUDIT_RETENTION_YEARS` modifie le texte publié de `/confidentialite` : à faire avec le référent RGPD.

## D-041 — #143 : droit à l'image dans la politique de confidentialité

**Contexte** : Piloti enregistre l'autorisation de droit à l'image des jeunes (US-C08, `Consent` de type `IMAGE_RIGHTS`), mais `/confidentialite` n'en disait rien (RGPD art. 13).

**Choix** (décision du 2026-09-23) :
- « Autorisé » (`OUI`) couvre la communication interne (Piloti, annonces aux familles) **et** les publications externes (site du groupe, réseaux sociaux, presse locale, supports SGDF). « Usage interne uniquement » (`RESTREINT_INTERNE`) couvre la seule communication interne. « Refusé » (`NON`) exclut toute diffusion. La page tire ses libellés de `IMAGE_RIGHTS_LABEL`, comme le formulaire.
- Au retrait : plus aucune nouvelle diffusion, et les photos déjà publiées sont retirées des supports numériques que le groupe maîtrise (site, réseaux sociaux).
- Base légale : consentement (art. 6-1-a), retirable aussi simplement qu'il est donné (art. 7-3). L'accord comme le retrait sont enregistrés par le RG ou la secrétaire sur la fiche du jeune (`member.image_rights.manage`), à la demande de la famille.
- Sans réponse enregistrée (« Non renseigné »), le jeune est réputé ne pas avoir donné son autorisation.

**Conséquences** :
- `PRIVACY_VERSION` passe à `2026-09-23` pour #143 et #163 ensemble. Aucun ré-consentement (D-014).
- `IMAGE_RIGHTS_VERSION` ne change pas : le formulaire sur lequel les autorisations ont été recueillies est inchangé.
- Piloti ne fait qu'enregistrer la réponse : rien n'empêche techniquement de publier la photo d'un jeune dans une annonce ou un salon. Le respect du statut repose sur les encadrants, qui le voient sur la fiche.
- Une famille ne peut pas modifier l'autorisation elle-même dans Piloti : elle passe par le RG, la secrétaire ou le référent RGPD. Un parent qui est aussi chef voit le statut de son enfant (`member.view`) sans pouvoir le modifier.

## D-042 — #173 : le responsable de groupe écrit sur tout le groupe (amende US-32)

**Contexte** : depuis US-32, le RG (`RESPONSABLE_GROUPE`) était « en lecture seule sur tout », à quelques dérogations près (droit à l'image, rattachement familial, modération, annonces, annulation d'étape). Il ne pouvait ni corriger une donnée ni remplacer un chef, un trésorier, un responsable matériel ou une secrétaire absents.

**Choix** (décision du 2026-09-24) :
- Le RG reçoit les mutations de la matrice : l'union des droits de CHEF, TRÉSORIER, RESPONSABLE_MATERIEL et SECRÉTAIRE, plus `announcement.manage_any` et `message.manage_any`, **à l'exception du pédagogique** (voir plus bas). Il est ajouté **action par action** dans `PERMISSIONS` (`src/lib/permissions.ts`), sans court-circuit dans `can()` : la matrice reste lisible ligne à ligne et extensible (#165).
- Périmètre : tout le groupe. `inUnitScope` et `canActOnUnit` ne le bornaient déjà pas ; un RG également CHEF garde le périmètre du groupe sur ses droits de RG, modération comprise (#150).
- Lui restent fermés : `admin.access` (zone technique) et l'attribution des rôles ADMIN et RG (`canAssignRole`). Via `user.manage`, il est traité comme la SECRÉTAIRE : il ne modifie ni ne suspend un compte ADMIN ou RG, le sien compris.
- **Mot de passe et suppression d'un compte** (précisé par le responsable le 2026-09-24) : réservés à l'ADMIN, pour le RG **comme pour la SECRÉTAIRE**, via deux actions dédiées (`user.password.set`, `user.delete`) séparées de `user.manage`. Définir le mot de passe d'autrui permet de se connecter à sa place, et la suppression (anonymisation) est irréversible. Conséquence : une inscription refusée ne se supprime plus immédiatement que par l'ADMIN ; sinon, elle attend la purge automatique.
- **Pédagogique** (précisé par le responsable le 2026-09-24) : le suivi des jeunes reste aux chefs de branche. Le RG n'a ni `pedago.manage` (proposer ou confirmer une étape, attribuer un badge, objectifs) ni `pedago.referential` (référentiel d'étapes, catalogue de badges). Il garde la lecture (`pedago.view`) et l'annulation d'une étape confirmée (`pedago.validation.cancel`, #100). Un RG **également CHEF** n'a le pédagogique que sur sa propre branche, comme un chef : quand un droit ne vient que du rôle CHEF, `canActOnUnit` borne à la branche du compte sans l'exemption de groupe d'`inUnitScope`. Avant #173, un RG+CHEF gérait la pédagogie de toutes les branches.
- **Notes de suivi sensibles (US-S07)** : #98 est maintenu, le RG ne les lit ni ne les écrit. `canReadPedagoNotes` (même borne que `pedago.manage`) décide aussi de l'écriture (`addNote`, `deleteNote`). Un RG aussi CHEF les lit comme un chef, sur sa branche.
- **Notes de frais** : le RG ne valide, ne refuse ni ne rembourse sa propre note, même s'il est aussi trésorier (`canReviewExpense`, règle de #103 étendue au RG). Le cas du trésorier seul reste ouvert (#103).
- Contrôles ad hoc « ADMIN » : ouverts au RG quand ils relèvent de la gestion du groupe (modifier ou archiver le lieu d'un autre, `canManagePlace` ; épingler un message et clore le sondage d'un autre, nouvelle action `channel.moderate` pour CHEF et RG ; supprimer le message d'un autre dans l'interface). Le RG **supprime** le message d'un autre mais ne le **modifie** pas (précisé par le responsable le 2026-09-24) : réécrire les mots de quelqu'un n'est pas de la modération. La modification passe par une action dédiée, `message.edit_any`, réservée à l'ADMIN ; `message.manage_any` ne couvre plus que la suppression. Agir sur le message d'un autre exige en plus l'accès au salon : le RG n'a pas le passe-droit de salon de l'ADMIN. Restent à l'ADMIN ceux qui relèvent de la technique ou de la protection des mineurs : accès à tous les salons, écriture dans un salon archivé, passe-droit de messagerie privée (SAFE-01).

**Conséquences** :
- **Notifications** (précisé par le responsable le 2026-09-24) : le RG est prévenu de ce qu'il peut traiter. Les destinataires d'une nouvelle note de frais ou d'un ticket de caisse, et ceux d'un prêt en retard, ne sont plus une liste de rôles écrite en dur mais dérivés de la matrice : `can(u, "expense.manage")` et `can(u, "loan.return.validate")`. Une future évolution des droits met ainsi à jour les destinataires. Il recevait déjà les signalements de modération. Les chefs de la branche restent seuls prévenus d'une étape à confirmer (le pédagogique n'est pas à lui). Aucune notification n'existe aujourd'hui, pour personne, sur un don proposé, un incident signalé ou une inscription en attente.
- Les boutons signalés « à tort » pour le compte `rg` dans #109 (prêts, stock, NFC) deviennent légitimes.
- Le RG n'a aucune action propre : il emprunte les Server Actions existantes, qui tracent par `withAudit()` avec lui comme acteur. Exceptions préexistantes, communes à tous les rôles : épingler un message et clore un sondage ne sont pas tracés (volume de messagerie, cf. `communication/actions.ts`).

## D-043 — Versions des images Docker épinglées dans le `.env`

**Contexte** : les versions des images étaient écrites en dur, et de façon flottante pour Node (`node:22-alpine` dans le `Dockerfile`, `traefik:v3.6` et `cloudflare/cloudflared:2025.4.0` dans les trois fichiers compose). Un rebuild pouvait changer d'image sans commit, et monter une version imposait de modifier jusqu'à cinq endroits. cloudflared avait ainsi dix-sept mois de retard.

**Choix** (2026-09-24) :
- Trois variables, `NODE_IMAGE_TAG`, `TRAEFIK_IMAGE_TAG` et `CLOUDFLARED_IMAGE_TAG`, lues par `docker-compose.yml`, `docker-compose.staging.yml` et `docker-compose.dev.yml`. Node passe par un `ARG` du `Dockerfile`, transmis par `build.args`.
- Versions **exactes** (`22.23.3-alpine3.24`, `v3.7.13`, `2026.9.3`) : un rebuild redonne la même image.
- Variables **obligatoires** (`${VAR:?…}`, comme `BETTER_AUTH_SECRET`), sans valeur par défaut dans les compose : le `.env` est la seule source de vérité, et un oubli arrête `docker compose` avant tout build. Les valeurs de référence vivent dans `.env.example`.

**Conséquences** :
- Chaque `.env.production` et `.env.staging` des répertoires de déploiement doit recevoir les trois lignes avant le prochain `deploy.ps1`, sinon le déploiement s'arrête (sans rien casser).
- Monter une image = changer une ligne dans le `.env` de l'environnement, puis redéployer. Mettre aussi à jour `.env.example` pour que le dépôt reflète la version de référence.
- Le `ARG` du `Dockerfile` garde un défaut, utile seulement pour un `docker build` lancé à la main.
- `scripts/backup.ps1` utilise encore `alpine:3.21` en dur (image outil, hors compose).

## D-044 — #128 : l'âge ne restreint plus les rôles attribuables (abandonne la règle de #122)

**Contexte** : #122 (PR #126) réservait le seul rôle Jeune aux mineurs (`assignableRolesForBirthDate`, seuil de 18 ans). Un compagnon de 17 ans ne pouvait donc pas être chef, alors qu'en groupe SGDF un compagnon encadre souvent une autre unité (#128). L'issue proposait d'abaisser le seuil à 15 ans.

**Choix** (décision du responsable, étape 1 de #128) : aucun paramètre d'âge sur les rôles. Un ADMIN ou un RG attribue n'importe quel rôle à n'importe quel compte, mineur compris : un chef reste un chef, même mineur. `assignableRolesForBirthDate` est supprimée, avec les contrôles de `approveUser`, `setUserRoles` et `setUserBirthDate` et les filtres de l'interface (`RolesEditor`, `ApproveDialog`). Seuls les verrous indépendants de l'âge restent : `canAssignRole` (ADMIN et RG réservés à l'ADMIN) et `user.manage`.

**Conséquences** :
- Les protections liées à l'âge ne changent pas : aucune connexion sous 15 ans (`canEnableLogin`, `MIN_LOGIN_AGE`), règles de messagerie privée (`dm-policy.ts`), consentement parental, comptes enfants. Un compte de moins de 15 ans peut porter un rôle d'encadrement, mais ne peut pas se connecter.
- Un chef mineur hérite des droits du rôle CHEF, notamment la messagerie privée avec les jeunes de son unité dans les limites de `dm-policy.ts`. Comme le signale #128, ce point reste à examiner avant de livrer.
- Corriger une date de naissance n'impose plus de retirer d'abord les rôles d'encadrement.

## D-045 — #128 : le périmètre d'un chef est la table `UnitLead`, pas `User.unit`

**Contexte** : le périmètre d'unité (`inUnitScope`, `canActOnUnit`) comparait `user.unit === targetUnit`. Un compagnon, membre des Compagnons et chef chez les Louveteaux, ne pouvait pas être représenté, ni un chef de deux unités. L'issue proposait une table `UserUnit` (membre / encadrant).

**Choix** (option E, décision du responsable, étape 2 de #128) :
- `User.unit` reste l'unité d'**appartenance**, unique. Une table `UnitLead (userId, unit)` porte les unités **encadrées**. Pas de table `UserUnit`.
- Le périmètre d'un CHEF = ses `UnitLead`, chargées dans `ledUnits` par `getCurrentUser()`. Fail-closed : un CHEF sans `UnitLead` n'encadre rien, même avec une `unit`. ADMIN et RG restent non bornés. Les rôles restent globaux, sans paramètre d'âge (D-044).
- Les autres rôles (secrétaire, trésorier…) gardent dans `inUnitScope` leur périmètre d'avant : leur unité d'appartenance. Il ne sert qu'au bilan des présences (`member.view`), qui relève d'une étape suivante. Décision validée par Mathis : dette connue, voir ROLES-06 (`TODO(ROLES-06)` dans `inUnitScope`).
- La migration `20261007163359_unit_lead` donne à chaque compte non anonymisé qui porte CHEF et une unité `UnitLead(unit)` : les chefs actuels gardent exactement leurs droits.
- Un seul point d'écriture, `writeLeadUnits` (`src/modules/admin/actions.ts`), verrouillé par `src/lib/unit-lead-writes.test.ts`. L'anonymisation est la seule exception, et elle ne fait que supprimer.
- Cohérence avec le rôle (`leadUnitsForRoles`) : retirer CHEF supprime les `UnitLead`, et attribuer CHEF à un compte sans `UnitLead` lui fait encadrer son unité. L'approbation repart de zéro : le chef encadre l'unité choisie dans le dialogue. `setUserUnit` ne touche jamais au périmètre. `setUserLeadUnits` définit les unités encadrées d'un CHEF (audit `USER_LEAD_UNITS_CHANGED`).

**Conséquences** :
- Changer l'unité d'un chef (`setUserUnit`) ne déplace plus son périmètre. Tant qu'aucun écran n'appelle `setUserLeadUnits`, le recours est d'enregistrer ses rôles sans CHEF puis avec : il encadre alors sa nouvelle unité.
- Restent sur `User.unit`, à migrer dans les étapes suivantes : `dm-policy` (chef de son unité), le routage des notifications de modération (`selectReportRecipients`), les audiences d'annonces et de salons, le tableau de bord, l'iCal et les présences. Pour un chef dont `UnitLead` = `unit` (tous les chefs repris), rien ne change.

**Amendement (étape 3 de #128)** : « chef de cette unité » passe par `ledUnits` partout où une décision d'accès comparait encore `User.unit` pour un CHEF.
- Messagerie privée (SAFE-01, `dm-policy`) : un jeune de 15 à 17 ans peut échanger en privé avec un CHEF qui **encadre** son unité d'appartenance, qu'il en soit membre ou non. La règle « pas de DM entre jeunes de 15 à 17 ans » passe avant : un compagnon mineur chef des Louveteaux n'écrit pas en privé à un Louveteau mineur.
- Modération : un CHEF est notifié des signalements des unités qu'il encadre et sa file les liste (`concernedUnit` parmi `ledUnits`, liste vide = rien).
- Pédagogie : la demande de 2e validation va aux CHEF qui encadrent l'unité du jeune, plus aux chefs qui en sont seulement membres.
- `setUserRoles` ne recrée plus d'unité encadrée sur un compte anonymisé.
- Restent sur `User.unit` comme **appartenance**, à trancher à l'étape 4 : accès aux salons d'unité, audiences d'annonces, notifications et rappels d'événements, iCal, tableau de bord, unité par défaut du bilan des présences.

**Amendement (étape 4 de #128)** : les unités encadrées donnent aussi la **visibilité** (décision du responsable).
- Unités d'un compte = appartenance (`User.unit`) + unités encadrées. Ces dernières ne comptent que pour un CHEF (`ledUnitsOf`), comme le périmètre.
- Salons (`canAccessChannel`) : accès si une de ses unités est dans `accessUnits`. Exclusion (`excludeUnits`) seulement si **toutes** ses unités sont exclues ; un compte sans unité n'est jamais exclu ; l'ADMIN passe toujours.
- Annonces : un chef est dans l'audience des unités qu'il encadre (notification, visibilité, taux de lecture), sans y amener ses parents.
- Événements : la notification de création, modification ou annulation va aussi aux chefs qui encadrent l'unité (`leaderIds` de `resolveUnitAudience`, hors `allIds`). Le flux iCal inclut les événements des unités encadrées. Les relances d'inscription (`reminders.ts`) et les campagnes de cotisation restent sur l'appartenance.
- Tableau de bord : inchangé. Tout CHEF a `event.manage`, pour qui le prochain événement n'est pas filtré par unité.
- Bilan des présences : l'unité présélectionnée est la première unité encadrée visible, sinon l'unité d'appartenance.
- Écran : `/admin/utilisateurs/[id]/modifier` propose « Unités encadrées » (`setUserLeadUnits`). L'audit `USER_LEAD_UNITS_CHANGED` porte l'avant (`previousUnits`) et l'après (`units`). Pour un compte non Chef, l'éditeur explique qu'il faut d'abord le rôle Chef.

## D-046 — #115 : heure murale en UTC, instant à Paris, une seule base `src/lib/datetime.ts`

**Contexte** : les dates d'événement, d'échéance et de formulaire sont stockées en « heure murale » (composantes UTC = heure saisie), mais une trentaine d'endroits les formataient dans le fuseau du serveur ou les comparaient à `new Date()`. À l'inverse, les instants réels (messages, journal d'audit…) s'affichaient en UTC. En production (conteneur en UTC), le premier défaut restait latent et le second décalait de 1 ou 2 h ; dès que `TZ` changeait (recette Windows), tout se décalait de 2 h.

**Choix** (règle validée par Mathis dans #115) :
- Deux catégories, sans troisième voie. **Heure murale** (événements, tâches, échéances, toute date saisie dans un formulaire : prêts, notes de frais, tickets, paiements, caisses, dons) : formatée en UTC, comparée à `wallNow()` (« maintenant » exprimé en heure murale de Paris), jamais à `new Date()`. **Instant réel** (création, messages, retours de prêt, incidents, signalements, journal d'audit) : stocké avec `new Date()`, affiché à l'heure de Paris.
- « Aujourd'hui » est le jour de Paris : `todayInput()`. Une colonne murale sans heure reçoit `new Date(todayInput())`, jamais un instant (ticket de budget saisi en direct, replis de date des paiements et caisses). Le ticket n'affiche donc plus d'heure, seulement le jour.
- **Seul** `src/lib/datetime.ts` formate une date ou lit ses composantes dans un fuseau : `formatWall`, `formatInstant` (styles nommés), `formatEventRange`, `toDateInput`, `toDatetimeLocal`, `monthKey`, `monthLabel`, `wallNow`, `todayInput`, `instantToWall` / `wallToInstant`. `src/modules/planning/format.ts` est absorbé.
- Verrou statique `src/lib/datetime-usage.test.ts`, sur le modèle de `unit-lead-writes.test.ts`. Il analyse chaque fichier en entier (hors fichiers `*.test.ts(x)`) de `src/`, `prisma/`, `scripts/` et `public/` (`.ts`, `.tsx`, `.js`, `.mjs`) et interdit hors de la base : `Intl.DateTimeFormat`, `toLocale*String`, `toDateString`/`toTimeString`, getters et setters locaux, `getTimezoneOffset`, `new Date(a, m, j)`, `toISOString().slice/substring/substr/split` et les chaînes date-heure sans fuseau **écrites dans l'appel** (littéral, gabarit, concaténation tenant sur une ligne). Chaque exception est justifiée et comptée au nombre exact d'occurrences. C'est une analyse textuelle : une valeur venue d'ailleurs (champ `datetime-local` passé tel quel à `new Date`), `String(d)`, `` `${d}` ``, `d.toString()` ou `d.toJSON().slice(0, 10)` lui échappent, et un motif cité dans un commentaire le fait échouer.

**Conséquences** :
- L'affichage ne dépend plus du fuseau du serveur : une recette sous `TZ=Europe/Paris` montre ce que la production montre.
- Une nouvelle date passe par la base ou fait échouer `pnpm test` ; ajouter une exception impose de la justifier dans le test.
- Exceptions connues : `toLocaleString` sur des nombres (montants, kWh, pourcentages) ; `lib/legal/age.ts` (âge révolu en heure locale, verrouillé par `age.test.ts`, à traiter dans une issue dédiée) ; `lib/upload.ts` (dossier `AAAA/MM` d'un fichier déposé).
- Le flux iCal garde ses propres `getUTC*` (heure flottante) : il est correct sans passer par la base, et le verrou ne l'interdit pas.
- Hors de cette décision, signalés à part : `admin/actions.ts` (date d'attestation comparée à un `new Date()` figé au chargement) et les deux règles de retard d'un prêt.

## D-047 — #189 : un prêt est en retard dès l'instant de retour prévu dépassé

**Contexte** : deux règles de retard coexistaient. Le badge, les compteurs, le filtre « En retard » et l'alerte US-07 comparaient `expectedReturn < wallNow()` ; la disponibilité (`availability.ts`, correctif #73) attendait `expectedReturn + 24 h`. La date de retour est saisie comme un jour (stockée à 00:00 en heure murale) : un prêt à rendre aujourd'hui était donc « en retard » dès minuit sur un écran et pas sur l'autre.

**Choix** (règle tranchée par Mathis dans #189) :
- Un prêt ACTIF est en retard **dès que l'instant de retour prévu est dépassé** : `expectedReturn < wallNow()` (heure murale de Paris, cf. D-046). Une date saisie sans heure vaut 00:00 : un prêt à rendre aujourd'hui est en retard dès minuit. Le statut RETARD saisi reste toujours en retard ; SECHAGE et RETOURNE ne le sont jamais.
- Source unique : `src/modules/inventory/loan-overdue.ts` (`isPastDue`, `isLoanLate`, `lateLoanWhere`, `daysLate`), verrouillée par `loan-overdue.test.ts`. Liste et filtres des prêts, tableau de bord, alerte, disponibilité, badges (fiche article, fiche membre, page de retour) passent tous par elle.
- La disponibilité lit la date seule (`isPastDue`, séchage compris) : un article non rendu après l'instant prévu bloque toute période.
- `daysLate` compte les jours entiers écoulés depuis l'instant prévu (« 1 j de retard » au bout de 24 h).

**Conséquences** :
- Un prêt à rendre aujourd'hui est compté en retard toute la journée (tableau de bord, filtre, badge) et l'alerte part au premier passage du scheduler après minuit.
- Un article à rendre aujourd'hui et pas encore rendu bloque toute réservation future, demain compris, jusqu'à son retour : le test #73 « prêt dû aujourd'hui → ne bloque pas demain » est inversé.
- Un prêt d'une seule journée (départ = retour = aujourd'hui, accepté par `createLoan`) est en retard dès sa création : badge, tableau de bord, alerte au passage suivant du scheduler, blocage de l'article sur toute période future.
- Alternative écartée : « fin du jour de retour prévu » (en retard le lendemain 00:00, ancienne règle de `availability.ts`). Y revenir ne toucherait que `loan-overdue.ts` et ses tests.

## D-048 — #105 : une caisse peut avoir un solde négatif

**Contexte** : en recette, une caisse est passée à −150 € par un retrait, et une autre à −69,50 € par un transfert. L'issue #105 proposait de refuser tout retrait ou transfert supérieur au solde, au motif qu'une caisse d'espèces ne peut pas être négative.

**Choix** (décision de Mathis, 2026-11-02) : un solde négatif est un **comportement voulu**, pour toutes les caisses. Il couvre une avance, un découvert ou une régularisation à venir. Aucune garde de solde n'est appliquée sur `addMovement` ni sur `transferCash` (`src/modules/finance/cashbox-actions.ts`). La PR #203, qui ajoutait ce blocage, a été fermée sans fusion.

**Conséquences** :
- Le solde négatif reste affiché en rouge (liste et fiche), et le « Total » de `/finances/caisses` l'intègre.
- Un solde négatif en recette n'est pas un bug à signaler.
- Si un blocage devient nécessaire pour certaines caisses (espèces seulement), il passera par un type de caisse explicite, donc par une migration, et non par une règle appliquée à toutes.

## D-049 — Dependabot : sécurité seule pour npm, versions groupées hebdo pour les GitHub Actions

**Contexte** : aucune veille automatique des dépendances n'existait. Les montées majeures de Next, Prisma et React cassent des API (voir la stack, plus récente que les habitudes) et demandent une migration lue et testée à la main. Une PR de version par paquet npm noierait la relecture sans pouvoir être fusionnée telle quelle.

**Choix** (`.github/dependabot.yml`) :
- **npm** (couvre pnpm) : **mises à jour de sécurité uniquement**. `open-pull-requests-limit: 0` coupe toute PR de version. Les montées de version restent manuelles. Pas de `target-branch` : les security updates visent toujours la branche par défaut (`main`), et un `target-branch` désactiverait pour elles le label et le préfixe de commit.
- **github-actions** : mises à jour de version **groupées** en une seule PR, chaque lundi (Europe/Paris), vers **`develop`**, au plus 5 PR ouvertes.
- Label `dependencies` et commits `chore(deps): …` partout.
- **Pas de Docker** (`docker`, `docker-compose`) : les tags d'images sont des variables (`FROM node:${NODE_IMAGE_TAG}`, `traefik:${TRAEFIK_IMAGE_TAG}`, valeurs dans `.env.example`) que Dependabot ne lit pas. Ces blocs n'ouvriraient aucune PR.

**Conséquences** :
- Les alertes et les security updates s'activent dans les réglages du dépôt, pas dans le fichier.
- Une PR de sécurité npm arrive sur `main` : une fois fusionnée, elle se rapatrie dans `develop` à la main.
- Les images Docker (Node, Traefik, cloudflared) et les images `docker://` des workflows (gitleaks, semgrep) restent à suivre à la main. Les ajouter à Dependabot impose d'écrire leurs tags en dur.

> **Amendé par D-050.** Les mises à jour de sécurité npm de l'application sont désormais commitées en `fix(deps): …` / `fix(deps-dev): …` (github-actions et outillage de version restent en `chore`), pour qu'un correctif de sécurité fusionné sur `main` produise une version.

## D-050 — Versions par semantic-release et images publiées sur Docker Hub

**Contexte** : l'image de prod n'était construite qu'au déploiement, sur l'hôte (D-018) : une image cassée (sharp/libvips, `better-sqlite3` sous Alpine, fichier exclu par `.dockerignore`) n'apparaissait qu'en prod. Aucune version n'était produite depuis `v0.2.0` (tag posé à la main), et rien ne reliait une image à un commit ou à une version.

**Choix** (décision de Mathis, 2026-11-17), dans `.github/workflows/ci.yml` :
- **Build à chaque run** : job `Image Docker (runner, migrate)`, les deux cibles que `docker compose build` construit en prod, avec le `NODE_IMAGE_TAG` de `.env.example`. Sur une PR : build seul, rien n'est publié.
- **Version sur `main` seulement** : job `Version (semantic-release)`, après Qualité et Sécurité. Il lit les commits conventionnels depuis le dernier tag (`fix` → patch, `feat` → mineure, `BREAKING CHANGE` → majeure) et crée le tag `X.Y.Z` (sans `v`, `tagFormat: "${version}"` ; l'ancien `v0.2.0` reste reconnu comme dernière version) et la Release GitHub. Pas de pré-version sur `develop`.
- **Notes de version dans la Release GitHub seulement** : aucun commit poussé sur `main` (ni `CHANGELOG.md`, ni `version` de `package.json`, qui ne fait plus foi). `develop` et `main` restent alignés, et aucun bot n'a à contourner une protection de branche. Commentaires et labels sur les PR/issues désactivés (`.releaserc.json`) : le job n'a que `contents: write`.
- **semantic-release 25.0.9** (pas la 26 : publiée la veille, exige Node 26 et dépend de paquets en bêta), installé dans `.github/release/` avec son propre `package-lock.json` (`npm ci --ignore-scripts`). Ce n'est pas une dépendance de l'application et il n'entre dans aucune image.
- **Registre Docker Hub** : `<DOCKERHUB_USERNAME>/piloti` (runner) et `<DOCKERHUB_USERNAME>/piloti-migrate`, publiés sur push `develop`/`main` par un job `Publication Docker Hub` distinct, qui reçoit les images construites (artefact, pas de rebuild) et n'exécute aucun code du dépôt. Tags immuables `sha-<commit>` et `X.Y.Z`. Tags mobiles, qu'un re-run ne fait jamais reculer : le nom de branche seulement si le commit en est encore la pointe ; `X.Y` et `latest` seulement si `X.Y.Z` est la plus haute version du dépôt.
- **Identifiants dans l'environnement GitHub `dockerhub`** : variable `DOCKERHUB_USERNAME` et secret `DOCKERHUB_TOKEN` (jeton Docker Hub « Read & Write », sans Delete). Sans eux, la publication échoue au lieu d'être sautée. **À configurer à la main** : GitHub crée l'environnement au premier run **sans restriction de branche**. Il faut le restreindre à `develop` et `main` (*Deployment branches*) **avant** d'y déposer le secret ; une PR interne ou un `workflow_dispatch` sur une autre branche ne peut alors pas l'obtenir, même avec un `ci.yml` modifié.
- **Déploiement inchangé** : `deploy.ps1` construit toujours sur l'hôte. Le passage au `docker pull` d'une version publiée fera l'objet d'un amendement de D-018, testé en staging.
- `cancel-in-progress` ne s'applique plus qu'aux PR : un run coupé entre le tag et la publication laisserait une version sans image. GitHub ne garde qu'un run en attente par branche : un run intermédiaire en attente est annulé par le suivant, dont le commit le contient.

**Conséquences** :
- Une livraison `develop → main` contenant au moins un `fix` ou un `feat` produit une version et une Release. Les commits `chore`, `docs`, `test`, `refactor` seuls n'en produisent pas : l'image est alors publiée en `sha-<commit>`, plus `main` si le commit est encore la pointe de la branche.
- Les notes de version reprennent les messages de commit (en français) sous des titres générés en anglais (« Bug Fixes », « Features »).
- Les mises à jour de sécurité npm passent en `fix(deps)` / `fix(deps-dev)` (amendement de D-049) : fusionnées sur `main`, elles produisent une version patch, y compris pour une dépendance de dev qui ne change pas l'image.
- Preset `angular` : un en-tête `feat!:` / `fix!:` n'est **pas** reconnu (aucune version). Une rupture se déclare par un pied de commit `BREAKING CHANGE: …`.
- Si la création de la Release échoue après la pose du tag, un re-run rattrape l'image mais pas la Release : la créer à la main depuis le tag. Les images passent de `image` à `publish` par un artefact gardé 24 h : au-delà, « Re-run failed jobs » échoue, il faut « Re-run all jobs » (rebuild).
- `contents: write` du job `release` est à la portée des dépendances de semantic-release (lockfile figé, scripts désactivés). Le ruleset sur `main`/`develop` (PR obligatoire) et un ruleset de tags (ni modification ni suppression, création autorisée) en bornent les dégâts. Ces deux rulesets et la restriction de l'environnement `dockerhub` sont des réglages GitHub à poser avant la première version.
- Le build d'image allonge le run d'une PR : il attend Qualité et Sécurité, puis construit deux cibles.
- `semantic-release` se met à jour à la main, en relisant le diff du lockfile et après quelques jours de recul sur une nouvelle version. Dependabot n'y propose que les correctifs de sécurité (`/.github/release`, en `chore`).

## D-051 — #81 : titres d'onglet fixes, suffixe « — Piloti » au seul layout racine

**Contexte** : toutes les pages s'intitulaient « Piloti » : impossible de distinguer les onglets, et le critère WCAG 2.4.2 (« Titre de page ») n'était pas respecté. L'issue proposait des titres de détail portant le nom de l'objet (« Tente Igloo 6p #1 »), tout en relevant le risque des noms de mineurs dans l'historique d'un poste partagé.

**Choix** :
- `src/app/layout.tsx` porte `title: { template: "%s — Piloti", default: "Piloti" }`. Chaque `page.tsx` exporte `metadata` avec un titre court, sans suffixe, aligné sur le libellé de navigation ou le h1. Aucun layout imbriqué ne définit de `title`, car il masquerait le template racine.
- **Titres fixes partout, routes dynamiques comprises** (« Article », « Fiche membre », « Conversation », « Vos coordonnées »). Un `generateMetadata` coûterait une requête par page et devrait redoubler le contrôle `can()` / périmètre de la page, faute de quoi un nom s'afficherait dans le `<title>` pour quelqu'un qui n'a pas le droit de le voir. Il mettrait aussi des données personnelles (mineurs, propriétaires de lieux sur la page publique à jeton) dans l'historique du navigateur.
- Verrou : `src/lib/page-titles.test.ts`. Il fait échouer le test si une page n'a pas de titre, si un titre contient « Piloti », si deux titres sont identiques, si un layout imbriqué définit un titre, ou si une page utilise `generateMetadata` hors de la liste d'exceptions `GENERATE_METADATA_ALLOWED`, vide aujourd'hui. Deux pages sont exemptées de titre : `/` (redirection) et `/finances/tranches` (`notFound()`).

**Conséquences** :
- Deux onglets de même type (deux articles, deux événements) portent le même titre. C'est le prix de l'absence de donnée dans les titres.
- Un titre calculé à partir des données (objet non personnel, comme un article ou un lieu) reste possible. Il passe par une entrée dans `GENERATE_METADATA_ALLOWED`, avec le même contrôle d'accès que la page, et il est relu en PR.

## D-052 — #85 : retour sur la page demandée après connexion (`?next=`)

**Contexte** : un visiteur non connecté qui ouvre un lien profond (email, notification push, favori) arrivait toujours sur `/dashboard` après connexion. Mémoriser la page demandée impose de transporter une URL fournie par le client, donc de ne pas ouvrir de redirection.

**Choix** :
- Le paramètre s'appelle `next` et ne porte qu'un **chemin interne** (`pathname + search`). Le proxy l'ajoute en redirigeant vers `/login` (visiteur sans session, ou session refusée : cookie périmé, compte non-ACTIVE). Pas pour `/`, ni au-delà de 2048 caractères ; jamais pour les pages publiques, légales ou tiers, ni pour `/api` (hors matcher).
- **Point de validation unique : `safeNextPath()`** (`src/lib/safe-redirect.ts`, fonction pure testée). Toute valeur douteuse retombe sur `/dashboard` : non textuelle, trop longue, ne commençant pas par un seul `/`, `\` ou caractère de contrôle (aussi sous forme encodée `%2f`, `%5c`, `%09`), origine différente une fois résolue, page d'authentification, `/api` ou `/_next` (comparés sur le chemin décodé, sans casse). Un `next` répété est ignoré. Côté proxy, `nextForLogin()` ne transporte que ce que `safeNextPath` accepterait tel quel. Elle est appliquée à l'affichage de `/login` (champ caché), dans `signInAction`, et dans le proxy pour un utilisateur déjà connecté qui ouvre `/login?next=…`.
- Aucun contrôle d'accès n'est fait sur la cible : la page visée applique son propre `can(user, "…")`, comme pour une navigation directe.

**Conséquences** :
- Toute nouvelle redirection post-authentification (2FA, connexion après inscription…) doit passer par `safeNextPath`, jamais par `redirect(<valeur client>)`.
- `next` n'est pas conservé à travers « mot de passe oublié » (le lien arrive par email) ni par le repli `redirect("/login")` de `getCurrentUser`, qui ne connaît pas le chemin courant.
- `next` apparaît dans l'URL de `/login` : la `Referrer-Policy` `strict-origin-when-cross-origin` (Traefik) empêche qu'il parte vers un tiers.

## D-053 — #90 : lien de réinitialisation vérifié à l'affichage, sans être consommé

**Contexte** : `/reset-password?token=…` ne testait que la présence du jeton. Un jeton inconnu, expiré ou déjà utilisé affichait le formulaire, et l'échec n'apparaissait qu'à l'envoi, avec un message différent de la page et sans lien vers « Mot de passe oublié ». Vérifier plus tôt ne doit pas détruire le jeton : clients mail, antivirus et scanners de liens préchargent la page par un simple GET.

**Choix** :
- La page interroge l'endpoint public de better-auth `GET /reset-password/:token` (`auth.api.requestPasswordResetCallback`, `asResponse: true`), celui que vise déjà le lien de l'email. Il lit la table de vérification sans rien supprimer et redirige vers `?token=` ou `?error=INVALID_TOKEN` : `isResetTokenAccepted()` (`src/lib/reset-password-link.ts`, pure, testée) lit cette redirection. Tout autre retour vaut refus. Écartée : la lecture directe de la table `verification` (format `reset-password:<jeton>`, interne à better-auth, susceptible de changer, par exemple s'il hache un jour l'identifiant).
- Un seul écran pour tous les refus (`InvalidResetLink`) : « Lien invalide ou expiré. » et « Demandez un nouveau lien » vers `/forgot-password`. Il est affiché sans jeton, avec un jeton refusé, et après un envoi refusé : l'action redirige alors vers `/reset-password`, sans le jeton dans l'URL. Seuls un dépassement de limite et les erreurs de saisie restent dans le formulaire ; le mot de passe y est borné à 128 caractères, la limite que better-auth appliquait déjà avant de lire le jeton (sans cela, un mot de passe trop long passait pour un lien invalide).
- Le jeton n'est consommé que par `resetPassword`, à l'envoi, comme avant. Durée de vie (1 h) et politique de mot de passe inchangées.

**Conséquences** :
- La page distingue jeton accepté et refusé, comme le faisait déjà l'endpoint de l'email, mais sans sa limite HTTP (100 requêtes / 15 min) : `auth.api.*` n'y passe pas, et seule la limite Traefik par IP s'applique. Accepté : le jeton fait 24 caractères aléatoires (environ 143 bits), une recherche exhaustive reste hors de portée. Écarté : compter ces affichages dans `passwordResetsByIp`, qui ferait refuser à tort un lien valide après quelques rechargements ou préchargements. La raison du refus (inconnu, expiré, utilisé, compte supprimé) n'est jamais exposée.
- `findVerificationValue` purge au passage les jetons expirés de toute la table : chaque affichage peut écrire en base. C'est l'entretien interne de better-auth, déjà déclenché par le lien de l'email, sans donnée Piloti ni audit en jeu.
- `Referrer-Policy: no-referrer` sur la page (le jeton est dans l'URL), en plus de la politique Traefik.
- Les échecs attendus (`APIError`) ne sont plus journalisés ; une panne inattendue l'est par son seul type, car une erreur Prisma peut recopier les arguments de la requête, donc le jeton.
- Une montée de version de better-auth qui changerait cette redirection documentée ferait refuser tous les jetons à l'affichage (échec visible, jamais silencieusement permissif) : `isResetTokenAccepted` est le seul point à adapter.
