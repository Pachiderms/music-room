import 'dotenv/config';
import { createServer } from 'http';

import { createApp } from './app';
import { initSocket } from './socket';

const PORT = process.env.PORT || 3000;

// Un secret absent ou trop court rend les jetons falsifiables : on refuse de démarrer.
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET doit être défini (32 caractères minimum).');
}

// Création du serveur HTTP natif
const httpServer = createServer(createApp());

// Initialisation de Socket.io
initSocket(httpServer);

// On lance httpServer et NON app.listen()
httpServer.listen({ port: PORT, host: '0.0.0.0' }, () => {
  console.log(`Backend running on port ${PORT}`);
});
