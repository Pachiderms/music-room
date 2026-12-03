// SERVEUR SIMULÉ (test local uniquement) : implémente les routes PROPOSÉES de
// docs/frontend-backend-contracts.md et fournit des `previewUrl` vers de vrais fichiers audio.
// Ce n'est PAS le back-end réel : tout résultat obtenu ici est « testé avec simulation ».
const path = require('path'), fs = require('fs'), http = require('http');
const BACK = path.join(__dirname, '../../backend/node_modules'); // dépendances du back-end : rien de plus à installer
const express = require(BACK + '/express'), { Server } = require(BACK + '/socket.io');
const os = require('os');
// Trois sons purs (WAV mono 8 kHz) générés au démarrage : 4 s, 6 s et 5 s.
const AUDIO = path.join(os.tmpdir(), 'music-room-e2e-audio');
fs.mkdirSync(AUDIO, { recursive: true });
function tone(name, seconds, hz) {
  const n = 8000 * seconds, buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(8000, 24); buf.writeUInt32LE(16000, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(8000 * Math.sin((2 * Math.PI * hz * i) / 8000)), 44 + i * 2);
  fs.writeFileSync(path.join(AUDIO, name), buf);
}
tone('a.wav', 4, 440); tone('b.wav', 6, 554); tone('d.wav', 5, 660);
const PORT = +process.argv[2] || 3100, HOST = `http://localhost:${PORT}`;

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const TOKEN = `${b64({ alg: 'none' })}.${b64({ userId: 'u1', v: 0 })}.x`;
const USER = { id: 'u1', email: 'mock@example.org', name: 'Mock User' };
const track = (n, previewUrl, extra = {}) => ({ id: 't' + n, title: 'Mock ' + n, artist: 'Artiste ' + n, album: 'Album', duration: 5, provider: 'DEEZER', providerId: String(n), url: 'https://www.deezer.com/track/' + n, coverImageUrl: null, previewUrl, ...extra });
const mkItem = (n, previewUrl, position) => ({ id: 'i' + n, position, addedById: 'u1', track: track(n, previewUrl), votes: [] });

let room, profile, friends;
const friend = { id: 'f1', name: 'Ami Un', email: 'ami@example.org' };
const calls = []; // journal des corps reçus, relu par les tests
const reset = () => {
  room = { id: 'r1', title: 'Mock Room', isPublic: true, ownerId: 'u1', createdAt: new Date().toISOString(), role: 'OWNER', type: 'EVENT', license: 'GEO_TIME', startsAt: null, endsAt: new Date(Date.now() + 86400e3).toISOString(),
    items: [mkItem(1, HOST + '/audio/a.wav', 1), mkItem(2, HOST + '/audio/b.wav', 2), mkItem(3, null, 3), mkItem(4, HOST + '/audio/d.wav', 4)] };
  calls.length = 0;
  profile = { publicInfo: '', friendsInfo: '', privateInfo: '', musicPreferences: [] };
  friends = { friends: [], incoming: [{ id: 'q1', from: friend, to: USER }], outgoing: [] };
};
reset();
const sorted = () => [...room.items].sort((a, b) => a.position - b.position);
const renumber = (list) => { list.forEach((it, i) => (it.position = i + 1)); room.items = list; };

const app = express();
app.use((req, res, next) => { res.set({ 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }); req.method === 'OPTIONS' ? res.sendStatus(204) : next(); });
app.use(express.json());

// Audio avec prise en charge des Range (nécessaire pour le seek dans les navigateurs).
app.get('/audio/:f', (req, res) => {
  const file = path.join(AUDIO, path.basename(req.params.f)); if (!fs.existsSync(file)) return res.sendStatus(404);
  const size = fs.statSync(file).size; const range = req.headers.range;
  if (!range) { res.set({ 'Content-Type': 'audio/wav', 'Content-Length': size, 'Accept-Ranges': 'bytes' }); return fs.createReadStream(file).pipe(res); }
  const [s, e] = range.replace('bytes=', '').split('-'); const start = +s, end = e ? +e : size - 1;
  res.status(206).set({ 'Content-Type': 'audio/wav', 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 });
  fs.createReadStream(file, { start, end }).pipe(res);
});

