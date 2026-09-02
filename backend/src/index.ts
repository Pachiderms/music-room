import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { initSocket } from './socket';

import authRoutes from './routes/authRoutes';
import trackRoutes from './routes/trackRoutes';
import playlistRoutes from './routes/playlistRoutes';

const app = express();

app.use(
  cors({
    origin: [
      'http://localhost:8081',
      'http://localhost:19006',
      'http://localhost:3000',
    ],
    credentials: true,
  }),
);
const port = process.env.PORT || 3000;

app.use(express.json());

// Routes REST
app.use('/api/auth', authRoutes);
app.use('/api/tracks', trackRoutes);
app.use('/api/playlists', playlistRoutes);

// Création du serveur HTTP natif
const httpServer = createServer(app);

// Initialisation de Socket.io
initSocket(httpServer);

// On lance httpServer et NON app.listen()
httpServer.listen(port, () => {
  console.log(`Backend running on port ${port}`);
});

httpServer.on('add_vote_to_track', (playlistId: string, trackId: string) => {
  console.log(
    `Vote ajouté pour le morceau ${trackId} dans la playlist ${playlistId}`,
  );
});

httpServer.on('track_reordered', (playlistId: string, items: any[]) => {
  console.log(`Ordre des morceaux réordonné dans la playlist ${playlistId}`);
  console.log('Nouvel ordre des morceaux :', items);
});

httpServer.on(
  'remove_vote_from_track',
  (playlistId: string, trackId: string) => {
    console.log(
      `Vote retiré pour le morceau ${trackId} dans la playlist ${playlistId}`,
    );
  },
);

httpServer.on('track_added', (playlistId: string, trackId: string) => {
  console.log(`Morceau ${trackId} ajouté à la playlist ${playlistId}`);
});

httpServer.on('track_rmoved', (playlistId: string, trackId: string) => {
  console.log(`Morceau ${trackId} retiré de la playlist ${playlistId}`);
});
