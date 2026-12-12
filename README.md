# PIXEL PLAY — version HTML · CSS · JavaScript · Tailwind

Site statique (aucun framework) : boutique d'appareils (ordinateurs, téléphones, consoles PS4/PS5) et de jeux vidéo, rachat d'appareils, commandes par WhatsApp **ou par e-mail** (envoi réel côté serveur), mode clair / sombre, avec une **administration en mode simulation**.

## Pages
| Page | Contenu |
|---|---|
| `index.html` (Accueil) | Carrousel automatique, puis catalogue **Ordinateurs / Téléphones / Consoles** : sélecteur de catégorie, **barre de recherche** (noms et catégories, résultats à chaque frappe), pagination. Pas d'autres filtres sur l'accueil |
| `jeux.html` (Jeux vidéo) | Jeux numériques et physiques (`jeux-numeriques.html`, `jeux-physiques.html`) |
| `vendre-mon-appareil.html` (Vente) | Formulaire court, envoi par WhatsApp **ou** par e-mail, coordonnées de la boutique |
| `produit.html`, `panier.html`, `admin.html` | Fiche produit (« Ajouter au panier »), panier (**commande WhatsApp ou e-mail**), administration (démo) |

Menu : Accueil · Jeux vidéo · Vente. Il n'y a **plus de page Contact** : les anciennes adresses `/contact`, `/consoles` et `/appareils` redirigent vers l'accueil (voir `vercel.json`).

## Ouvrir le site sans rien installer
Les fichiers compilés sont déjà fournis : **double-cliquez sur `index.html`**. L'administration est dans `admin.html`.

## Modifier le code soi-même
👉 **Lisez `GUIDE-MODIFICATION.md`** : textes, liens, couleurs et responsive expliqués pas à pas, avec des mini-exercices.

## Commandes (Node 18+)
```bash
npm install        # une seule fois
npm run build      # recompile pages HTML, CSS Tailwind et JavaScript
npm run dev        # recompile pages, CSS et JS à chaque enregistrement (puis F5)
npm run serve      # serveur local : http://localhost:8080
npm test           # 45 tests unitaires (messages WhatsApp, commande par e-mail, validation, recherche et filtres, catégories, pagination, panier, base simulée)
```
Tests dans un vrai navigateur (423 vérifications : navigation, recherche, pagination, carrousel, panier, commande par e-mail, thème clair / sombre, formulaire de vente, dashboard admin, mobile, `file://`, absence de débordement de 320 à 1440 px) : `npm i -D playwright`, lancer `npm run serve` puis `node tests/e2e.cjs`.

