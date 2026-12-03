// Test de bout en bout CONTRE LE VRAI BACK-END (localhost:3000) : réglages, validation e-mail,
// création de playlist, écrans « indisponibles ». Résultats imprimés : OK / ÉCHEC.
const { chromium } = require('playwright');
const fs = require('fs');
const S = process.argv[2];
const EMAIL = 'zed' + Date.now() + '@example.org', PASS = 'Zed-test-pass-1';
let token = '';
let failures = 0;
const check = (name, cond) => { console.log((cond ? 'OK     ' : 'ÉCHEC  ') + name); if (!cond) failures++; };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const requests = [], errors = [];
  page.on('request', (r) => { if (r.url().includes('/api/') || r.url().includes('socket.io')) requests.push(r.url()); });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  const text = async () => (await page.locator('body').innerText()).toUpperCase();
  const tap = (name) => page.getByRole('button', { name, exact: false }).first().click();
  const fillBox = (name, v) => page.getByRole('textbox', { name }).fill(v);

  await fetch('http://localhost:3000/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Zed Test', email: EMAIL, password: PASS }) });
  await new Promise((r) => setTimeout(r, 1500));
  const mail = fs.readFileSync(S + '/mail.txt', 'utf8').split('=\r\n').join('').split('=\n').join('');
  token = [...mail.matchAll(/token=3D([a-f0-9]+)/g)].pop()[1];
  await page.goto('http://localhost:8081/');
  await page.getByText('SIGN IN').first().waitFor();

  // ---- Réglages avant connexion
  await tap('SERVER SETTINGS');
  await page.getByText('BACK-END').first().waitFor();
  check('réglages : adresse par défaut affichée', (await page.getByRole('textbox', { name: 'ADDRESS' }).inputValue()) === 'http://localhost:3000');
  await fillBox('ADDRESS', 'localhost:3000'); await tap('TEST');
  check('adresse sans schéma refusée', (await text()).includes('ADRESSE INVALIDE'));
  await fillBox('ADDRESS', 'http://localhost:9'); await tap('TEST');
  await page.getByText(/injoignable/i).waitFor();
  check('serveur injoignable signalé', true);
  await fillBox('ADDRESS', 'http://localhost:8081'); await tap('TEST');
  await page.getByText(/pas un back-end/i).waitFor();
  check('un autre serveur (page web) est refusé', true);
  await fillBox('ADDRESS', 'http://127.0.0.1:3000/api/'); await tap('TEST');
  await page.getByText(/joignable\./i).waitFor();
  check('vrai back-end reconnu (suffixe /api retiré)', true);
  await tap('SAVE');
  await page.getByText(/enregistrée/i).waitFor();
  check('adresse enregistrée', true);
  await page.screenshot({ path: S + '/shots/settings.png' });
  await page.goBack().catch(() => {});

  // ---- Connexion d'un compte non validé -> parcours de validation
  await page.goto('http://localhost:8081/');
  await page.getByText('SIGN IN').first().waitFor();
  await fillBox('E-MAIL', '' + EMAIL + '');
  await fillBox('PASSWORD', PASS);
  await page.getByRole('button', { name: 'SIGN IN' }).first().click();
  await page.getByText(/not verified/i).waitFor();
  check('compte non validé : message du back-end affiché', true);
  check('REST utilise l\'adresse réglée (127.0.0.1)', requests.some((u) => u.startsWith('http://127.0.0.1:3000/api/auth/login')));
  await tap('ENTER VERIFICATION TOKEN');
  await fillBox('TOKEN', 'jeton-bidon'); await tap('VERIFY');
  await page.waitForTimeout(800);
  check('mauvais jeton : erreur du back-end', !(await text()).includes('E-MAIL VERIFIED'));
  await page.screenshot({ path: S + '/shots/verify-bad.png' });
  await fillBox('TOKEN', token); await tap('VERIFY');
  await page.getByText('E-MAIL VERIFIED').first().waitFor();
  check('bon jeton : e-mail validé', true);
  await tap('SIGN IN');
  await fillBox('E-MAIL', '' + EMAIL + '');
  await fillBox('PASSWORD', PASS);
  await page.getByRole('button', { name: 'SIGN IN' }).first().click();
  await page.getByText('MUSIC ROOM').first().waitFor();
  await page.getByText('+ NEW').first().waitFor();
  check('connexion après validation', true);

  // ---- Création : publique par défaut
  await tap('+ NEW');
  check('création : PUBLIC par défaut', (await text()).includes('PUBLIC') );
  await fillBox('TITLE', 'Soirée e2e');
  await page.getByRole('button', { name: 'CREATE' }).last().click();
  await page.getByText('OPEN PLAYER').first().waitFor();
  const roomId = page.url().split('/playlist/')[1] || '';
  check('Room créée et ouverte', true);
  await page.getByText('LIVE').first().waitFor({ timeout: 8000 });
  check('Socket.IO connecté via l\'adresse réglée', requests.some((u) => u.startsWith('http://127.0.0.1:3000/socket.io')));
  await page.screenshot({ path: S + '/shots/room-empty.png' });

  // ---- Ajout de morceaux via l'API réelle (la recherche Deezer est bloquée ici)
  const login = await (await fetch('http://127.0.0.1:3000/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: '' + EMAIL + '', password: PASS }) })).json();
  const pid = (await (await fetch('http://127.0.0.1:3000/api/users/playlists', { headers: { Authorization: 'Bearer ' + login.token } })).json()).find((p) => p.title === 'Soirée e2e').id;
  for (const n of [1, 2, 3]) {
    await fetch(`http://127.0.0.1:3000/api/playlists/${pid}/items`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + login.token }, body: JSON.stringify({ title: 'Morceau ' + n, artist: 'Artiste',  duration: 180 + n, provider: 'DEEZER', providerId: String(900000 + n), url: 'https://www.deezer.com/track/' + (900000 + n) }) });
  }
  await page.getByText('MORCEAU 3').first().waitFor({ timeout: 8000 });
  check('morceaux ajoutés ailleurs apparaissent en direct', true);
  await tap('EDIT');
  check('déplacement : « indisponible » affiché (drapeau éteint)', (await text()).includes('MOVE TRACKS: UNAVAILABLE'));
  check('pas de flèches ↑↓ sans le drapeau', (await page.getByRole('button', { name: '↑' }).count()) === 0);
  await page.screenshot({ path: S + '/shots/room-edit.png' });
  await tap('OPEN PLAYER');
  await page.getByText(/NO AUDIO FOR THIS TRACK/i).first().waitFor({ state: 'visible', timeout: 5000 });
  check('Player : morceau sans extrait = « indisponible » (aucun son simulé)', true);
  await page.screenshot({ path: S + '/shots/player-unavailable.png' });

  // ---- Compte, profil, amis, découverte
  await page.goto('http://localhost:8081/library');
  await page.getByText('+ NEW').first().waitFor();
  await tap('DISCOVER');
  check('Discover : indisponible, aucune requête vers /discover', (await text()).includes('UNAVAILABLE') && !requests.some((u) => u.includes('/discover')));
  await page.screenshot({ path: S + '/shots/discover.png' });
  await page.goBack();
  await tap('ACCOUNT');
  await page.getByText('SIGN OUT').first().waitFor();
  check('Account : adresse et source « SET IN APP »', (await text()).includes('127.0.0.1:3000') && (await text()).includes('SET IN APP'));
  check('Account : lien Google « indisponible »', (await text()).includes('LINK GOOGLE ACCOUNT: UNAVAILABLE'));
  await tap('PROFILE');
  check('Profil : nom/e-mail réels + reste indisponible', (await text()).includes('ZED TEST') && (await text()).includes('UNAVAILABLE'));
  await page.screenshot({ path: S + '/shots/profile.png' });
  await page.goBack();
  await tap('FRIENDS');
  check('Amis : indisponible, aucune requête /friends', (await text()).includes('FRIENDS: UNAVAILABLE') && !requests.some((u) => u.includes('/friends')));
  await page.goBack();

  // ---- Changer d'adresse connecté = déconnexion
  await tap('CHANGE ADDRESS');
  await page.getByText('Changer d\'adresse vous déconnecte', { exact: false }).first().waitFor().catch(() => {});
  await tap('RESET');
  await page.getByText(/Reconnectez-vous|enregistrée/i).first().waitFor();
  check('RESET : message de reconnexion', true);
  await page.waitForTimeout(500);
  const bodyNow = await text();
  check('changement d\'adresse : session fermée (retour au mode déconnecté)', bodyNow.includes('SETTINGS') && !bodyNow.includes('SIGN OUT'));
  const stored = await page.evaluate(() => localStorage.getItem('apiUrlOverride') || localStorage.getItem('@apiUrlOverride'));
  check('adresse réglée effacée du stockage', !stored);
  const tok = await page.evaluate(() => Object.keys(localStorage).filter((k) => /token/i.test(k)).map((k) => localStorage.getItem(k)).filter(Boolean));
  check('jeton de session effacé', tok.length === 0);
  await page.screenshot({ path: S + '/shots/after-reset.png' });

  check('aucune erreur console / page', errors.filter((e) => !/favicon|Failed to load resource/i.test(e)).length === 0);
  if (errors.length) console.log('  erreurs :', errors.slice(0, 5));
  console.log(failures ? `\n${failures} ÉCHEC(S)` : '\nTOUT OK');
  await browser.close();
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error('CRASH', e.message); process.exit(2); });
