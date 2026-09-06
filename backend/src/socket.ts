import { Server as HTTPServer } from 'http';
import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';

import { PlaylistService } from './services/playlistService';

let io: Server | null = null;

export const initSocket = (httpServer: HTTPServer): Server => {
  io = new Server(httpServer, {
    cors: {
      origin: true,
      methods: ['GET', 'POST'],
    },
  });

  // Vérification du JWT avant d'accepter la connexion Socket.IO
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(new Error('Authentication required'));
    }

    try {
      const jwtSecret = process.env.JWT_SECRET;

      if (!jwtSecret) {
        return next(new Error('JWT_SECRET is missing'));
      }

      const decoded = jwt.verify(token, jwtSecret);

      if (
        typeof decoded === 'string' ||
        !decoded.userId
      ) {
        return next(new Error('Invalid token'));
      }

      socket.data.userId = decoded.userId;

      next();
    } catch (error) {
      return next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    console.log(`Client connecté : ${socket.id}`);

    socket.on(
      'join_playlist',
      async (playlistId: string) => {
        try {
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

    socket.on('leave_playlist', (playlistId: string) => {
      socket.leave(`playlist:${playlistId}`);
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