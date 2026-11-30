import { Request, Response } from 'express';
import { AuthRequest } from '../authMiddleware';
import { AuthError, UserService } from '../services/userService';
import { PlaylistService } from '../services/playlistService';
import { fail } from '../httpErrors';
import { revalidateRoom } from '../socket';
import { Prisma } from '@prisma/client';

export class UserController {
  static async register(req: Request, res: Response) {
    try {
      const { email, password, name } = req.body;
      const user = await UserService.createUser({ email, password, name });
      return res.status(201).json(user);
    } catch (error: any) {
      if (error?.message === 'Un utilisateur avec cet email existe déjà.') {
        return res.status(409).json({ error: error.message });
      }
      return fail(res, error, { fallback: 'Erreur lors de la création.' });
    }
  }

  static async login(req: Request, res: Response) {
    try {
      const { email, password } = req.body;
      const token = await UserService.loginUser(email, password);
      return res.status(200).json({
        token,
        user: await UserService.getUserByEmail(email),
      });
    } catch (error: any) {
      if (error instanceof AuthError) {
        return res.status(401).json({ error: error.message });
      }
      return fail(res, error, {
        fallback: 'Erreur lors de la connexion. Veuillez réessayer plus tard.',
      });
    }
  }

  // Déconnexion de toutes les sessions de l'utilisateur.
  static async logout(req: AuthRequest, res: Response) {
    try {
      await UserService.revokeSessions(req.user!.userId);
      return res.status(200).json({ message: 'Sessions révoquées.' });
    } catch (error) {
      return fail(res, error, { fallback: 'Erreur lors de la déconnexion.' });
    }
  }

  static async createPlaylist(req: AuthRequest, res: Response) {
    try {
      const { title, isPublic } = req.body;
      const playlist = await PlaylistService.createPlaylist(
        title,
        isPublic,
        req.user!.userId,
      );
      return res.status(201).json(playlist);
    } catch (error: any) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return res.status(400).json({
          error: 'Vous possédez déjà une playlist avec ce titre.',
        });
      }
      return fail(res, error, {
        fallback: 'Erreur lors de la création de la playlist.',
      });
    }
  }

  static async getUserPlaylists(req: AuthRequest, res: Response) {
    try {
      const playlists = await UserService.getUserPlaylists(req.user!.userId);
      return res.status(200).json(playlists);
    } catch (error) {
      return fail(res, error, {
        fallback: 'Erreur lors de la récupération des playlists.',
      });
    }
  }

  static async togglePlaylistVisibility(req: AuthRequest, res: Response) {
    try {
      const userId = req.user!.userId;
      const playlistId = String(req.params.playlistId);

      const { playlist } = await PlaylistService.getPlaylistAccess(playlistId, userId);

      if (playlist.ownerId !== userId) {
        return res.status(403).json({
          error: "Vous n'êtes pas le propriétaire de cette playlist.",
        });
      }

      const updated = await PlaylistService.updatePlaylist(
        playlistId,
        playlist.title,
        !playlist.isPublic,
        userId,
      );

      await revalidateRoom(playlistId);

      return res.status(200).json(updated);
    } catch (error) {
      return fail(res, error, {
        fallback: 'Erreur lors du changement de visibilité.',
        notFound: 'Playlist introuvable.',
      });
    }
  }

  static async verifyEmail(req: Request, res: Response) {
    try {
      await UserService.verifyEmail(req.body.token);
      return res.status(200).json({ message: 'Email vérifié.' });
    } catch (error: any) {
      if (error?.message === 'Token invalide.' || error?.message === 'Token expiré.') {
        return res.status(400).json({ error: error.message });
      }
      return fail(res, error, { fallback: 'Erreur lors de la vérification.' });
    }
  }

  static async verifyEmailFromLink(req: Request, res: Response) {
    try {
      await UserService.verifyEmail(String(req.query.token));
      return res.status(200).send('Email vérifié avec succès.');
    } catch (error: any) {
      if (error?.message === 'Token invalide.' || error?.message === 'Token expiré.') {
        return res.status(400).send(error.message);
      }
      console.error('Erreur de vérification e-mail :', error);
      return res.status(500).send('Erreur lors de la vérification.');
    }
  }

  static async forgotPassword(req: Request, res: Response) {
    // Réponse identique que le compte existe ou non (pas d'énumération), y compris en cas
    // d'échec d'envoi : l'erreur est seulement journalisée.
    try {
      await UserService.forgotPassword(req.body.email);
    } catch (error) {
      console.error('Erreur lors de la demande de réinitialisation :', error);
    }
    return res.status(200).json({
      message: 'Si ce compte existe, un email de réinitialisation a été envoyé.',
    });
  }

  static async resetPassword(req: Request, res: Response) {
    try {
      await UserService.resetPassword(req.body.token, req.body.password);
      return res.status(200).json({ message: 'Mot de passe modifié.' });
    } catch (error: any) {
      if (error?.message === 'Token invalide.' || error?.message === 'Token expiré.') {
        return res.status(400).json({ error: error.message });
      }
      return fail(res, error, { fallback: 'Erreur lors de la réinitialisation.' });
    }
  }

  static async googleLogin(req: Request, res: Response) {
    try {
      const result = await UserService.loginWithGoogle(req.body.idToken);
      return res.status(200).json(result);
    } catch (error: any) {
      if (error?.message === 'Google account must be linked first') {
        return res.status(409).json({ error: error.message });
      }
      // Jeton Google invalide, expiré ou d'une autre audience : message générique.
      console.error('Échec de connexion Google :', error?.message);
      return res.status(401).json({ error: 'Connexion Google refusée.' });
    }
  }
}
