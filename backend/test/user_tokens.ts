import { describe, it, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcrypt';
import { createHash } from 'node:crypto';

import prisma from '../src/prisma';
import { UserService } from '../src/services/userService';

const hash = (token: string) =>
  createHash('sha256').update(token).digest('hex');

describe('Jetons de réinitialisation et de vérification', () => {
  let userId: string;
  const oldPassword = 'ancien-mot-de-passe';
  const newPassword = 'nouveau-mot-de-passe';

  beforeEach(async () => {
    await prisma.passwordResetToken.deleteMany();
    await prisma.emailVerificationToken.deleteMany();
    await prisma.musicTrackVote.deleteMany();
    await prisma.playlistItem.deleteMany();
    await prisma.playlistMember.deleteMany();
    await prisma.playlist.deleteMany();
    await prisma.user.deleteMany();

    const user = await prisma.user.create({
      data: {
        email: 'reset@test.com',
        name: 'Reset',
        passwordHash: await bcrypt.hash(oldPassword, 4),
      },
    });
    userId = user.id;
  });

  after(async () => {
    await prisma.passwordResetToken.deleteMany();
    await prisma.emailVerificationToken.deleteMany();
  });

  const makeReset = (token: string, expiresAt: Date) =>
    prisma.passwordResetToken.create({
      data: { userId, tokenHash: hash(token), expiresAt },
    });

  const passwordOf = async () =>
    (await prisma.user.findUniqueOrThrow({ where: { id: userId } }))
      .passwordHash!;

  describe('resetPassword', () => {
    it('change le mot de passe avec un jeton valide, puis le consomme', async () => {
      await makeReset('jeton-valide', new Date(Date.now() + 60_000));

      await UserService.resetPassword('jeton-valide', newPassword);

      assert.ok(await bcrypt.compare(newPassword, await passwordOf()));
      assert.equal(await prisma.passwordResetToken.count(), 0);
    });

    it('refuse un jeton expiré et laisse le mot de passe intact', async () => {
      await makeReset('jeton-expire', new Date(Date.now() - 1000));

      await assert.rejects(
        UserService.resetPassword('jeton-expire', newPassword),
        /expiré/,
      );

      assert.ok(await bcrypt.compare(oldPassword, await passwordOf()));
      assert.equal(await prisma.passwordResetToken.count(), 1);
    });

    it('refuse un jeton inconnu', async () => {
      await assert.rejects(
        UserService.resetPassword('inconnu', newPassword),
        /invalide/,
      );
      assert.ok(await bcrypt.compare(oldPassword, await passwordOf()));
    });

    it('refuse de réutiliser un jeton déjà consommé', async () => {
      await makeReset('usage-unique', new Date(Date.now() + 60_000));
      await UserService.resetPassword('usage-unique', newPassword);

      await assert.rejects(
        UserService.resetPassword('usage-unique', 'troisieme-mot-de-passe'),
        /invalide/,
      );
      assert.ok(await bcrypt.compare(newPassword, await passwordOf()));
    });

    it('ne stocke que le hash du jeton, jamais le jeton', async () => {
      await makeReset('jeton-secret', new Date(Date.now() + 60_000));
      const row = await prisma.passwordResetToken.findFirstOrThrow();
      assert.notEqual(row.tokenHash, 'jeton-secret');
      assert.equal(row.tokenHash, hash('jeton-secret'));
    });
  });

  describe('verifyEmail', () => {
    const makeVerif = (token: string, expiresAt: Date) =>
      prisma.emailVerificationToken.create({
        data: { userId, tokenHash: hash(token), expiresAt },
      });

    it('vérifie l\'e-mail avec un jeton valide', async () => {
      await makeVerif('verif-valide', new Date(Date.now() + 60_000));
      await UserService.verifyEmail('verif-valide');
      const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
      assert.equal(user.emailVerified, true);
    });

    it('refuse un jeton expiré', async () => {
      await makeVerif('verif-expire', new Date(Date.now() - 1000));
      await assert.rejects(UserService.verifyEmail('verif-expire'), /expiré/);
      const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
      assert.equal(user.emailVerified, false);
    });
  });

  describe('loginUser', () => {
    it('refuse un compte dont l\'e-mail n\'est pas vérifié', async () => {
      await assert.rejects(
        UserService.loginUser('reset@test.com', oldPassword),
        /Erreur lors de la connexion/,
      );
    });

    it('refuse un mauvais mot de passe', async () => {
      await prisma.user.update({
        where: { id: userId },
        data: { emailVerified: true },
      });
      await assert.rejects(
        UserService.loginUser('reset@test.com', 'faux'),
        /Erreur lors de la connexion/,
      );
    });

    it('délivre un JWT pour un compte vérifié', async () => {
      await prisma.user.update({
        where: { id: userId },
        data: { emailVerified: true },
      });
      const token = await UserService.loginUser('reset@test.com', oldPassword);
      assert.equal(typeof token, 'string');
      assert.equal(token.split('.').length, 3);
    });
  });
});
