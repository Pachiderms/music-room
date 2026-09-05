import { Server as HTTPServer } from 'http';
import { Server, Socket } from 'socket.io';

let io: Server | null = null;

export const initSocket = (httpServer: HTTPServer): Server => {
  io = new Server(httpServer, {
    cors: {
      origin: true,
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

  return io;
};

export const getIO = (): Server => {
  if (!io) {
    throw new Error("Socket.io n'a pas été initialisé !");
  }
  return io;
};
