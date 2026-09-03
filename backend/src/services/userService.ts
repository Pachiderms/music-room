import bcrypt from 'bcrypt';
import prisma from '../prisma';
import jwt from 'jsonwebtoken';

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

    return prisma.user.create({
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
}
