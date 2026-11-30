import { PrismaClient, Provider } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import bcrypt from 'bcrypt';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const adapter = new PrismaPg(pool);

// 3. Passer l'adaptateur au client
const prisma = new PrismaClient({ adapter });

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Le seed efface les données : refusé en production.');
  }

  const seedPassword = process.env.SEED_PASSWORD;
  if (!seedPassword || seedPassword.length < 12) {
    throw new Error(
      'SEED_PASSWORD (12 caractères minimum) doit être défini dans backend/.env.',
    );
  }

  await prisma.playlistItem.deleteMany();
  await prisma.musicTrack.deleteMany();
  await prisma.playlist.deleteMany();
  await prisma.user.deleteMany();

  console.log('🌱 Démarrage du seeding...');

  // Nettoyage des anciennes données
  await prisma.playlistItem.deleteMany();
  await prisma.playlist.deleteMany();
  await prisma.user.deleteMany();

  // Création du mot de passe haché
  const passwordHash = await bcrypt.hash(seedPassword, 10);

  // Création des deux utilisateurs de test
  const user1 = await prisma.user.create({
    data: {
      email: 'alex@example.com',
      passwordHash: passwordHash,
      name: 'Alex',
      emailVerified: true,
    },
  });

  const user2 = await prisma.user.create({
    data: {
      email: 'marie@example.com',
      passwordHash: passwordHash,
      name: 'Marie',
      emailVerified: true,
    },
  });

  console.log(`👤 Utilisateurs créés : ${user1.name} et ${user2.name}`);

  // Création d'une playlist de test avec l'ID utilisé par le mobile
  const playlist = await prisma.playlist.create({
    data: {
      id: '809790bb-d9db-43d7-b718-9d848c1a2d9e',
      title: 'Soirée Rock & Electro',
      ownerId: user1.id,
    },
  });

  console.log(`🎵 Playlist créée : ${playlist.title} (${playlist.id})`);

  const t1 = await prisma.musicTrack.create({
    data: {
      title: 'Track A',
      artist: 'Artist A',
      provider: Provider.DEEZER,
      providerId: '1001',
      duration: 200,
      url: 'https://www.deezer.com/track/1001',
    },
  });
  const t2 = await prisma.musicTrack.create({
    data: {
      title: 'Track B',
      artist: 'Artist B',
      provider: Provider.DEEZER,
      providerId: '1002',
      duration: 400,
      url: 'https://www.deezer.com/track/1002',
    },
  });

  const item1 = await prisma.playlistItem.create({
    data: {
      playlistId: playlist.id,
      trackId: t1.id,
      position: 1,
      addedById: user1.id,
      createdAt: new Date('2026-01-01T10:00:00Z'),
    },
  });

  const item2 = await prisma.playlistItem.create({
    data: {
      playlistId: playlist.id,
      trackId: t2.id,
      position: 2,
      addedById: user1.id,
      createdAt: new Date('2026-01-01T10:05:00Z'),
    },
  });
}

main()
  .catch((e) => {
    console.error('Erreur lors du seeding :', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
