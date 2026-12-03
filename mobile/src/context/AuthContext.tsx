import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { apiFetch } from "../api";
import { getApiBaseUrl } from "../config";
import { userIdFromToken } from "../lib/jwt";
import { logout, TOKEN_KEY } from "../session";
import { setApiToken, setSessionExpiredHandler } from "../services/api";
import { User } from "../types";

const USER_KEY = "authUser";

interface AuthValue {
  // loading : lecture du stockage au démarrage
  status: "loading" | "signedOut" | "signedIn";
  token: string | null;
  userId: string | null;
  user: User | null;
  signIn: (token: string, user?: User | null) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthValue["status"]>("loading");
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);

  // Au démarrage : on reprend la session enregistrée, s'il y en a une.
  useEffect(() => {
    (async () => {
      const [savedToken, savedUser] = await Promise.all([
        AsyncStorage.getItem(TOKEN_KEY),
        AsyncStorage.getItem(USER_KEY),
      ]);
      setApiToken(savedToken);
      setToken(savedToken);
      setUser(savedUser ? JSON.parse(savedUser) : null);
      setStatus(savedToken ? "signedIn" : "signedOut");
    })().catch(() => setStatus("signedOut"));
  }, []);

  const signIn = useCallback(async (newToken: string, newUser?: User | null) => {
    await AsyncStorage.setItem(TOKEN_KEY, newToken);
    if (newUser) await AsyncStorage.setItem(USER_KEY, JSON.stringify(newUser));
    setApiToken(newToken);
    setToken(newToken);
    setUser(newUser ?? null);
    setStatus("signedIn");
  }, []);

  // Déconnexion volontaire : le serveur révoque la session, puis on efface tout en local.
  const signOut = useCallback(async () => {
    await logout({ storage: AsyncStorage, fetchFn: apiFetch, apiBaseUrl: getApiBaseUrl() });
    await AsyncStorage.removeItem(USER_KEY);
    setApiToken(null);
    setToken(null);
    setUser(null);
    setStatus("signedOut");
  }, []);

  // Jeton expiré ou révoqué (réponse 401) : retour à l'écran de connexion, sans appel serveur.
  useEffect(() => {
    setSessionExpiredHandler(async () => {
      await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
      setApiToken(null);
      setToken(null);
      setUser(null);
      setStatus("signedOut");
    });
    return () => setSessionExpiredHandler(null);
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      status,
      token,
      user,
      userId: token ? userIdFromToken(token) : null,
      signIn,
      signOut,
    }),
    [status, token, user, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit être utilisé dans <AuthProvider>");
  return ctx;
}
