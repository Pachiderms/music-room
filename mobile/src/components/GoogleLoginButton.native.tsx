import React from "react";
import type * as GoogleSignin from "react-native-nitro-google-signin";

import { api } from "../services/api";
import { ApiError } from "../services/http";
import { loadOptional } from "../optionalModule";
import { User } from "../types";
import { Key } from "./ui";

type Props = {
  onSuccess: (token: string, user?: User) => void;
  onError: (message: string) => void;
  // Mode « rattacher à mon compte » (route proposée) : le jeton Google est confié à `exchange`
  // au lieu d'ouvrir une session, puis `onSuccess("")` est appelé sans jeton de session.
  link?: { label: string; exchange: (idToken: string) => Promise<unknown> };
};

// Module natif : absent d'Expo Go (il faut un build de développement).
// Chargé de façon tolérante pour que le reste de l'app reste utilisable.
const google: typeof GoogleSignin | null = loadOptional(
  () => require("react-native-nitro-google-signin"),
);

const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

if (google && webClientId) {
  google.GoogleOneTapSignIn.configure({ webClientId });
}

export function GoogleLoginButton({ onSuccess, onError, link }: Props) {
  if (!google) return null;
  const { GoogleOneTapSignIn, isNoSavedCredentialFoundResponse, isSuccessResponse } = google;

  async function loginWithGoogle() {
    try {
      if (!webClientId) {
        onError("Configuration Google manquante.");
        return;
      }

      await GoogleOneTapSignIn.checkPlayServices();

      let response = await GoogleOneTapSignIn.signIn();
      if (isNoSavedCredentialFoundResponse(response)) {
        response = await GoogleOneTapSignIn.createAccount();
      }
      if (isNoSavedCredentialFoundResponse(response)) {
        response = await GoogleOneTapSignIn.presentExplicitSignIn();
      }

      if (!isSuccessResponse(response)) {
        onError("Connexion Google annulée.");
        return;
      }

      const idToken = response.data.idToken;
      if (!idToken) {
        onError("Jeton Google manquant.");
        return;
      }

      if (link) {
        await link.exchange(idToken);
        onSuccess("");
        return;
      }
      const result = await api.auth.google(idToken);
      onSuccess(result.token, result.user);
    } catch (error) {
      onError(error instanceof ApiError ? error.message : "Connexion Google impossible.");
    }
  }

  return <Key label={link?.label ?? "CONTINUE WITH GOOGLE"} onPress={loginWithGoogle} grey />;
}
