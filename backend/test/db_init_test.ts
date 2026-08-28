import { test, before, after } from 'node:test';

import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { assert } from 'node:console';

const connectionString = process.env.DATABASE_URL;

const pool = new Pool({ connectionString });

const adapter = new PrismaPg(pool)

const prisma = new PrismaClient({ adapter });

async function cleanDatabase() {
  // Supprime dans l'ordre inverse des dépendances (clefs étrangères)
  await prisma.user.deleteMany();
}

before(async () => {
  await cleanDatabase(); // DB propre avant les tests
});

after(async () => {
  await cleanDatabase(); // DB propre après les tests
  await prisma.$disconnect();
  await pool.end(); // Ferme les connexions pg pour éviter que le processus plante
});

test('Création de 15 utilisateurs', async () => {
  for (let i = 0; i < 15; i++) {
      const user = await prisma.user.create({
        data: { email: `test${i}@example.com`, name: `TestUser_${i}` },
      });
  }

  const users = await prisma.user.findMany();
  console.log('Tous les utilisateurs :', users);
  
  const userCount = await prisma.user.count();
  assert(userCount == 15);
});