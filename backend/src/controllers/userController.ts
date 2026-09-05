import { Request, Response } from 'express';
import { UserService } from '../services/userService';
import { PlaylistService } from 'services/playlistService';
import { Prisma } from '@prisma/client';
import { title } from 'process';

export class UserController {
  static async register(req: Request, res: Response) {
    try {
      const { email, password, name } = req.body;

      if (!email || !password || !name) {
        return res
          .status(400)
          .json({ error: 'Les champs email et name sont requis.' });
      }

      const user = await UserService.createUser({ email, password, name });
      return res.status(201).json(user);
    } catch (error: any) {
      return res
        .status(400)
        .json({ error: error.message || 'Erreur lors de la création.' });
    }
  }

  static async login(req: Request, res: Response) {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res
          .status(400)
          .json({ error: 'Les champs email et password sont requis.' });
      }

      const token = await UserService.loginUser(email, password);
      return res.status(200).json({
        token: token,
        user: await UserService.getUserByEmail(email),
      });
    } catch (error: any) {
      return res
        .status(400)
        .json({ error: error.message || 'Erreur lors de la connexion.' });
    }
  }

  static async createPlaylist(req: Request, res: Response) {
    try {
      const { title, isPublic } = req.body;
      const user = (req as any).user;
      const userId = user?.userId;

      if (!userId) {
        return res.status(401).json({
          error: 'Utilisateur non identifié dans le token',
          debugUserObj: user,
        });
      }

      const playlist = await PlaylistService.createPlaylist(
        String(title),
        Boolean(isPublic),
        String(userId),
      );

      return res.status(201).json(playlist);
    } catch (error: any) {
      console.log('Erreur de creation de Playlist: ', error);
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return res.status(400).json({
          error: 'Vous possédez déjà une playlist avec ce titre.',
        });
      }
      return res.status(400).json({
        error: error.message || 'Erreur lors de la création de la playlist.',
      });
    }
  }

  static async getUserPlaylists(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const userId = user?.userId;

      if (!userId) {
        return res.status(401).json({
          error: 'Utilisateur non identifié dans le token',
          debugUserObj: user,
        });
      }

      const playlists = await UserService.getUserPlaylists(userId);
      return res.status(200).json(playlists);
    } catch (error: any) {
      console.log('Erreur de recuperation des Playlist du user: ', error);
      return res.status(400).json({
        error: error.message || 'Erreur lors de la récupération des playlists.',
      });
    }
  }

  static async togglePlaylistVisibility(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const userId = user?.userId;
      const { playlistId } = req.params;

      if (!userId) {
        return res.status(401).json({ error: 'Non autorisé.' });
      }

      // Récupérer la playlist pour vérifier le propriétaire
      const response = await PlaylistService.getPlaylistWithtracks(
        String(playlistId),
      );

      const existingPlaylist = response;

      if (!existingPlaylist) {
        return res.status(404).json({ error: 'Playlist introuvable.' });
      }

      if (existingPlaylist.ownerId !== userId) {
        return res.status(403).json({
          error: "Vous n'êtes pas le propriétaire de cette playlist.",
        });
      }

      const updatedPlaylist = await PlaylistService.updatePlaylist(
        String(playlistId),
        String(existingPlaylist.title),
        !existingPlaylist.isPublic,
        userId,
      );

      return res.status(200).json(updatedPlaylist);
    } catch (error: any) {
      return res.status(400).json({
        error: error.message || 'Erreur lors du changement de visibilité.',
      });
    }
  }

  static async verifyEmail(req: Request, res: Response) {
    try {
      const { token } = req.body;

      if (!token) {
        return res.status(400).json({
          error: "Token requis.",
        });
      }

      await UserService.verifyEmail(token);

      return res.status(200).json({
        message: "Email vérifié.",
      });
    } catch (error: any) {
      return res.status(400).json({
        error: error.message,
      });
    }
  }

  static async verifyEmailFromLink(req: Request, res: Response) {
    try {
      const token = req.query.token;

      if (typeof token !== "string") {
        return res.status(400).send("Token invalide.");
      }

      await UserService.verifyEmail(token);

      return res.status(200).send("Email vérifié avec succès.");
    } catch (error: any) {
      return res.status(400).send(error.message);
    }
  }

  static async forgotPassword(req: Request, res: Response) {
    try {
      const { email } = req.body;

      if (!email) {
        return res.status(400).json({
          error: "Email requis.",
        });
      }

      await UserService.forgotPassword(email);

      return res.status(200).json({
        message:
          "Si ce compte existe, un email de réinitialisation a été envoyé.",
      });
    } catch (error) {
      return res.status(500).json({
        error: "Erreur lors de la demande.",
      });
    }
  }

  static async resetPassword(req: Request, res: Response) {
    try {
      const { token, password } = req.body;

      if (!token || !password) {
        return res.status(400).json({
          error: "Token et mot de passe requis.",
        });
      }

      if (password.length < 8) {
        return res.status(400).json({
          error: "Le mot de passe doit contenir au moins 8 caractères.",
        });
      }

      await UserService.resetPassword(token, password);

      return res.status(200).json({
        message: "Mot de passe modifié.",
      });
    } catch (error: any) {
      return res.status(400).json({
        error: error.message,
      });
    }
  }

  static async googleLogin(req: Request, res: Response) {
    try {
      const { idToken } = req.body;

      if (!idToken) {
        return res.status(400).json({
          error: "Google token required",
        });
      }

      const result = await UserService.loginWithGoogle(idToken);

      return res.status(200).json(result);
    } catch (error: any) {
      return res.status(401).json({
        error: error.message,
      });
    }
  }
}
