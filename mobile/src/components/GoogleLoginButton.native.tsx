import React from "react";
import { Button } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  GoogleOneTapSignIn,
  isNoSavedCredentialFoundResponse,
  isSuccessResponse,
} from "react-native-nitro-google-signin";

import { API_BASE_URL } from "../config";
import { apiFetch } from "../api";

type Props = {
  onSuccess: () => void;
  onError: (message: string) => void;
};

const webClientId =
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

if (webClientId) {
  GoogleOneTapSignIn.configure({
    webClientId,
  });
}

export function GoogleLoginButton({
  onSuccess,
  onError,
}: Props) {
  async function loginWithGoogle() {
    try {
      if (!webClientId) {
        onError("Google configuration missing");
        return;
      }

      await GoogleOneTapSignIn.checkPlayServices();

      let response = await GoogleOneTapSignIn.signIn();

      if (isNoSavedCredentialFoundResponse(response)) {
        response = await GoogleOneTapSignIn.createAccount();
      }

      if (isNoSavedCredentialFoundResponse(response)) {
        response =
          await GoogleOneTapSignIn.presentExplicitSignIn();
      }

      if (!isSuccessResponse(response)) {
        onError("Google login cancelled");
        return;
      }

      const idToken = response.data.idToken;

      if (!idToken) {
        onError("Google token missing");
        return;
      }

      const backendResponse = await apiFetch(
        `${API_BASE_URL}/auth/google`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ idToken }),
        },
      );

      const data = await backendResponse.json();

      if (!backendResponse.ok) {
        onError(data.error || "Google login failed");
        return;
      }

      await AsyncStorage.setItem(
        "authToken",
        data.token,
      );

      onSuccess();
    } catch (error) {
      console.log(error);
      onError("Google login failed");
    }
  }

  return (
    <Button
      title="Continue with Google"
      onPress={loginWithGoogle}
    />
  );
}