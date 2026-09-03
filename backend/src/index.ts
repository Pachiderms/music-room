import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { initSocket } from './socket';

import authRoutes from './routes/authRoutes';
import trackRoutes from './routes/trackRoutes';
import playlistRoutes from './routes/playlistRoutes';
import userRoutes from './routes/userRoutes';

const app = express();

app.use(
  cors({
    origin: true,
    credentials: true,
  }),
);
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Routes REST
app.use('/api/auth', authRoutes);
app.use('/api/tracks', trackRoutes);
app.use('/api/playlists', playlistRoutes);
app.use('/api/users', userRoutes);
// Création du serveur HTTP natif
const httpServer = createServer(app);

// Initialisation de Socket.io
initSocket(httpServer);

// On lance httpServer et NON app.listen()
httpServer.listen({ port: PORT, host: '0.0.0.0' }, () => {
  console.log(`Backend running on port ${PORT}`);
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

httpServer.on('track_removed', (playlistId: string, trackId: string) => {
  console.log(`Morceau ${trackId} retiré de la playlist ${playlistId}`);
});
