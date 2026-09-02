import { Server as HTTPServer } from 'http';
import { Server, Socket } from 'socket.io';

let io: Server | null = null;

export const initSocket = (httpServer: HTTPServer): Server => {
  io = new Server(httpServer, {
    cors: {
      origin: ['http://localhost:8081', 'http://localhost:19006'],
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket: Socket) => {
    console.log(`Client connecté : ${socket.id}`);

    socket.on('join_playlist', (playlistId: string) => {
      socket.join(`playlist:${playlistId}`);
      console.log(`Client ${socket.id} a rejoint la playlist ${playlistId}`);
    });

    socket.on('leave_playlist', (playlistId: string) => {
      socket.leave(`playlist:${playlistId}`);
    });

    socket.on('disconnect', () => {
      console.log(`Client déconnecté : ${socket.id}`);
    });
  });

  io.on('add_vote_to_track', (playlistId: string, trackId: string) => {
    io?.to(`playlist:${playlistId}`).emit('vote_added', {
      playlistId,
      trackId,
    });
  });

  io.on('track_reordered', (playlistId: string, items: any[]) => {
    io?.to(`playlist:${playlistId}`).emit('tracks_reordered', {
      playlistId,
      items,
    });
  });

  io.on('remove_vote_from_track', (playlistId: string, trackId: string) => {
    io?.to(`playlist:${playlistId}`).emit('vote_removed', {
      playlistId,
      trackId,
    });
  });

  io.on('track_added', (playlistId: string, trackId: string) => {
    io?.to(`playlist:${playlistId}`).emit('track_added', {
      playlistId,
      trackId,
    });
  });

  io.on('track_rmoved', (playlistId: string, trackId: string) => {
    io?.to(`playlist:${playlistId}`).emit('track_removed', {
      playlistId,
      trackId,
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
