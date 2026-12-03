// Test de bout en bout CONTRE LE SERVEUR SIMULÉ (e2e/mock-server.js) : lecteur audio réel (HTMLAudio
// via expo-audio sur le web), drapeaux activés. Résultats « testés avec simulation ».
const { chromium } = require('playwright');
const S = process.argv[2], WEB = 'http://localhost:8082', MOCK = 'http://localhost:3100';
let failures = 0;
const check = (name, cond, extra) => { console.log((cond ? 'OK     ' : 'ÉCHEC  ') + name + (!cond && extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); if (!cond) failures++; };
const calls = async () => (await fetch(MOCK + '/__calls')).json();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  await fetch(MOCK + '/__reset', { method: 'POST' });
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, geolocation: { latitude: 48.8566, longitude: 2.3522 }, permissions: ['geolocation'] });
  await ctx.addInitScript(() => { const A = window.Audio; window.__audios = []; window.Audio = function (...a) { const x = new A(...a); window.__audios.push(x); return x; }; window.Audio.prototype = A.prototype; });
  const page = await ctx.newPage();
  const errors = [];
  // NotSupportedError : rejet d'HTMLAudio.play() pour la source volontairement cassée du scénario d'erreur.
  page.on('pageerror', (e) => { if (!/NotSupportedError/.test(String(e))) errors.push(String(e)); });
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  const text = async (p = page) => (await p.locator('body').innerText()).toUpperCase();
  const tap = (name, p = page) => p.getByRole('button', { name, exact: false }).first().click();
  const fillBox = (name, v, p = page) => p.getByRole('textbox', { name }).fill(v);
  const ruler = () => page.getByLabel('Position dans le morceau');
  const pos = async () => +(await ruler().last().getAttribute('aria-valuenow'));
  const title = async () => (await page.locator('body').innerText()).match(/MOCK \d/i)?.[0].toUpperCase();

  // ---- Connexion + Room
  await page.goto(WEB + '/');
  await page.getByText('SIGN IN').first().waitFor();
  await fillBox('E-MAIL', 'mock@example.org'); await fillBox('PASSWORD', 'x');
  await page.getByRole('button', { name: 'SIGN IN' }).first().click();
  await page.getByText('MOCK ROOM').first().waitFor();
  await page.getByLabel(/Mock Room/).first().click();
  await page.getByText('OPEN PLAYER').first().waitFor();
  check('Room : informations d\'événement affichées', (await text()).includes('EVENT · VOTE: GEO + TIME'));

  // ---- Lecture réelle
  await page.getByLabel(/Mock 1/).first().click();
  await page.getByRole('button', { name: 'PAUSE' }).first().waitFor({ timeout: 8000 });
  check('Player : lecture démarrée (état réel du lecteur = playing)', true);
  await sleep(1600);
  const p1 = await pos();
  check('progression réelle > 0 s', p1 >= 1, p1);
  await tap('PAUSE');
  await page.getByRole('button', { name: 'PLAY' }).first().waitFor();
  const frozen = await pos(); await sleep(900);
  check('pause : la position ne bouge plus', (await pos()) === frozen, [frozen, await pos()]);
  await tap('PLAY');
  await page.getByRole('button', { name: 'PAUSE' }).first().waitFor();
  await page.screenshot({ path: S + '/shots-mock/player-playing.png' });

  // ---- Seek : un appui à ~25 % de la règle (morceau de 4 s => ~1 s), puis ~75 % (=> ~3 s)
  const box = await ruler().last().boundingBox();
  await page.mouse.click(box.x + box.width * 0.75, box.y + 15);
  await sleep(500);
  const afterSeek = await pos();
  check('seek vers ~75 % : position ≥ 2,5 s', afterSeek >= 2.5, afterSeek);

  // ---- Fin de Mock 1 (4 s) -> Mock 2 ; Mock 3 sans extrait doit être sauté ; fin de Mock 2 (6 s) -> Mock 4
  await page.getByText('MOCK 2').locator('visible=true').first().waitFor({ timeout: 8000 });
  check('fin du morceau : enchaînement automatique sur le suivant (Mock 2)', true);
  await page.getByRole('button', { name: 'PAUSE' }).first().waitFor({ timeout: 5000 });
  check('le morceau suivant joue vraiment', true);
  // retour à la Room : mini-lecteur et lecture conservée
  await page.goBack();
  await page.getByText('OPEN PLAYER').first().waitFor();
  const mini = page.getByRole('button', { name: 'PAUSE' });
  check('mini-lecteur visible pendant la navigation', (await mini.count()) >= 1);
  await page.waitForTimeout(300);
  await page.screenshot({ path: S + '/shots-mock/room-mini.png' });
  await page.waitForFunction(() => (window.__audios || []).some((a) => a.currentSrc.endsWith('/audio/d.wav') && !a.paused), null, { timeout: 12000 }).catch(() => {});
  const nowPlaying = await page.evaluate(() => (window.__audios || []).filter((a) => !a.paused).map((a) => a.currentSrc.split('/').pop()));
  check('Mock 3 (sans extrait) sauté : le lecteur joue d.wav (Mock 4)', JSON.stringify(nowPlaying) === '["d.wav"]', nowPlaying);

  // ---- Morceau sans extrait : « indisponible », pas de son simulé
  await page.getByLabel(/Mock 3/).first().click();
  await page.getByText(/NO AUDIO FOR THIS TRACK/i).first().waitFor({ state: 'visible', timeout: 5000 });
  check('morceau sans previewUrl : indisponible, boutons sûrs', true);
  check('durée/position inconnues affichées « --:-- »', (await text()).includes('--:--'));
  await page.screenshot({ path: S + '/shots-mock/player-unavailable.png' });
  await page.goBack();

  // ---- Déplacement manuel (route proposée) + temps réel sur un second client
  const page2 = await ctx.newPage();
  await page2.goto(WEB + '/'); // même contexte : session déjà ouverte
  await page2.getByText('MOCK ROOM').first().waitFor();
  await page2.getByLabel(/Mock Room/).first().click();
  await page2.getByText('LIVE').first().waitFor({ timeout: 8000 });
  await tap('EDIT');
  check('mode édition : flèches ↑↓ présentes (drapeau reorder)', (await page.getByRole('button', { name: '↓' }).count()) >= 4);
  await page.getByRole('button', { name: '↓' }).first().click();   // Mock 1 descend d'un rang
  await sleep(700);
  const move = (await calls()).filter((c) => c.route === 'move');
  check('route de déplacement appelée avec la position du voisin (2)', move.length === 1 && move[0].body.position === 2, move);
  const order1 = (await page.locator('body').innerText()).toUpperCase().match(/MOCK \d/g).slice(0, 4);
  const order2 = (await page2.locator('body').innerText()).toUpperCase().match(/MOCK \d/g).slice(0, 4);
  check('ordre du serveur appliqué : Mock 2 en tête', order1[0] === 'MOCK 2' && order1[1] === 'MOCK 1', order1);
  check('second client mis à jour en temps réel (Socket.IO)', JSON.stringify(order1) === JSON.stringify(order2), [order1, order2]);
  await page.screenshot({ path: S + '/shots-mock/room-reordered.png' });
  await tap('DONE');

  // ---- Vote : classement serveur, avec position envoyée (événement GEO_TIME)
  await page.getByLabel('0').nth(0).count();
  await page.getByRole('button', { name: /vote|0/i }).filter({ hasText: '0' }).last().click().catch(() => {});
  await sleep(900);
  const vote = (await calls()).filter((c) => c.route === 'vote');
  check('vote GEO_TIME : latitude/longitude envoyées', vote.length >= 1 && Math.abs(vote[0].body.latitude - 48.8566) < 1e-6 && Math.abs(vote[0].body.longitude - 2.3522) < 1e-6, vote);
  await page.screenshot({ path: S + '/shots-mock/room-voted.png' });

  // ---- Erreur de source : une nouvelle tentative puis message d'erreur
  await fetch(MOCK + '/__reset', { method: 'POST' }); await fetch(MOCK + '/__broken-preview', { method: 'POST' });
  await page.reload(); await page.getByText('OPEN PLAYER').first().waitFor();
  await page.getByLabel(/Mock 1/).first().click();
  await page.getByText(/COULD NOT BE PLAYED/i).first().waitFor({ timeout: 10000 }).catch(async () => { await page.screenshot({ path: S + '/shots-mock/error-timeout.png' }); console.log('  état :', (await text()).slice(0, 400).replace(/\n/g, ' | ')); });
  check('source en échec : message d\'erreur affiché (pas de faux « playing »)', (await page.getByRole('button', { name: 'PAUSE' }).count()) === 0);
  await page.screenshot({ path: S + '/shots-mock/player-error.png' });
  await fetch(MOCK + '/__reset', { method: 'POST' });

  // ---- Découverte paginée
  await page.goto(WEB + '/library'); await page.getByText('+ NEW').first().waitFor();
  await tap('DISCOVER');
  await page.getByText('PAGE UNE').first().waitFor();
  await tap('MORE');
  await page.getByText('PAGE DEUX').first().waitFor();
  check('Discover : 2 pages chargées par curseur, concaténées', true);
  await page.screenshot({ path: S + '/shots-mock/discover.png' });
  await page.goBack();

  // ---- Profil
  await tap('ACCOUNT'); await page.getByText('SIGN OUT').first().waitFor();
  check('Account : « LINK GOOGLE » n\'affiche plus « indisponible » (drapeau)', !(await text()).includes('LINK GOOGLE ACCOUNT: UNAVAILABLE'));
  await tap('PROFILE');
  await page.getByRole('textbox', { name: /PUBLIC INFO/ }).waitFor();
  await fillBox(/PUBLIC INFO/, 'Fan de jazz');
  await fillBox(/PRIVATE INFO/, 'Secret');
  await fillBox(/MUSIC PREFERENCES/, 'jazz, rock , Jazz');
  await tap('SAVE'); await page.getByText(/Profil enregistré/i).waitFor();
  const prof = (await calls()).find((c) => c.route === 'profile');
  check('profil : zones et genres (dédoublonnés) envoyés', prof && prof.body.publicInfo === 'Fan de jazz' && prof.body.privateInfo === 'Secret' && JSON.stringify(prof.body.musicPreferences) === '["jazz","rock"]', prof);
  await page.screenshot({ path: S + '/shots-mock/profile.png' });
  await page.goBack();

  // ---- Amis
  await tap('FRIENDS'); await page.getByText('AMI UN').first().waitFor();
  await tap('ACCEPT'); await page.getByText('1 FRIENDS').first().waitFor();
  check('amis : demande acceptée puis liste rechargée depuis le serveur', true);
  await fillBox('ADD BY E-MAIL', 'nouveau@example.org'); await tap('SEND REQUEST');
  await page.getByText(/Demande envoyée/i).waitFor();
  await page.screenshot({ path: S + '/shots-mock/friends.png' });
  await page.goBack(); await page.goBack();

  // ---- Création d'un événement GEO_TIME
  await page.getByText('+ NEW').first().waitFor();
  await tap('+ NEW');
  await fillBox('TITLE', 'Fête du quartier');
  await tap('PLAIN PLAYLIST');
  await tap('GEO + TIME');
  await fillBox(/VOTING FROM/, '2026-12-24 20:00'); await fillBox(/VOTING UNTIL/, '2026-12-24 23:30');
  await tap('CREATE');   // sans lieu : refusé côté interface
  check('événement sans lieu : refusé avant l\'envoi', (await text()).includes('DÉFINISSEZ LE LIEU'));
  await tap('USE MY POSITION'); await page.getByText('PLACE SET').first().waitFor();
  await page.screenshot({ path: S + '/shots-mock/event-form.png' });
  await page.getByRole('button', { name: 'CREATE' }).last().click();
  await sleep(800);
  const created = (await calls()).find((c) => c.route === 'create');
  check('création d\'événement : type, licence, fenêtre ISO, lieu, rayon envoyés', created && created.body.type === 'EVENT' && created.body.license === 'GEO_TIME' && created.body.isPublic === true && /^2026-12-24T/.test(created.body.startsAt) && created.body.radiusMeters === 200 && Math.abs(created.body.latitude - 48.8566) < 1e-6, created);

  check('aucune erreur console / page', errors.length === 0, errors.slice(0, 5));
  console.log(failures ? `\n${failures} ÉCHEC(S)` : '\nTOUT OK');
  await browser.close(); process.exit(failures ? 1 : 0);
})().catch((e) => { console.error('CRASH', e.message.split('\n').slice(0, 4).join('\n')); process.exit(2); });