app.get('/__calls', (_q, res) => res.json(calls));
app.post('/__reset', (_q, res) => { reset(); res.sendStatus(204); });
app.post('/__broken-preview', (_q, res) => { room.items.find((i) => i.id === 'i1').track.previewUrl = HOST + '/audio/missing.wav'; res.sendStatus(204); });

const api = express.Router();
api.post('/auth/login', (_q, res) => res.json({ token: TOKEN, user: USER }));
api.post('/auth/logout', (_q, res) => res.sendStatus(204));
api.post('/auth/google/link', (q, res) => { calls.push({ route: 'google/link', body: q.body }); res.sendStatus(204); });
api.get('/users/playlists', (_q, res) => res.json([{ id: room.id, title: room.title, isPublic: room.isPublic, createdAt: room.createdAt, type: room.type, license: room.license }]));
api.get('/playlists/discover', (q, res) => {
  const page2 = q.query.cursor === 'c2';
  res.json({ items: [{ id: page2 ? 'r9' : 'r1', title: page2 ? 'Page deux' : 'Page une', isPublic: true, createdAt: room.createdAt }], nextCursor: page2 ? null : 'c2' });
});
api.get('/playlists/:id', (_q, res) => res.json({ ...room, items: sorted() }));
api.post('/playlists', (q, res) => { calls.push({ route: 'create', body: q.body }); res.status(201).json({ id: 'r2', title: q.body.title, isPublic: q.body.isPublic, createdAt: new Date().toISOString(), ...q.body }); });
api.post('/playlists/:id/items/:itemId/vote', (q, res) => {
  calls.push({ route: 'vote', body: q.body });
  const it = room.items.find((i) => i.id === q.params.itemId);
  room.items.forEach((i) => { if (i !== it) i.votes = i.votes.filter((v) => v.userId !== 'u1'); });
  it.votes = it.votes.some((v) => v.userId === 'u1') ? it.votes.filter((v) => v.userId !== 'u1') : [...it.votes, { userId: 'u1' }];
  renumber([...room.items].sort((a, b) => b.votes.length - a.votes.length || a.position - b.position));
  io.to('playlist:' + room.id).emit('track_reordered', { playlistId: room.id, items: sorted() });
  res.json({ items: sorted() });
});
api.patch('/playlists/:id/items/:itemId/position', (q, res) => {
  calls.push({ route: 'move', body: q.body });
  const list = sorted(); const from = list.findIndex((i) => i.id === q.params.itemId);
  const [moved] = list.splice(from, 1); list.splice(q.body.position - 1, 0, moved); renumber(list);
  io.to('playlist:' + room.id).emit('track_reordered', { playlistId: room.id, items: sorted() });
  res.json({ items: sorted() });
});
api.get('/playlists/:id/members', (_q, res) => res.json({ owner: USER, members: [] }));
api.get('/users/me/profile', (_q, res) => res.json(profile));
api.put('/users/me/profile', (q, res) => { calls.push({ route: 'profile', body: q.body }); profile = q.body; res.json(profile); });
api.get('/friends', (_q, res) => res.json(friends));
api.post('/friends/requests', (q, res) => { calls.push({ route: 'friend-request', body: q.body }); friends.outgoing.push({ id: 'q2', from: USER, to: { id: 'f2', name: 'Autre', email: q.body.email } }); res.sendStatus(201); });
api.post('/friends/requests/:id/accept', (q, res) => { calls.push({ route: 'friend-accept', id: q.params.id }); friends = { ...friends, friends: [friend], incoming: [] }; res.sendStatus(204); });
api.get('/ping', (_q, res) => res.status(404).json({ error: 'Route introuvable.' }));
app.use('/api', api);
app.use((_q, res) => res.status(404).json({ error: 'Route introuvable.' }));

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });
io.on('connection', (s) => { s.on('join_playlist', (id) => s.join('playlist:' + id)); s.on('leave_playlist', (id) => s.leave('playlist:' + id)); });
server.listen(PORT, () => console.log('mock on', PORT));
