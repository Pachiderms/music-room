import bcrypt from 'bcrypt';
import prisma from '../prisma';
import jwt from 'jsonwebtoken';

import { randomBytes, createHash } from "crypto";
import { EmailService } from "./emailService";

import { GoogleAuthService } from "./googleAuthService";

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
    try {
      const user = await prisma.user.findUnique({
        where: { email },
      });

      if (!user || !user.passwordHash) {
        throw new Error('Email ou mot de passe incorrect.');
      }

      const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
      if (!isPasswordValid) {
        throw new Error('Email ou mot de passe incorrect.');
      }

      if (!user.emailVerified) {
        throw new Error("Email not verified");
      }

      const token = await this.generateJWT(user.id);

      return token;
    } catch (error) {
      console.error("Erreur lors de la connexion de l'utilisateur:", error);
      throw new Error(
        'Erreur lors de la connexion. Veuillez réessayer plus tard.',
      );
    }
  }

  static async generateJWT(userId: string) {
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      throw new Error('JWT_SECRET is missing');
    }

    const token = jwt.sign({ userId }, jwtSecret, { expiresIn: '1h' });
    return token;
  }

  static async getUserByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        emailVerified: true,
        name: true,
        createdAt: true,
      },
    });
  }

  static async getUserPlaylists(userId: string) {
    return prisma.playlist.findMany({
      where: { ownerId: userId },
      select: {
        id: true,
        title: true,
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
        data: { passwordHash },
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

    const token = jwt.sign(
      { userId: user.id },
      process.env.JWT_SECRET!,
      { expiresIn: "7d" },
    );

    return {
      token,
      user,
    };
  }
}
