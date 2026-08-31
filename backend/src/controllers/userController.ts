import { Request, Response } from 'express';
import { UserService } from '../services/userService';

export class UserController {
  static async register(req: Request, res: Response) {
    try {
      const { email, password, name } = req.body;

      if (!email || !name) {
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
        user: await UserService.getUserByEmail(email)
      });
    } catch (error: any) {
      return res
        .status(400)
        .json({ error: error.message || 'Erreur lors de la connexion.' });
    }
  }
}