## Où modifier quoi
| Besoin | Fichier |
|---|---|
| Téléphone, WhatsApp, **e-mail officiel**, adresse, nombre de produits par page, limites de photos | `src/js/lib/config.js` |
| Produits de démonstration (à remplacer par les vrais) | `src/js/lib/data.js` — ou directement dans `admin.html` |
| **Couleurs** (clair et sombre) | `src/js/lib/palette.js` (un seul endroit) |
| Polices, ombres des boutons | `tailwind.config.js` |
| Envoi des commandes par e-mail | `server/order-handler.js` (serveur), `api/order.js` (point d'entrée Vercel), `.env.example` (réglages) |
| Style des boutons, pastilles, pagination | `src/css/tailwind.css` (`.btn`, `.chip`, `.pg`…) |
| Textes et structure des pages | `src/pages/*.html` (en-tête et pied de page : `src/pages/partials/`) |
| Catégories de l'accueil et filtres de chacune | `src/js/lib/devices.js` |
| Messages WhatsApp / e-mail | `src/js/lib/whatsapp.js` (vente d'appareil), `cart.js` (commande), `messages.js` (produit seul) |
| Illustrations produits générées | `src/js/ui/art.js` |

Après toute modification de `src/`, lancez `npm run build` : les fichiers à la racine (`*.html`, `assets/css`, `assets/js`) sont générés, ne les éditez pas directement.

## Architecture
```
index.html, jeux.html, vendre-mon-appareil.html, …   pages générées (ne pas éditer)
src/pages/        sources HTML + partials (head, header, footer)
src/css/          tailwind.css (polices locales, composants)
src/js/lib/       logique pure testée : config, données, catégories, filtres, pagination, panier, validation, WhatsApp / e-mail
src/js/lib/sim/   base simulée (LocalStorage + IndexedDB), session de démonstration
src/js/ui/        gabarits HTML sûrs, icônes, illustrations, carte produit, menu, état partagé
src/js/pages/     une fonction par page (accueil + carrousel, catalogue, produit, panier, vente)
src/js/admin/     administration (tableau de bord, produits, stocks, catégories, demandes, paramètres)
scripts/          build.mjs (Tailwind + esbuild), pages.mjs (pages HTML), serve.mjs
tests/            tests unitaires (*.test.mjs) et navigateur (e2e.cjs)
assets/           logo, polices Barlow Condensed / Inter (auto-hébergées), CSS et JS compilés
```
Aucune requête externe : polices et scripts sont locaux. Le JavaScript est compilé en scripts classiques, ce qui permet d'ouvrir les pages par double-clic.

## Vente d'un appareil (formulaire)
Champs : produit, état, description (facultative), prix souhaité (facultatif), nom, téléphone, e-mail (facultatif), photos (facultatives).
Deux boutons indépendants : **WhatsApp** (message prérempli vers le 237697692598) et **e-mail** (message prérempli vers `CONFIG.email`, ouvert dans la messagerie de l'utilisateur).
Le site **n'envoie rien lui-même** : l'utilisateur doit appuyer sur « Envoyer » dans WhatsApp ou dans sa messagerie. Les photos ne peuvent pas être jointes automatiquement : elles sont prévisualisées et comptées, et l'utilisateur les ajoute lui-même.
Le formulaire ne conserve rien (ni navigateur, ni base simulée) : les demandes visibles dans l'admin sont des exemples.

## Commande par e-mail (envoi réel)
Dans le panier, sous « Passer ma commande sur WhatsApp », le bouton **Commander par e-mail** ouvre un formulaire (nom, téléphone, adresse ou lieu de livraison, tous obligatoires) avec le récapitulatif de la commande. L'envoi passe par **`POST /api/order`** : une fonction serveur (`server/order-handler.js`) revalide tout, applique des limites (taille, 5 envois / 10 min / adresse IP, champ piège anti-robot, même origine) puis envoie l'e-mail via l'API **Resend**. **Aucune clé n'est dans le navigateur** : elle se règle dans l'hébergeur.
- La confirmation « Commande transmise » n'apparaît **que si le serveur répond « envoyé »**. Sinon un message honnête dit que la commande n'a pas été envoyée et le panier est conservé. Rien n'est simulé.
- Réglages (Vercel → Settings → Environment Variables, ou `.env.local` en local ; modèle : `.env.example`) : `RESEND_API_KEY` (obligatoire), `ORDER_TO_EMAIL` (destinataire, par défaut `CONFIG.email`), `ORDER_FROM_EMAIL`.
- Sans domaine vérifié chez Resend, l'expéditeur de test `onboarding@resend.dev` n'envoie qu'**à l'adresse du compte Resend** : créez le compte Resend avec l'e-mail qui doit recevoir les commandes, ou vérifiez un domaine.
- Les noms et prix viennent du navigateur : l'e-mail les marque « à vérifier » ; PIXEL PLAY confirme toujours prix et disponibilité avec le client.
- Hors Vercel (hébergement statique seul, double-clic sur `index.html`, extension Live Server) la fonction n'existe pas : le formulaire l'affiche clairement et rien n'est envoyé. En local : `npm run serve` sert aussi `/api/order`.

## Thème clair / sombre
Bouton soleil / lune dans l'en-tête (et dans l'administration). Au premier passage le thème suit le réglage du téléphone ou de l'ordinateur ; le choix de l'utilisateur est mémorisé (`localStorage`, clé `pixelplay-theme`). Toutes les couleurs viennent de `src/js/lib/palette.js` (listes `LIGHT` et `DARK`) ; les photos et vignettes produits restent claires dans les deux thèmes. La transition est désactivée si l'utilisateur demande moins d'animations.

## Administration (`admin.html`)
Compte de démonstration : `admin@pixelplay.cm` / `PixelPlay2026!` (affiché sur l'écran de connexion).
Menu latéral (tiroir sur mobile), barre du haut avec thème clair / sombre et **cloche de notifications** (ruptures, stocks bas, demandes en attente : calculées sur les données réelles de la simulation). Tableaux avec recherche, filtres, tri et pagination ; cartes sur petit écran.
- **Données réelles de la simulation** : Tableau de bord (indicateurs avec jauges, activité récente, à réapprovisionner, catégories), Produits (ajout, modification, suppression, images, prix et stock modifiables dans la liste), Stocks avec historique, Catégories, Demandes de rachat (exemples), Paramètres (coordonnées et e-mail utilisés par tout le site) et **Réinitialiser les données de démonstration**.
- **Données fictives (démonstration visuelle)** : graphiques des commandes et des ventes, section **Commandes** et liste **Utilisateurs**. Elles sont générées par `src/js/admin/fake.js`, étiquetées « Données fictives » partout, jamais mélangées aux vraies données, et masquables par un interrupteur. Le site **ne stocke aucune commande** (elles partent par WhatsApp ou e-mail) : ces pages montrent seulement l'aspect d'un futur suivi des ventes. Pour de vraies commandes, remplacez `fakeOrders()`, `fakeUsers()`, `fakeDaily()` et `fakeMonthly()` par des lectures de votre base.

## Limites à connaître (mode simulation)
- Les données sont enregistrées dans **le navigateur** (LocalStorage + IndexedDB) : elles persistent après actualisation mais **ne sont pas partagées** entre visiteurs ni entre appareils.
- L'identifiant et le mot de passe sont écrits dans le code : **ils ne protègent rien**. Ne pas utiliser en production.
- Changer la version des données (`VERSION` dans `src/js/lib/sim/db.js`) **réinitialise** les données de démonstration enregistrées dans le navigateur.
- La **commande par e-mail** exige la fonction serveur (`/api/order`) et la clé Resend ; non testée ici avec une vraie clé (le test automatique force les réponses du serveur). La limite d'envois est gardée en mémoire du serveur : elle se remet à zéro quand l'hébergeur redémarre la fonction.
- Les photos du formulaire de vente restent dans le navigateur : WhatsApp et `mailto:` ne permettent pas au site de les joindre.
- Un lien `mailto:` a une longueur limitée selon les messageries : le message est volontairement court.
- Aucun paiement en ligne, aucun stock réservé : disponibilité, prix et modalités sont confirmés sur WhatsApp.
- Les visuels produits sont des **illustrations génériques** générées ; ajoutez de vraies photos dans l'admin (Produits → Modifier → Images).
- L'ouverture réelle de WhatsApp et de la messagerie sur téléphone n'a pas pu être testée ici : les liens `https://wa.me/237697692598?text=…` et `mailto:…` et leur contenu sont vérifiés.

## Mise en ligne
**Vercel** (recommandé : il héberge aussi `/api/order`) : importez le dossier (GitHub ou `vercel` en ligne de commande). Le fichier `vercel.json` fournit déjà les réglages : commande de construction `npm run build`, dossier publié `dist` (créé par la construction : pages HTML et `assets/` uniquement, sans `src/`, `server/` ni `tests/`). Laissez « Framework Preset » sur **Other** et ne modifiez pas les réglages de construction du tableau de bord. Saisissez ensuite les variables d'environnement (voir « Commande par e-mail »). Si Vercel affiche `No Output Directory named "public" found`, c'est qu'il n'a pas lu ce `vercel.json` : vérifiez qu'il est bien à la racine du dépôt publié, puis relancez le déploiement.

Polices : Barlow Condensed et Inter (licence SIL OFL, via @fontsource).

## Dépannage Windows

- **Voir le site sans rien compiler** : le dossier contient déjà le site construit. Lancez `npm run serve` (ou `node scripts/serve.mjs`) puis ouvrez http://localhost:8080. Vous pouvez aussi double-cliquer `index.html`. `npm install` n'est pas nécessaire pour cela.
- **`npm run dev` et `npm run build` ne servent que si vous modifiez le code source** (`src/`). Au démarrage, la première ligne affichée doit être : `PIXEL PLAY - build v2 (compatible Windows, macOS, Linux)`. Si vous voyez une erreur `node_modules\.bin\tailwindcss ENOENT`, vous exécutez une ancienne copie du projet : extrayez le zip le plus récent dans un **nouveau dossier vide**, ouvrez le terminal dedans, puis `npm install` et `npm run dev`.
