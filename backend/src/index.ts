import 'dotenv/config';
import cors from "cors";
import express from 'express';

import authRoutes from './routes/authRoutes';
import trackRoutes from './routes/trackRoutes';
import playlistRoutes from './routes/playlistRoutes';

const app = express();
const port = process.env.PORT || 3000;

app.use(cors({
    origin: "http://localhost:8081"
}));

app.use(express.json());

app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'music-room-backend',
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/tracks', trackRoutes);
app.use('/api/playlists', playlistRoutes);

app.listen(port, () => {
  console.log(`Backend running on port ${port}`);
});
