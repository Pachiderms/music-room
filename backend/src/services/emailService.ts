import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "localhost",
  port: Number(process.env.SMTP_PORT) || 1025,
  secure: false,
});

export class EmailService {
  static async sendVerificationEmail(email: string, token: string) {
    const verificationUrl =
      `http://localhost:3000/api/auth/verify-email?token=${token}`;

    await transporter.sendMail({
      from: "Music Room <no-reply@music-room.local>",
      to: email,
      subject: "Verify your Music Room account",
      text: `Verify your account: ${verificationUrl}`,
    });
  }

  static async sendPasswordResetEmail(email: string, token: string) {
    const resetUrl =
      `http://localhost:8081/reset-password?token=${token}`;

    await transporter.sendMail({
      from: "Music Room <no-reply@music-room.local>",
      to: email,
      subject: "Reset your Music Room password",
      text: `Reset your password: ${resetUrl}`,
    });
  }
}