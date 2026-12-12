// Tests de bout en bout (navigateur réel). Prérequis : `npm run build`, `npm run serve` dans un autre terminal,
// puis `npm i -D playwright` (une seule fois). Lancer : node tests/e2e.cjs
const { chromium } = require('playwright');
const path = require('node:path');
const BASE = process.env.BASE || 'http://localhost:8080';
const FIX = (f) => path.join(__dirname, 'fixtures', f);
let pass = 0, fail = 0; const fails = [];
const ok = (c, m) => { if (c) pass++; else { fail++; fails.push(m); console.log('  ÉCHEC :', m); } };
const eq = (a, b, m) => ok(a === b, `${m} (attendu ${JSON.stringify(b)}, obtenu ${JSON.stringify(a)})`);
const waText = (href) => decodeURIComponent(href.split('?text=')[1] || '');

(async () => {
  const b = await chromium.launch(); let errs = [];
  const ctx = async (w = 1280, h = 900) => { const c = await b.newContext({ viewport: { width: w, height: h } }); const p = await c.newPage(); p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message)); return p; };

  // 1. Pas de défilement horizontal, à toutes les largeurs, sur toutes les pages
  console.log('1. Débordement horizontal');
  const pages = ['index', 'index.html?cat=telephone', 'index.html?cat=console&page=1', 'jeux', 'jeux-numeriques', 'jeux-physiques', 'vendre-mon-appareil', 'produit?id=c-ps5-std', 'panier', '404', 'admin'];
  const url = (pg) => `${BASE}/${pg}${pg.includes('?') || pg.includes('.html') ? '' : '.html'}`;
  for (const w of [320, 360, 375, 390, 430, 768, 1024, 1280, 1440]) {
    const p = await ctx(w, 800);
    for (const pg of pages) { await p.goto(url(pg)); await p.waitForTimeout(120); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(o <= 0, `débordement ${o}px sur ${pg} à ${w}px`); }
    await p.context().close();
  }

  // 2. Menu, accueil épuré, Contact supprimé, footer court, bouton WhatsApp flottant
  console.log('2. Menu, accueil, footer');
  let p = await ctx();
  await p.goto(`${BASE}/index.html`);
  eq((await p.locator('#menu a').allInnerTexts()).join('|'), 'Accueil|Jeux vidéo|Vente', 'menu : Accueil, Jeux vidéo, Vente uniquement');
  eq(await p.locator('a[href*="contact"], a[href*="consoles.html"], a[href*="appareils.html"]').count(), 0, 'aucun lien vers Contact / anciennes pages');
  eq(await p.locator('text=Explorer les consoles').count() + await p.locator('text=Découvrir les jeux').count(), 0, 'boutons « Explorer / Découvrir » retirés');
  eq(await p.locator('section.on-violet img, section.on-violet svg:not(a svg)').count(), 0, 'aucun logo / visuel dans le bandeau d\'accueil');
  for (const gone of ['contact', 'consoles', 'appareils']) { const r = await p.request.get(`${BASE}/${gone}.html`); eq(r.status(), 404, `${gone}.html n'existe plus (404)`); }
  await p.goto(`${BASE}/index.html`);
  for (const pg of pages.filter((x) => x !== 'admin')) {
    await p.goto(url(pg));
    eq(await p.locator('.fab').count(), 0, `aucun bouton WhatsApp flottant sur ${pg}`);
    eq(await p.evaluate(() => [...document.querySelectorAll('a[href*="wa.me"]')].filter((a) => getComputedStyle(a).position === 'fixed').length), 0, `aucun lien WhatsApp en position fixe sur ${pg}`);
    const h = await p.getAttribute('header a[data-link=wa]', 'href'); ok(h && h.startsWith('https://wa.me/237697692598'), `bouton WhatsApp de l'en-tête conservé sur ${pg}`);
    eq(await p.locator('a[href*="contact.html"]').count(), 0, `aucun lien Contact sur ${pg}`);
  }
  await p.goto(`${BASE}/index.html`);
  const fh = await p.evaluate(() => document.querySelector('footer').getBoundingClientRect().height);
  ok(fh < 140, `footer compact (${Math.round(fh)} px)`); eq(await p.locator('footer a').count(), 1, 'footer : un seul lien (admin démo)');
  ok((await p.innerText('footer')).includes('PIXEL PLAY') && /©\s*20\d\d/.test(await p.innerText('footer')), 'footer : nom + copyright');
  eq((await p.locator('footer p').nth(1).innerText()).trim(), 'Douala, Cameroun', 'footer : « Douala, Cameroun » sous « Pixel Play »');
  const ft = await p.evaluate(() => { const ps = [...document.querySelectorAll('footer p')].map((e) => e.getBoundingClientRect()); return ps[1].top >= ps[0].bottom - 1 && Math.abs(ps[1].left - ps[0].left) < 2; }); ok(ft, 'footer : la ville est juste en dessous, alignée à gauche');
  const hero = await p.innerText('section.on-violet'); ok(!/Bonamoussadi/i.test(hero), 'accueil : mention « Douala, Bonamoussadi » retirée du bandeau'); eq(await p.locator('section.on-violet p').count(), 1, 'accueil : plus de paragraphe sous le titre (reste le lien « Vendre mon appareil »)');
  ok(hero.includes('Vendre mon appareil'), 'accueil : accès « Vendre mon appareil » conservé');
  await p.click('#menu a[data-nav=sell]'); await p.waitForURL(/vendre-mon-appareil/); eq(await p.getAttribute('#menu a[aria-current=page]', 'data-nav'), 'sell', 'menu : Vente actif');

  // 3. Carrousel
  console.log('3. Carrousel');
  await p.goto(`${BASE}/index.html`); await p.waitForSelector('.car-slide');
  eq(await p.locator('.car-slide').count(), 6, 'carrousel : 6 appareils');
  const idx = () => p.evaluate(() => [...document.querySelectorAll('[data-dot]')].findIndex((d) => d.getAttribute('aria-current') === 'true'));
  eq(await idx(), 0, 'carrousel : démarre à la première image');
  await p.click('[data-go="1"]'); await p.waitForTimeout(1100); eq(await idx(), 1, 'bouton suivant');
  await p.click('[data-go="-1"]'); await p.waitForTimeout(1100); eq(await idx(), 0, 'bouton précédent');
  await p.click('[data-go="-1"]'); await p.waitForTimeout(1500); eq(await idx(), 5, 'précédent depuis la première : revient à la dernière');
  await p.click('[data-dot="2"]'); await p.waitForTimeout(1500); eq(await idx(), 2, 'points de navigation');
  ok(await p.evaluate(() => { const t = document.querySelector('.car-track'); return Math.abs(t.scrollLeft - 2 * t.clientWidth) < 3; }), 'carrousel : image alignée (pas de décalage)');
  await p.reload(); await p.waitForSelector('.car-slide'); await p.mouse.move(5, 5); await p.waitForTimeout(6200); eq(await idx(), 1, 'défilement automatique (toutes les 5 s)');
  await p.evaluate(() => document.querySelector('#car-play').click()); ok((await p.getAttribute('#car-play', 'aria-pressed')) === 'true', 'bouton pause');
  await p.waitForTimeout(6200); eq(await idx(), 1, 'en pause : ne défile plus');
  const rm = await b.newContext({ viewport: { width: 390, height: 800 }, reducedMotion: 'reduce' }); const rp = await rm.newPage(); await rp.goto(`${BASE}/index.html`); await rp.waitForSelector('.car-slide'); await rp.waitForTimeout(5800);
  ok((await rp.evaluate(() => [...document.querySelectorAll('[data-dot]')].findIndex((d) => d.getAttribute('aria-current') === 'true'))) === 0, 'prefers-reduced-motion : pas de défilement automatique'); await rm.close();
  const slideImg = await p.evaluate(() => { const r = document.querySelector('.car-slide svg').getBoundingClientRect(); return r.width > 100 && r.height > 60; }); ok(slideImg, 'carrousel : visuel affiché');
  ok((await p.getAttribute('.car-slide >> nth=0 >> a.btn', 'href')).includes('produit.html?id='), 'carrousel : « Voir le produit » mène à la fiche');

  // 4. Catalogue de l'accueil : catégories, filtres, pagination
  console.log('4. Accueil : recherche seule, catégories, pagination');
  await p.goto(`${BASE}/index.html`); await p.waitForSelector('#results article');
  const n = () => p.locator('#results article').count();
  // Filtres retirés : seule la recherche reste.
  eq(await p.locator('#filters select, #filters input:not(#f-q), #filters [data-chip], #f-sort, #f-min, #f-max, input[name=inStock], #filters-box').count(), 0, 'accueil : aucun filtre (tri, marque, état, prix, disponibilité, réinitialiser)');
  for (const t of ['Trier par', 'Prix min', 'Prix max', 'Disponibles seulement', 'Réinitialiser les filtres']) eq(await p.locator(`main >> text=${t}`).count(), 0, `accueil : « ${t} » retiré`);
  eq(await p.locator('#f-q').count(), 1, 'accueil : barre de recherche présente'); ok(await p.locator('#filters[role=search]').count() === 1, 'accueil : recherche accessible (role=search)');
  eq(await n(), 8, 'Tous : 8 produits sur la page 1'); ok((await p.innerText('#cats')).includes('17 produits'), 'compteur « Tous » : 17');
  ok(await p.locator('#pager').isVisible(), 'pagination visible'); eq(await p.locator('#pager [data-goto]').count(), 5, 'pagination : Précédent, 1, 2, 3, Suivant');
  eq(await p.getAttribute('#pager [aria-current=page]', 'data-goto'), '1', 'page active : 1'); ok(await p.locator('#pager [data-goto="0"]').isDisabled(), '« Précédent » désactivé sur la page 1');
  const first1 = await p.locator('#results article h3').first().innerText();
  await p.click('#pager [data-goto="2"]'); eq(await n(), 8, 'page 2 : 8 produits'); ok((await p.locator('#results article h3').first().innerText()) !== first1, 'page 2 : autres produits');
  ok(p.url().includes('page=2'), 'page dans l\'URL'); eq(await p.getAttribute('#pager [aria-current=page]', 'data-goto'), '2', 'page active : 2');
  await p.click('#pager .pg >> text=Suivant'); eq(await n(), 1, 'page 3 : le dernier produit'); ok(await p.locator('#pager .pg >> text=Suivant').isDisabled(), '« Suivant » désactivé sur la dernière page');
  ok((await p.innerText('#count')).includes('page 3 sur 3'), 'compteur : page 3 sur 3');
  await p.click('#pager .pg >> text=Précédent'); eq(await p.getAttribute('#pager [aria-current=page]', 'data-goto'), '2', 'bouton Précédent');
  // Recherche dynamique : résultats à chaque frappe, sans valider.
  await p.fill('#f-q', 'samsung'); eq(await n(), 2, 'recherche « samsung » → 2 résultats'); ok(!p.url().includes('page='), 'retour à la page 1 après une recherche'); ok(p.url().includes('q=samsung'), 'recherche dans l\'URL');
  ok((await p.innerText('#count')).includes('2 résultats pour « samsung »'), 'compteur de résultats annoncé');
  await p.fill('#f-q', 'PS5'); eq(await n(), 3, 'recherche par nom/catégorie « PS5 » → 3 consoles'); await p.fill('#f-q', 'ps5 slim'); eq(await n(), 1, 'plusieurs mots : « ps5 slim » → 1');
  await p.fill('#f-q', 'telephone'); eq(await n(), 6, 'sans accent : « telephone » → 6'); await p.fill('#f-q', 'téléphone'); eq(await n(), 6, 'avec accent : « téléphone » → 6');
  await p.fill('#f-q', 'ordinateur'); eq(await n(), 5, 'recherche par catégorie « ordinateur » → 5'); await p.fill('#f-q', 'portable'); eq(await n(), 8, '« portable » : ordinateurs et téléphones (page 1 de 2)'); ok(await p.locator('#pager').isVisible(), 'pagination des résultats de recherche');
  await p.fill('#f-q', 'zzzz'); ok((await p.innerText('#results')).includes('Aucun produit ne correspond'), 'recherche sans résultat : message clair'); eq(await p.locator('#results article').count(), 0, 'recherche sans résultat : aucune carte');
  await p.click('#results [data-reset]'); eq(await p.inputValue('#f-q'), '', 'bouton « Effacer la recherche » : champ vidé'); eq(await n(), 8, 'après effacement : catalogue complet (page 1)');
  await p.fill('#f-q', ''); eq(await p.getAttribute('#pager [aria-current=page]', 'data-goto'), '1', 'recherche vidée : page 1');
  await p.click('[data-cat="telephone"]'); eq(await n(), 6, 'catégorie Téléphones : 6'); ok(!p.url().includes('page=') && p.url().includes('cat=telephone'), 'changer de catégorie : page 1 + cat dans l\'URL'); eq(await p.getAttribute('[data-cat=telephone]', 'aria-pressed'), 'true', 'catégorie active signalée');
  await p.fill('#f-q', 'samsung'); eq(await n(), 2, 'catégorie + recherche : Samsung → 2'); await p.fill('#f-q', 'ps5'); eq(await n(), 0, 'recherche limitée à la catégorie choisie'); ok(await p.locator('#results [data-allcats]').count() === 1, 'proposition « chercher dans toutes les catégories »');
  await p.click('#results [data-allcats]'); eq(await n(), 3, 'recherche étendue à toutes les catégories : 3 consoles');
  await p.fill('#f-q', ''); await p.click('[data-cat="ordinateur"]'); eq(await n(), 5, 'catégorie Ordinateurs : 5'); await p.click('[data-cat="console"]'); eq(await n(), 6, 'catégorie Consoles : 6');
  // Cartes : « Voir le produit » seulement, aucun bouton WhatsApp.
  await p.fill('#f-q', 'PlayStation 5 Standard'); const card = p.locator('#results article:has-text("PlayStation 5 Standard")').first();
  ok((await card.locator('a.btn >> nth=0').innerText()).includes('Voir le produit') && (await card.locator('a.btn >> nth=0').getAttribute('href')).includes('produit.html?id=c-ps5-std'), 'carte : bouton « Voir le produit »');
  eq(await p.locator('#results a.btn-wa, #results a[href*="wa.me"]').count(), 0, 'cartes : aucun bouton WhatsApp individuel'); eq(await p.locator('#results article a.btn').count(), await n(), 'cartes : un seul bouton par carte');
  await p.fill('#f-q', '');
  await p.goto(`${BASE}/index.html?cat=ordinateur&page=9`); await p.waitForSelector('#results article'); eq(await n(), 5, 'URL directe : catégorie + page hors limites ramenée à la dernière'); eq(await p.getAttribute('[data-cat=ordinateur]', 'aria-pressed'), 'true', 'URL directe : catégorie active');
  await p.goto(`${BASE}/jeux-physiques.html`); await p.waitForSelector('#results article'); eq(await p.locator('#results article').count(), 4, '4 jeux physiques'); ok(!(await p.locator('#pager').isVisible()), 'jeux : pas de pagination inutile');
  ok((await p.innerText('#results article >> nth=0')).includes('Ajouter'), 'jeux : bouton panier conservé');
  await p.click('[data-chip=platform][data-value=PS5]'); ok((await p.locator('#results article').count()) === 2, 'jeux : filtre PS5');
  await p.goto(`${BASE}/jeux-numeriques.html`); await p.waitForSelector('#results article'); eq(await p.locator('#results article').count(), 2, '2 jeux numériques');
  ok(await p.locator('main >> text=Ne communiquez jamais de mot de passe').count() >= 1, 'avertissement numérique');
  await p.goto(`${BASE}/jeux.html`); await p.waitForSelector('#results article'); eq(await p.locator('#results article').count(), 6, 'jeux : 6 produits');
  await p.click('#search-toggle'); await p.fill('#q', 'spider'); await p.press('#q', 'Enter'); await p.waitForURL(/jeux-physiques\.html\?q=spider/);
  await p.waitForSelector('#results article'); eq(await p.locator('#results article').count(), 1, 'recherche d\'en-tête (jeu) → bonne page filtrée');
  await p.click('#search-toggle'); await p.fill('#q', 'samsung'); await p.press('#q', 'Enter'); await p.waitForURL(/index\.html\?cat=telephone&q=samsung/);
  await p.waitForSelector('#results article'); eq(await p.locator('#results article').count(), 2, 'recherche d\'en-tête (appareil) → accueil, catégorie filtrée');

  // 5. Fiche produit, retour arrière, panier
  console.log('5. Produit, historique, panier');
  await p.goto(`${BASE}/index.html?cat=console`); await p.waitForSelector('#results article');
  await p.click('#results article h3 a >> nth=0'); await p.waitForSelector('h1'); ok(p.url().includes('produit.html?id='), 'fiche produit');
  eq(await p.getAttribute('#menu a[aria-current=page]', 'data-nav'), 'home', 'menu : Accueil actif sur la fiche d\'une console');
  ok((await p.getAttribute('#back', 'href')).includes('cat=console'), 'lien Retour → catégorie Consoles');
  await p.goBack(); await p.waitForSelector('#results article'); ok(p.url().includes('index.html'), 'retour arrière → accueil');
  await p.goto(`${BASE}/produit.html?id=a-lap`); await p.waitForSelector('h1'); ok((await p.innerText('main')).includes('HP'), 'fiche appareil : marque affichée');
  eq(await p.locator('main a.btn-wa, main a[href*="wa.me"]').count(), 0, 'fiche produit : aucun bouton WhatsApp individuel'); ok(await p.locator('[data-action=add]').isVisible(), 'fiche appareil : « Ajouter au panier » disponible');
  await p.click('[data-action=add]'); await p.waitForTimeout(200); eq((await p.innerText('#cart-badge')).trim(), '1', 'un appareil s\'ajoute au panier'); await p.evaluate(() => localStorage.removeItem('pixelplay-cart-v1'));
  await p.goto(`${BASE}/produit.html?id=c-ps5-std`); await p.waitForSelector('[data-qty]'); eq(await p.locator('main a.btn-wa, main a[href*="wa.me"]').count(), 0, 'fiche console : aucun bouton WhatsApp individuel');
  await p.goto(`${BASE}/produit.html?id=c-ps5-std`); await p.waitForSelector('[data-qty]');
  await p.click('[data-qty="1"]'); eq((await p.locator('.qty output').innerText()).trim(), '2', 'quantité 2');
  await p.click('[data-action=add]'); await p.waitForTimeout(200); eq((await p.innerText('#cart-badge')).trim(), '2', 'badge panier = 2');
  await p.goto(`${BASE}/produit.html?id=g-gt7`); await p.waitForSelector('[data-action=add]'); await p.click('[data-action=add]');
  await p.goto(`${BASE}/panier.html`); await p.waitForSelector('ul li');
  eq(await p.locator('main ul > li').count(), 2, 'panier : 2 lignes');
  ok((await p.innerText('aside')).includes('Total\n912 000 FCFA'), 'total calculé (912 000 FCFA)');
  const ord = waText(await p.getAttribute('aside a.btn-wa', 'href'));
  ok(ord.includes('RÉCAPITULATIF DE MA COMMANDE') && ord.includes('PlayStation 5 Standard') && ord.includes('Quantité : 2') && ord.includes('Gran Turismo 7') && ord.includes('TOTAL : 912 000 FCFA'), 'message de commande complet');
  await p.click('[data-action=inc][data-id="c-ps5-std"]'); eq((await p.locator('.qty output').first().innerText()).trim(), '3', 'quantité +1');
  ok(await p.locator('[data-action=inc][data-id="c-ps5-std"]').isDisabled(), 'quantité plafonnée au stock (3)');
  // Commande par e-mail : modale, validation, récapitulatif, envoi vers /api/order. Le serveur est simulé ICI (réponses forcées) pour tester l'interface ;
  // l'envoi réel de l'e-mail est testé à part (tests/order.test.mjs) et dépend de la clé du service d'envoi, absente de ce test.
  eq((await p.locator('aside [data-action=mail]').innerText()).trim(), 'Commander par e-mail', 'panier : bouton « Commander par e-mail »');
  ok(await p.evaluate(() => { const a = document.querySelector('aside a.btn-wa').getBoundingClientRect(), m = document.querySelector('aside [data-action=mail]').getBoundingClientRect(); return m.top >= a.bottom - 1; }), 'panier : « Commander par e-mail » placé sous le bouton WhatsApp');
  ok((await p.innerText('aside a.btn-wa')).includes('WhatsApp'), 'panier : bouton WhatsApp conservé');
  await p.click('aside [data-action=mail]'); await p.waitForSelector('#mail-dlg[open]'); eq(await p.getAttribute('#mail-dlg', 'aria-labelledby'), 'mail-title', 'modale étiquetée');
  const recap = await p.innerText('#mail-recap + ul, #mail-dlg section'); ok(recap.includes('PlayStation 5 Standard') && recap.includes('Gran Turismo 7') && recap.includes('3 × 450 000 FCFA') && recap.includes('1 362 000 FCFA'), 'modale : récapitulatif des produits, quantités et prix');
  ok(await p.evaluate(() => document.activeElement.id === 'm_name'), 'modale : focus sur le premier champ');
  let calls = 0, lastBody = null; await p.route('**/api/order', (r) => { calls++; lastBody = r.request().postDataJSON(); r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'send_failed' }) }); });
  await p.click('#mail-send'); ok((await p.innerText('#me_name')).length > 0 && (await p.innerText('#me_phone')).length > 0 && (await p.innerText('#me_address')).length > 0, 'e-mail : trois champs obligatoires, erreurs près des champs'); eq(calls, 0, 'e-mail : rien n\'est envoyé si le formulaire est invalide');
  await p.fill('#m_name', 'Awa Test'); await p.fill('#m_phone', '12'); await p.fill('#m_address', 'Bonamoussadi, face Petit Terrain'); await p.click('#mail-send'); ok((await p.innerText('#me_phone')).length > 0, 'e-mail : numéro de téléphone invalide refusé'); eq(calls, 0, 'e-mail : toujours rien d\'envoyé');
  await p.fill('#m_phone', '691 23 45 67'); await p.click('#mail-send'); await p.waitForSelector('#mail-error:not([hidden])');
  ok((await p.innerText('#mail-error')).includes("n'a pas été envoyée"), 'e-mail : en cas d\'échec du serveur, aucune fausse confirmation'); eq(await p.inputValue('#m_name'), 'Awa Test', 'e-mail : saisie conservée après échec'); eq(await p.locator('text=Commande transmise').count(), 0, 'e-mail : pas de « Commande transmise » après un échec'); eq((await p.innerText('#cart-badge')).trim(), '4', 'e-mail : le panier est conservé après un échec');
  ok(lastBody && lastBody.customer?.name === 'Awa Test' && lastBody.customer.phone.includes('691') && lastBody.customer.address.includes('Bonamoussadi') && JSON.stringify(lastBody.items).includes('PlayStation 5 Standard') && lastBody.items.some((i) => i.qty === 3), 'e-mail : la requête contient client, adresse et produits'); ok(!JSON.stringify(lastBody).match(/re_[A-Za-z0-9]|RESEND|api[_-]?key/i), 'e-mail : aucune clé secrète dans la requête du navigateur');
  await p.unroute('**/api/order'); await p.route('**/api/order', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'not_configured' }) })); await p.click('#mail-send'); await p.waitForFunction(() => document.querySelector('#mail-error')?.textContent.includes('pas encore configuré'));
  ok(true, 'e-mail : service non configuré → message honnête');
  await p.unroute('**/api/order'); await p.route('**/api/order', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, reference: 'PP-TEST-0001' }) })); await p.click('#mail-send'); await p.waitForSelector('text=Commande transmise à PIXEL PLAY');
  ok((await p.innerText('#mail-dlg')).includes('PP-TEST-0001') && (await p.innerText('#mail-dlg')).includes("n'est pas encore validée"), 'e-mail : confirmation seulement après réponse « envoyé », avec référence et sans fausse validation');
  await p.keyboard.press('Escape'); await p.waitForSelector('text=Votre panier est vide'); ok(true, 'e-mail : panier vidé après envoi réussi'); await p.unroute('**/api/order');
  await p.goto(`${BASE}/produit.html?id=c-ps5-std`); await p.click('[data-action=add]'); await p.goto(`${BASE}/panier.html`); await p.waitForSelector('ul li');
  p.once('dialog', (d) => d.accept()); await p.click('[data-action=clear]'); await p.waitForSelector('text=Votre panier est vide');
  await p.reload(); ok(await p.locator('text=Votre panier est vide').count() === 1, 'panier vide après actualisation');

  // 5b. Thème clair / sombre
  console.log('5b. Thème clair / sombre');
  const lum = (rgb) => { const [r, g, b] = rgb.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, c) => { const [x, y] = [lum(a), lum(c)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const themeOf = (pg) => pg.getAttribute('html', 'data-theme');
  const dk = await b.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark' }); const dp = await dk.newPage(); dp.on('console', (m) => m.type() === 'error' && errs.push(m.text())); dp.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
  await dp.goto(`${BASE}/index.html`); eq(await themeOf(dp), 'dark', 'thème : suit le système (sombre) à la première visite'); eq(await dp.evaluate(() => localStorage.getItem('pixelplay-theme')), null, 'thème : rien d\'enregistré tant que l\'utilisateur ne choisit pas');
  ok(await dp.locator('header #theme-toggle').isVisible(), 'thème : bouton dans l\'en-tête'); eq(await dp.getAttribute('#theme-toggle', 'aria-label'), 'Activer le mode clair', 'thème : libellé accessible (action proposée)');
  ok(await dp.locator('#theme-toggle .i-sun').isVisible() && !(await dp.locator('#theme-toggle .i-moon').isVisible()), 'thème sombre : icône soleil'); 
  await dp.click('#theme-toggle'); eq(await themeOf(dp), 'light', 'thème : bascule en clair'); eq(await dp.evaluate(() => localStorage.getItem('pixelplay-theme')), 'light', 'thème : choix enregistré (localStorage)');
  ok(await dp.locator('#theme-toggle .i-moon').isVisible(), 'thème clair : icône lune'); await dp.waitForTimeout(450); eq(await dp.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(255, 255, 255)', 'thème clair : fond blanc');
  await dp.goto(`${BASE}/jeux.html`); eq(await themeOf(dp), 'light', 'thème : choix conservé sur une autre page'); await dp.reload(); eq(await themeOf(dp), 'light', 'thème : choix conservé après actualisation (malgré le système sombre)');
  await dp.click('#theme-toggle'); eq(await themeOf(dp), 'dark', 'thème : retour en sombre'); await dp.waitForTimeout(450); eq(await dp.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(20, 18, 28)', 'thème sombre : fond #14121C');
  const dsw = await dp.evaluate(() => { const c = document.querySelector('.tile'); return c ? getComputedStyle(c).backgroundColor : null; }); ok(dsw === null || lum(dsw) > 0.8, `thème sombre : vignettes produits restent claires (${dsw})`);
  for (const pg of ['index', 'jeux', 'jeux-physiques', 'jeux-numeriques', 'vendre-mon-appareil', 'panier', 'produit?id=c-ps5-std', '404']) {
    await dp.goto(url(pg)); await dp.waitForTimeout(150); eq(await themeOf(dp), 'dark', `thème sombre appliqué : ${pg}`);
    const m = await dp.evaluate(() => { const cs = (e) => getComputedStyle(e); const t = document.querySelector('main h1, main h2, main p'); const mute = document.querySelector('main .text-mute, main .hint'); return { bg: cs(document.body).backgroundColor, ink: cs(document.body).color, h: t && cs(t).color, mute: mute && cs(mute).color, ov: document.documentElement.scrollWidth - innerWidth }; });
    ok(ratio(m.ink, m.bg) >= 7, `thème sombre : contraste du texte ≥ 7:1 sur ${pg} (${ratio(m.ink, m.bg).toFixed(1)})`); if (m.mute) ok(ratio(m.mute, m.bg) >= 4.5, `thème sombre : texte secondaire ≥ 4,5:1 sur ${pg} (${ratio(m.mute, m.bg).toFixed(1)})`); ok(m.ov <= 0, `thème sombre : pas de débordement sur ${pg}`);
  }
  await dp.goto(`${BASE}/jeux.html`); await dp.waitForSelector('#results article'); ok(await dp.evaluate(() => { const b = document.querySelector('#results .btn:not(.btn-ghost):not(.btn-wa)'); return b ? (() => { const cs = getComputedStyle(b); return cs.color === 'rgb(245, 245, 245)'; })() : true; }), 'thème sombre : texte WhiteSmoke sur les boutons violets');
  ok(await dp.locator('footer .logo-dark').isVisible() && !(await dp.locator('footer .logo-light').isVisible()), 'thème sombre : logo blanc');
  await dp.emulateMedia({ colorScheme: 'light' }); await dp.evaluate(() => localStorage.removeItem('pixelplay-theme')); await dp.reload(); eq(await themeOf(dp), 'light', 'thème : sans choix enregistré, le système clair s\'applique');
  await dp.emulateMedia({ colorScheme: 'dark' }); await dp.waitForTimeout(150); eq(await themeOf(dp), 'dark', 'thème : suit le changement du système en direct (sans choix enregistré)');
  await dp.keyboard.press('Tab'); await dp.focus('#theme-toggle'); await dp.keyboard.press('Enter'); eq(await themeOf(dp), 'light', 'thème : bouton utilisable au clavier (Entrée)');
  await dk.close();
  const rmt = await b.newContext({ viewport: { width: 390, height: 800 }, reducedMotion: 'reduce' }); const rtp = await rmt.newPage(); await rtp.goto(`${BASE}/index.html`); await rtp.click('#theme-toggle'); eq(await rtp.evaluate(() => document.documentElement.classList.contains('theme-anim')), false, 'prefers-reduced-motion : pas de transition de thème'); await rmt.close();
  const tm = await b.newContext({ viewport: { width: 390, height: 800 } }); const tmp = await tm.newPage(); await tmp.goto(`${BASE}/index.html`); await tmp.click('#theme-toggle'); eq(await tmp.evaluate(() => document.documentElement.classList.contains('theme-anim')), true, 'thème : transition douce activée'); await tmp.waitForTimeout(500); eq(await tmp.evaluate(() => document.documentElement.classList.contains('theme-anim')), false, 'thème : transition retirée ensuite');
  for (const w of [320, 360, 390, 768, 1280]) { await tmp.setViewportSize({ width: w, height: 800 }); for (const pg of ['index', 'jeux', 'panier', 'vendre-mon-appareil']) { await tmp.goto(url(pg)); await tmp.waitForTimeout(80); ok((await tmp.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `thème sombre : pas de débordement ${pg} à ${w}px`); } }
  const hb = await tmp.evaluate(() => { const t = document.querySelector('#theme-toggle').getBoundingClientRect(); return [t.width, t.height]; }); ok(hb[0] >= 44 && hb[1] >= 44, 'thème : bouton tactile ≥ 44 px'); await tm.close();

  // 6. Vendre mon appareil : formulaire, WhatsApp et e-mail indépendants
  console.log('6. Vendre mon appareil');
  await p.context().route(/https:\/\/wa\.me\//, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'ok' }));
  await p.goto(`${BASE}/vendre-mon-appareil.html`); await p.waitForSelector('#sell');
  ok((await p.innerText('main')).includes('Vous souhaitez vendre votre appareil ? Proposez votre ordinateur, téléphone ou console à PIXEL PLAY en quelques instants. Contactez-nous par WhatsApp ou par e-mail, selon votre préférence.'), 'texte court de présentation');
  eq(await p.locator('ol').count(), 0, 'plus de longues explications (liste d\'étapes retirée)');
  eq(await p.locator('#sell input:not([type=file]):not([tabindex="-1"]), #sell select, #sell textarea').count(), 7, 'formulaire court : 7 champs (nom produit, état, description, prix, nom, téléphone, e-mail)');
  ok(await p.locator('[data-send=whatsapp]').isVisible() && await p.locator('[data-send=email]').isVisible(), 'deux boutons : WhatsApp et e-mail');
  ok((await p.innerText('[data-send=whatsapp]')).includes('Envoyer ma proposition par WhatsApp') && (await p.innerText('[data-send=email]')).includes('Envoyer ma proposition par e-mail'), 'libellés des boutons');
  await p.click('[data-send=whatsapp]'); ok((await p.innerText('#e_product')).length > 0 && (await p.innerText('#e_condition')).length > 0 && (await p.innerText('#e_name')).length > 0 && (await p.innerText('#e_phone')).length > 0, 'envoi vide refusé, erreurs près des champs');
  eq(await p.locator('#done:not([hidden])').count(), 0, 'rien n\'est préparé quand le formulaire est invalide');
  await p.click('[data-send=email]'); ok((await p.innerText('#e_product')).length > 0, 'e-mail : même validation');
  await p.fill('#product', 'HP 15 pouces'); await p.selectOption('#condition', 'Bon état'); await p.fill('#description', 'Écran parfait, chargeur inclus'); await p.fill('#price', '150 000');
  await p.fill('#name', 'Awa Test'); await p.fill('#phone', '12'); await p.fill('#email', 'pas-un-email');
  await p.click('[data-send=whatsapp]'); ok((await p.innerText('#e_phone')).includes('invalide') && (await p.innerText('#e_email')).includes('invalide'), 'téléphone et e-mail invalides refusés');
  eq(await p.inputValue('#product'), 'HP 15 pouces', 'saisie conservée après erreur');
  await p.fill('#phone', '691 23 45 67'); await p.fill('#email', '');
  await p.setInputFiles('#photos', [FIX('photo1.png'), FIX('photo2.jpg'), FIX('notes.txt')]);
  eq(await p.locator('#prev li').count(), 2, 'aperçus : 2 photos valides'); ok((await p.innerText('#e_photos')).includes('format non autorisé'), 'format refusé avec message');
  await p.click('#prev [data-rm] >> nth=0'); eq(await p.locator('#prev li').count(), 1, 'suppression d\'une photo');
  const [pop] = await Promise.all([p.context().waitForEvent('page'), p.click('[data-send=whatsapp]')]);
  ok(pop.url().startsWith('https://wa.me/237697692598?text='), 'WhatsApp : ouvre wa.me avec le bon numéro'); await pop.close();
  const sm = waText(await p.getAttribute('#done a.btn-wa', 'href'));
  ok(sm.includes('- Appareil : HP 15 pouces') && sm.includes('- Nom : Awa Test') && sm.includes('- Téléphone : 691 23 45 67') && sm.includes('150 000 FCFA') && sm.includes('Écran parfait') && sm.includes("Nombre d'images sélectionnées : 1") && !sm.includes('E-mail :'), 'message WhatsApp rempli avec les vraies données');
  ok((await p.innerText('#done')).includes('Pensez à joindre vos 1 photo') && (await p.innerText('#done')).includes("Rien n'est enregistré"), 'consigne photos + aucune fausse promesse');
  ok(!/envoyée avec succès|bien reçue|automatiquement/i.test(await p.innerText('#done')), 'ne prétend pas que la demande est envoyée');
  eq(await p.locator('#sell').count(), 1, 'formulaire toujours présent (pas de redirection)');
  await p.click('[data-send=email]'); await p.waitForSelector('#done:not([hidden]) h2:has-text("e-mail")'); ok(p.url().includes('vendre-mon-appareil'), 'e-mail : la page ne quitte pas le site');
  const mh = await p.getAttribute('#done a[href^="mailto:"]', 'href'), mq = new URLSearchParams(mh.split('?')[1]);
  ok(mh.startsWith('mailto:jeysonudalric150@gmail.com?'), 'e-mail : destinataire officiel'); ok(mq.get('subject') === 'Proposition de vente : HP 15 pouces' && mq.get('body').includes('Awa Test') && mq.get('body').includes('cet e-mail'), 'e-mail : sujet et corps préremplis');
  await p.fill('#email', 'awa@exemple.com'); await p.click('[data-send=whatsapp]'); await p.waitForTimeout(300);
  ok(waText(await p.getAttribute('#done a.btn-wa', 'href')).includes('- E-mail : awa@exemple.com'), 'e-mail du vendeur ajouté au message quand il est renseigné');
  ok((await p.getAttribute('aside a[data-link=mail]', 'href')) === 'mailto:jeysonudalric150@gmail.com' && (await p.getAttribute('aside a[data-link=wa]', 'href')).startsWith('https://wa.me/237697692598'), 'contact direct : WhatsApp et e-mail');
  ok((await p.getAttribute('aside a[data-link=tel]', 'href')).startsWith('tel:+237697692598'), 'lien tel: correct');

  // 6. Administration (même contexte : même localStorage que le site)
  console.log('6. Administration');
  await p.goto(`${BASE}/admin.html#/produits`); await p.waitForSelector('#login');
  await p.fill('#email', 'admin@pixelplay.cm'); await p.fill('#password', 'faux'); await p.click('#login button[type=submit]'); ok((await p.innerText('#login-err')).includes('incorrect'), 'mauvais mot de passe refusé');
  await p.click('[data-fill]'); await p.click('#login button[type=submit]'); await p.waitForSelector('#view h1'); ok(p.url().includes('#/produits'), 'connexion → page demandée');
  await p.waitForSelector('#pt-q'); await p.fill('#pt-q', 'PlayStation 5 Standard'); await p.waitForSelector('[data-price="c-ps5-std"]');
  await p.fill('[data-price="c-ps5-std"]', '460000'); await p.press('[data-price="c-ps5-std"]', 'Tab'); await p.waitForTimeout(300);
  await p.fill('#pt-q', 'PlayStation 4 Standard'); await p.waitForSelector('[data-stock="c-ps4-std"]'); await p.fill('[data-stock="c-ps4-std"]', '0'); await p.press('[data-stock="c-ps4-std"]', 'Tab'); await p.waitForTimeout(300);
  await p.goto(`${BASE}/index.html?cat=console`); await p.waitForSelector('#results article');
  ok((await p.innerText('#results article:has-text("PlayStation 5 Standard")')).includes('460 000'), 'prix modifié dans l\'admin visible sur le site');
  const ps4 = p.locator('#results article:has-text("PlayStation 4 Standard")'); ok((await ps4.innerText()).includes('Rupture') && await ps4.locator('a.btn-wa').count() === 0, 'rupture : affichée, sans bouton de commande WhatsApp');
  await p.goto(`${BASE}/admin.html#/produits/nouveau`); await p.waitForSelector('#pf');
  await p.click('#save'); ok((await p.innerText('#e_name')).length > 0 && (await p.innerText('#e_price')).length > 0, 'produit : validation');
  await p.fill('#name', 'PlayStation 5 Pro (test)'); await p.selectOption('#category_id', { label: 'Consoles' }); await p.fill('#price', '600000'); await p.fill('#stock_quantity', '2');
  await p.setInputFiles('#files', [FIX('photo1.png')]); await p.click('#save'); await p.waitForURL(/#\/produits$/); await p.waitForSelector('[data-price]');
  await p.goto(`${BASE}/index.html?cat=console`); await p.waitForSelector('#results article');
  const np = p.locator('#results article:has-text("PlayStation 5 Pro (test)")'); eq(await np.count(), 1, 'nouveau produit visible sur le site');
  await p.waitForTimeout(300); ok(await np.locator('img.photo').count() === 1 && await np.locator('img.photo').evaluate((i) => i.naturalWidth > 0), 'photo importée (IndexedDB) affichée');
  await p.goto(`${BASE}/admin.html#/stocks`); await p.waitForSelector('#it-q'); await p.fill('#it-q', 'Digital'); await p.waitForSelector('[data-adjust="c-ps5-dig"]');
  await p.fill('[data-adjust="c-ps5-dig"] input[name=qty]', '1'); await p.click('[data-adjust="c-ps5-dig"] button'); await p.waitForTimeout(400);
  ok((await p.innerText('main')).includes('Correction') || (await p.innerText('main')).includes('Réception'), 'historique des mouvements');
  await p.goto(`${BASE}/admin.html#/categories`); await p.waitForSelector('#cf');
  await p.fill('#name', 'Accessoires'); await p.click('#cs'); await p.waitForSelector('td:has-text("Accessoires")');
  p.once('dialog', (d) => d.accept()); await p.click('tr:has-text("Accessoires") [data-del]'); await p.waitForTimeout(400); eq(await p.locator('td:has-text("Accessoires")').count(), 0, 'catégorie créée puis supprimée');
  eq(await p.locator('tr:has-text("Consoles") [data-del]').count(), 0, 'catégorie de base protégée');
  await p.goto(`${BASE}/admin.html#/demandes`); await p.waitForSelector('#rt-body >> text=Galaxy A54'); await p.click('#rt-body tr:has-text("Galaxy A54") a');
  await p.waitForSelector('#rf');
  await p.selectOption('#status', 'accepted'); await p.fill('#notes', 'Rappeler demain'); await p.click('#rf button[type=submit]'); await p.waitForTimeout(300);
  await p.reload(); await p.waitForSelector('#rf'); eq(await p.inputValue('#status'), 'accepted', 'statut conservé après actualisation');
  ok((await p.getAttribute('#rf a.btn-wa', 'href')).includes('wa.me/237690000001'), 'contact WhatsApp du client (demande de démonstration)');
  await p.goto(`${BASE}/admin.html#/parametres`); await p.waitForSelector('#sf');
  await p.fill('#whatsapp', '237600000000'); await p.fill('#address', 'Adresse test'); await p.fill('#email', 'test@exemple.com'); await p.click('#sf button[type=submit]'); await p.waitForTimeout(300);
  await p.fill('#whatsapp', 'abc'); await p.click('#sf button[type=submit]'); ok((await p.innerText('#e_whatsapp')).length > 0, 'numéro WhatsApp invalide refusé');
  await p.goto(`${BASE}/index.html?cat=console`); await p.waitForSelector('#results article');
  ok((await p.getAttribute('header a[data-link=wa]', 'href')).includes('wa.me/237600000000'), 'réglages : nouveau numéro sur le bouton WhatsApp de l\'en-tête');
  await p.goto(`${BASE}/vendre-mon-appareil.html`); await p.waitForSelector('#sell');
  ok((await p.innerText('aside')).includes('Adresse test') && (await p.getAttribute('aside a[data-link=mail]', 'href')) === 'mailto:test@exemple.com', 'réglages : adresse et e-mail mis à jour sur la page Vente');
  await p.goto(`${BASE}/admin.html#/parametres`); await p.waitForSelector('#reset'); p.once('dialog', (d) => d.accept()); await p.click('#reset'); await p.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('rétablies'));
  await p.goto(`${BASE}/index.html?cat=console`); await p.waitForSelector('#results article'); eq(await p.locator('#results article').count(), 6, 'réinitialisation : 6 consoles'); ok((await p.getAttribute('header a[data-link=wa]', 'href')).includes('wa.me/237697692598'), 'réinitialisation : numéro d\'origine');
  // Tableau de bord redessiné : menu, cartes, graphiques, tableaux (recherche, filtres, pagination), cloche, données fictives isolées
  await p.goto(`${BASE}/admin.html#/`); await p.waitForSelector('[data-chart=orders] svg'); console.log('6b. Dashboard admin');
  eq(await p.locator('#side [data-nav]').count(), 8, 'admin : 8 sections dans le menu latéral'); eq((await p.innerText('#crumb')).trim().toLowerCase(), 'tableau de bord', 'admin : titre de la page dans la barre du haut');
  eq(await p.locator('.kpi').count(), 8, 'admin : 4 indicateurs réels + 4 indicateurs fictifs'); ok((await p.innerText('main')).includes('Données réelles de la simulation') && (await p.innerText('main')).includes('Données fictives (démonstration)'), 'admin : zones réelle et fictive étiquetées');
  ok(await p.evaluate(() => { const real = document.querySelector('#real-t').closest('section'), demo = document.querySelector('#demo-t').closest('section'); return !real.contains(demo) && !demo.contains(real) && real.querySelectorAll('[data-chart]').length === 0; }), 'admin : données fictives jamais dans la zone des vraies données');
  eq(await p.locator('[data-chart]').count(), 2, 'admin : deux graphiques (commandes, ventes)'); ok((await p.locator('[data-chart=orders] svg path').count()) >= 2 && (await p.locator('[data-chart=sales] svg rect').count()) >= 12, 'admin : graphiques dessinés (courbe + 12 barres)');
  const real = await p.evaluate(() => [...document.querySelector('#real-t').closest('section').querySelectorAll('.kpi p.font-display')].map((e) => e.textContent.trim())); ok(Number(real[0]) >= 17, `admin : indicateur « Produits » = ${real[0]} (données réelles, catalogue complet)`);
  const box = await p.locator('[data-chart=sales] [data-plot]').boundingBox(); await p.mouse.move(box.x + box.width * 0.9, box.y + 90); ok((await p.innerText('[data-chart=sales] [data-readout]')).includes('FCFA'), 'admin : lecture d\'une barre au survol');
  ok((await p.locator('[data-chart] .sr table').count()) === 2, 'admin : alternative texte (tableau) pour chaque graphique');
  await p.click('header .theme-btn'); eq(await p.getAttribute('html', 'data-theme'), 'dark', 'admin : thème sombre'); await p.reload(); await p.waitForSelector('[data-chart=orders] svg'); eq(await p.getAttribute('html', 'data-theme'), 'dark', 'admin : thème conservé après actualisation');
  eq(await p.evaluate(() => getComputedStyle(document.querySelector('header')).backgroundColor), 'rgb(20, 18, 28)', 'admin : barre du haut en sombre'); await p.click('header .theme-btn');
  await p.click('#bell'); ok(await p.locator('#notif').isVisible() && (await p.locator('#notif-list li').count()) >= 2, 'admin : cloche, alertes tirées des données réelles'); await p.keyboard.press('Escape'); ok(!(await p.locator('#notif').isVisible()), 'admin : Échap ferme la cloche');
  for (const [h, t] of [['commandes', 'Commandes'], ['utilisateurs', 'Utilisateurs']]) { await p.click(`#side [data-nav="${h}"]`); await p.waitForSelector(`#view h1:has-text("${t}")`); ok((await p.innerText('#view')).includes('Données fictives'), `admin : ${t} étiqueté comme fictif`); }
  await p.click('#side [data-nav="commandes"]'); await p.waitForSelector('#ot-q'); eq(await p.locator('#ot-body tbody tr').count(), 10, 'admin : commandes paginées (10 par page)');
  await p.click('#ot-pager [data-goto="2"]'); eq(await p.getAttribute('#ot-pager [aria-current=page]', 'aria-label'), 'Page 2', 'admin : pagination des commandes'); await p.selectOption('#ot-f-status', 'delivered');
  ok((await p.locator('#ot-body tbody tr td:last-child .pill').allTextContents()).every((t) => t === 'Livrée'), 'admin : filtre par statut'); await p.fill('#ot-q', 'zzzz'); ok((await p.innerText('#ot-body')).includes('Aucun résultat'), 'admin : état vide d\'une recherche'); await p.click('#ot-body [data-reset]'); eq(await p.inputValue('#ot-q'), '', 'admin : réinitialisation');
  await p.click('#side [data-nav="utilisateurs"]'); await p.waitForSelector('#ut-q'); await p.selectOption('#ut-f-role', 'admin'); eq(await p.locator('#ut-body tbody tr').count(), 1, 'admin : filtre par rôle'); ok(/votre compte/i.test(await p.innerText('#view')), 'admin : compte réel séparé de la liste fictive');
  await p.click('#view [data-demo-toggle]'); ok((await p.innerText('#view')).includes('Aucun autre utilisateur'), 'admin : interrupteur → liste fictive masquée'); await p.click('#view [data-demo-toggle]');
  await p.click('#side [data-nav="produits"]'); await p.waitForSelector('#pt-q'); eq(await p.locator('#pt-body tbody tr').count(), 8, 'admin : produits paginés (8 par page)'); await p.fill('#pt-q', 'zzzz'); ok((await p.innerText('#pt-body')).includes('Aucun résultat') || (await p.innerText('#pt-body')).includes('Aucun produit'), 'admin : produits — état vide');
  await p.click('#side [data-nav="demandes"]'); await p.waitForSelector('#rt-q'); ok((await p.locator('#rt-body tbody tr').count()) >= 1, 'admin : demandes de rachat listées');
  await p.goto(`${BASE}/admin.html`); await p.click('[data-logout] >> nth=-1'); await p.waitForSelector('#login'); ok(true, 'déconnexion');
  await p.goto(`${BASE}/admin.html#/produits`); await p.waitForSelector('#login'); ok(true, 'page protégée sans session');

  // 7. Mobile : menu, drawer admin
  console.log('7. Mobile');
  const m = await ctx(390, 844);
  await m.goto(`${BASE}/index.html`); await m.click('#burger'); ok(await m.locator('#menu').isVisible(), 'menu mobile ouvert'); eq(await m.locator('#menu a').count(), 3, 'menu mobile : 3 liens');
  await m.click('#menu a[data-nav=sell]'); await m.waitForSelector('#sell'); await m.waitForTimeout(100); ok(!(await m.locator('#menu').isVisible()), 'menu fermé après navigation');
  await m.click('#burger'); await m.keyboard.press('Escape'); ok(!(await m.locator('#menu').isVisible()), 'Échap ferme le menu');
  await m.goto(`${BASE}/admin.html`); await m.click('[data-fill]'); await m.click('#login button[type=submit]'); await m.waitForSelector('[data-open]');
  await m.click('[data-open]'); await m.waitForTimeout(300); ok(await m.locator('#side a[data-nav=produits]').isVisible(), 'tiroir admin ouvert');  await m.click('#side a[data-nav=produits]'); await m.waitForTimeout(400);
  ok(!(await m.locator('#side a[data-nav=produits]').isVisible()), 'tiroir admin fermé après navigation');

  await m.goto(`${BASE}/index.html`); await m.waitForSelector('#results article');
  const small = await m.evaluate(() => [...document.querySelectorAll('.btn, .pg, .chip, .catbtn, .car-btn')].filter((e) => e.offsetParent && e.getBoundingClientRect().height < 44 - 0.5).map((e) => `${e.className}:${Math.round(e.getBoundingClientRect().height)}`));
  eq(small.length, 0, `mobile : boutons d'au moins 44 px de haut (${small.slice(0, 3)})`);
  const cardW = await m.evaluate(() => document.querySelector('#results article').getBoundingClientRect().width); ok(cardW > 300, `mobile : carte produit pleine largeur (${Math.round(cardW)} px)`);
  await m.goto(`${BASE}/vendre-mon-appareil.html`); await m.waitForSelector('#sell');
  const bw = await m.evaluate(() => [...document.querySelectorAll('[data-send]')].map((b) => Math.round(b.getBoundingClientRect().width))); ok(bw.every((w) => w > 300), `mobile : boutons WhatsApp et e-mail pleine largeur (${bw})`);

  // 8. Ouverture directe du fichier (file://)
  console.log('8. file://');
  const f = await ctx(); const root = path.resolve(__dirname, '..');
  for (const pg of ['index', 'jeux', 'vendre-mon-appareil']) { await f.goto(`file://${root}/${pg}.html`); await f.waitForTimeout(500); }
  await f.goto(`file://${root}/index.html`); await f.waitForSelector('#results article', { timeout: 4000 }).then(() => ok(true, 'file:// : catalogue rendu'), () => ok(false, 'file:// : catalogue non rendu'));
  ok(await f.locator('.car-slide').count() === 6, 'file:// : carrousel rendu');

  errs = errs.filter((e) => !/status of (500|503)/.test(e)); // réponses d'erreur forcées par le test de la commande par e-mail
  ok(errs.length === 0, `erreurs console : ${JSON.stringify(errs.slice(0, 5))}`);
  await b.close();
  console.log(`\n${pass} vérifications réussies, ${fail} échec(s).`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
