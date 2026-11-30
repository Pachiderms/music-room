import bcrypt from 'bcrypt';
import prisma from '../prisma';
import jwt from 'jsonwebtoken';

import { randomBytes, createHash } from "crypto";
import { EmailService } from "./emailService";

import { GoogleAuthService } from "./googleAuthService";

// Hash factice : comparé quand l'e-mail est inconnu, pour que le temps de réponse
// ne révèle pas si un compte existe.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= bcrypt.hash('mot-de-passe-factice', 10));

export class AuthError extends Error {}

const publicUserSelect = {
  id: true,
  email: true,
  emailVerified: true,
  name: true,
  createdAt: true,
} as const;

export class UserService {
  static async createUser(data: {
    email: string;
    password?: string;
    name: string;
  }) {
    const existingUser = await prisma.user.findUnique({
      where: { email: data.email },
    });

    if (existingUser) {
      throw new Error('Un utilisateur avec cet email existe déjà.');
    }

    let passwordHash: string | undefined = undefined;
    if (data.password) {
      passwordHash = await bcrypt.hash(data.password, 10);
    }

    const user = await prisma.user.create({
      data: {
        email: data.email,
        name: data.name,
        passwordHash,
      },
      select: {
        id: true,
        email: true,
        name: true,
        createdAt: true,
      },
    });

    const verificationToken =
      await this.createEmailVerificationToken(user.id);

    await EmailService.sendVerificationEmail(
      user.email,
      verificationToken,
    );

    return user;
  }

  static async loginUser(email: string, password: string) {
    const user = await prisma.user.findUnique({ where: { email } });

    // Toujours une comparaison bcrypt, que le compte existe ou non.
    const isPasswordValid = await bcrypt.compare(
      password,
      user?.passwordHash ?? (await getDummyHash()),
    );

    if (!user || !user.passwordHash || !isPasswordValid) {
      throw new AuthError('Email ou mot de passe incorrect.');
    }

    // Révélé seulement après un mot de passe correct : n'aide pas à énumérer les comptes.
    if (!user.emailVerified) {
      throw new AuthError('Email not verified');
    }

    return this.generateJWT(user.id, user.tokenVersion);
  }

  static async generateJWT(userId: string, tokenVersion: number) {
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      throw new Error('JWT_SECRET is missing');
    }

    return jwt.sign({ userId, v: tokenVersion }, jwtSecret, {
      expiresIn: '1h',
      algorithm: 'HS256',
    });
  }

  // Révoque tous les jetons déjà émis pour cet utilisateur (déconnexion partout).
  static async revokeSessions(userId: string) {
    await prisma.user.update({
      where: { id: userId },
      data: { tokenVersion: { increment: 1 } },
    });
  }

  static async getUserByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email },
      select: publicUserSelect,
    });
  }

  static async getUserPlaylists(userId: string) {
    return prisma.playlist.findMany({
      where: { ownerId: userId },
      select: {
        id: true,
        title: true,
        isPublic: true,
        createdAt: true,
      },
    });
  }

  static async createEmailVerificationToken(userId: string) {
    const token = randomBytes(32).toString("hex");

    const tokenHash = createHash("sha256")
      .update(token)
      .digest("hex");

    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await prisma.emailVerificationToken.upsert({
      where: { userId },
      update: {
        tokenHash,
        expiresAt,
      },
      create: {
        userId,
        tokenHash,
        expiresAt,
      },
    });

    return token;
  }

  static async verifyEmail(token: string) {
    const tokenHash = createHash("sha256")
      .update(token)
      .digest("hex");

    const verification =
      await prisma.emailVerificationToken.findUnique({
        where: { tokenHash },
      });

    if (!verification) {
      throw new Error("Token invalide.");
    }

    if (verification.expiresAt < new Date()) {
      throw new Error("Token expiré.");
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: verification.userId },
        data: { emailVerified: true },
      }),

      prisma.emailVerificationToken.delete({
        where: { id: verification.id },
      }),
    ]);
  }

  static async forgotPassword(email: string) {
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return;
    }

    const token = randomBytes(32).toString("hex");

    const tokenHash = createHash("sha256")
      .update(token)
      .digest("hex");

    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await prisma.passwordResetToken.upsert({
      where: { userId: user.id },
      update: {
        tokenHash,
        expiresAt,
      },
      create: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    await EmailService.sendPasswordResetEmail(user.email, token);
  }

  static async resetPassword(token: string, password: string) {
    const tokenHash = createHash("sha256")
      .update(token)
      .digest("hex");

    const resetToken = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!resetToken) {
      throw new Error("Token invalide.");
    }

    if (resetToken.expiresAt < new Date()) {
      throw new Error("Token expiré.");
    }

    const passwordHash = await bcrypt.hash(password, 10);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: resetToken.userId },
        // Un changement de mot de passe invalide toutes les sessions ouvertes.
        data: { passwordHash, tokenVersion: { increment: 1 } },
      }),

      prisma.passwordResetToken.delete({
        where: { id: resetToken.id },
      }),
    ]);
  }

  static async loginWithGoogle(idToken: string) {
    const googleUser = await GoogleAuthService.verifyToken(idToken);

    const socialAccount = await prisma.socialAccount.findUnique({
      where: {
        provider_providerAccountId: {
          provider: "GOOGLE",
          providerAccountId: googleUser.googleId,
        },
      },
      include: {
        user: true,
      },
    });

    let user;

    if (socialAccount) {
      user = socialAccount.user;
    } else {
      const existingUser = await prisma.user.findUnique({
        where: {
          email: googleUser.email,
        },
      });

      if (existingUser) {
        throw new Error("Google account must be linked first");
      }

      user = await prisma.user.create({
        data: {
          email: googleUser.email,
          name: googleUser.name,
          emailVerified: true,
          socialAccounts: {
            create: {
              provider: "GOOGLE",
              providerAccountId: googleUser.googleId,
            },
          },
        },
      });
    }

    const token = await this.generateJWT(user.id, user.tokenVersion);

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        emailVerified: user.emailVerified,
        name: user.name,
        createdAt: user.createdAt,
      },
    };
  }
}
