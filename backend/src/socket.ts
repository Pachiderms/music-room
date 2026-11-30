import { Server as HTTPServer } from 'http';
import { Server, Socket } from 'socket.io';
import { verifyToken } from './authMiddleware';
import { isOriginAllowed } from './config';
import { clientFromObject, logAction } from './logger';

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

    const client = clientFromObject(socket.handshake.auth?.client);
    const base = { type: 'socket', ip: socket.handshake.address, client };

    if (typeof token !== 'string' || !token) {
      logAction({ ...base, level: 'warn', event: 'auth_failed', reason: 'missing_token' });
      return next(new Error('Authentication required'));
    }

    try {
      // Même contrôle que l'API REST : signature, expiration et session non révoquée.
      const { userId } = await verifyToken(token, process.env.JWT_SECRET);
      socket.data.userId = userId;
      socket.data.client = client;
      socket.data.ip = socket.handshake.address;
      next();
    } catch (error) {
      logAction({ ...base, level: 'warn', event: 'auth_failed', reason: 'invalid_token' });
      return next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const log = (event: string, extra: Record<string, unknown> = {}, level = 'info') =>
      logAction({
        type: 'socket',
        level,
        event,
        userId: socket.data.userId,
        ip: socket.data.ip,
        client: socket.data.client,
        ...extra,
      });

    log('connect');

    socket.on(
      'join_playlist',
      async (playlistId: unknown) => {
        try {
          if (!isUuid(playlistId)) {
            log('join_playlist', { granted: false, reason: 'invalid_id' }, 'warn');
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
            log('join_playlist', { playlistId, granted: false, reason: 'forbidden' }, 'warn');
            socket.emit('playlist_error', {
              error: 'Accès interdit.',
            });

            return;
          }

          socket.join(`playlist:${playlistId}`);
          log('join_playlist', { playlistId, granted: true });
        } catch (error) {
          log('join_playlist', { playlistId, granted: false, reason: 'error' }, 'warn');
          socket.emit('playlist_error', {
            error: 'Impossible de rejoindre cette playlist.',
          });
        }
      },
    );

    socket.on('leave_playlist', (playlistId: unknown) => {
      if (isUuid(playlistId)) {
        socket.leave(`playlist:${playlistId}`);
        log('leave_playlist', { playlistId });
      }
    });

    socket.on('disconnect', () => {
      log('disconnect');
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

// Diffusion temps réel « au mieux » : l'écriture en base a déjà réussi, une diffusion impossible
// (Socket.IO non initialisé, erreur de l'adaptateur) ne doit pas transformer un succès en erreur 500.
export const emitToPlaylist = (playlistId: string, event: string, payload: unknown): void => {
  try {
    getIO().to(`playlist:${playlistId}`).emit(event, payload);
  } catch (error) {
    console.error(`Diffusion Socket.IO impossible (${event}) :`, error);
  }
};
