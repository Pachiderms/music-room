import { OAuth2Client } from "google-auth-library";

const googleClient = new OAuth2Client();

export class GoogleAuthService {
  static async verifyToken(idToken: string) {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();

    if (!payload || !payload.sub || !payload.email) {
      throw new Error("Invalid Google token");
    }

    if (
        !payload ||
        !payload.sub ||
        !payload.email ||
        !payload.email_verified
    ) {
        throw new Error("Invalid Google token");
    }

    return {
      googleId: payload.sub,
      email: payload.email,
      name: payload.name || payload.email,
    };
  }
}