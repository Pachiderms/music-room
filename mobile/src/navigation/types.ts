// Écrans de l'application et leurs paramètres.
export type RootStackParamList = {
  // Avant connexion
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
  ResetPassword: { token?: string };
  VerifyEmail: { token?: string };
  Settings: undefined; // aussi disponible avant connexion
  // Après connexion
  Library: undefined;
  Room: { playlistId: string };
  Search: { playlistId: string };
  Members: { playlistId: string };
  Player: undefined;
  Cinema: undefined;
  Account: undefined;
  Discover: undefined;
  Profile: undefined;
  Friends: undefined;
};
