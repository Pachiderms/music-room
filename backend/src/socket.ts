import { Server as HTTPServer } from 'http';
import { Server, Socket } from 'socket.io';
import { verifyToken } from './authMiddleware';
import { isOriginAllowed } from './config';

import { PlaylistService } from './services/playlistService';

let io: Server | null = null;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v);

export const initSocket = (httpServer: HTTPServer): Server => {
  io = new Server(httpServer, {
    cors: {
      origin: (origin, cb) => cb(null, isOriginAllowed(origin)),
      methods: ['GET', 'POST'],
    },
    // Aucun message client volumineux n'est attendu.
    maxHttpBufferSize: 10_000,
  });

  // Vérification du JWT avant d'accepter la connexion Socket.IO
  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;

    if (typeof token !== 'string' || !token) {
      return next(new Error('Authentication required'));
    }

    try {
      // Même contrôle que l'API REST : signature, expiration et session non révoquée.
      const { userId } = await verifyToken(token, process.env.JWT_SECRET);
      socket.data.userId = userId;
      next();
    } catch (error) {
      return next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    console.log(`Client connecté : ${socket.id}`);

    socket.on(
      'join_playlist',
      async (playlistId: unknown) => {
        try {
          if (!isUuid(playlistId)) {
            socket.emit('playlist_error', { error: 'Identifiant invalide.' });
            return;
          }

          const userId = socket.data.userId;

          const access =
            await PlaylistService.getPlaylistAccess(
              playlistId,
              userId,
            );

          if (
            !PlaylistService.canViewPlaylist(
              access.playlist.isPublic,
              access.role,
            )
          ) {
            socket.emit('playlist_error', {
              error: 'Accès interdit.',
            });

            return;
          }

          socket.join(`playlist:${playlistId}`);

          console.log(
            `Client ${socket.id} a rejoint la playlist ${playlistId}`,
          );
        } catch (error) {
          socket.emit('playlist_error', {
            error: 'Impossible de rejoindre cette playlist.',
          });
        }
      },
    );

    socket.on('leave_playlist', (playlistId: unknown) => {
      if (isUuid(playlistId)) socket.leave(`playlist:${playlistId}`);
    });

    socket.on('disconnect', () => {
      console.log(`Client déconnecté : ${socket.id}`);
    });
  });

  return io;
};

export const getIO = (): Server => {
  if (!io) {
    throw new Error("Socket.io n'a pas été initialisé !");
  }

  return io;
};

// Fait quitter la room de la playlist aux sockets qui n'y ont plus accès (membre retiré,
// playlist devenue privée). Passe par l'adaptateur Socket.IO : valable avec plusieurs instances.
export const revalidateRoom = async (playlistId: string): Promise<void> => {
  if (!io) return;

  const room = `playlist:${playlistId}`;
  const sockets = await io.in(room).fetchSockets();

  for (const socket of sockets) {
    try {
      const access = await PlaylistService.getPlaylistAccess(
        playlistId,
        socket.data.userId,
      );
      if (!PlaylistService.canViewPlaylist(access.playlist.isPublic, access.role)) {
        socket.leave(room);
      }
    } catch {
      // Playlist supprimée ou erreur : par prudence, on retire le socket.
      socket.leave(room);
    }
  }
};
