import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { DEFAULT_API_URL, setCurrentApiUrl } from "../config";

const KEY = "apiUrlOverride";

interface BackendValue {
  apiUrl: string; // adresse utilisée par l'application
  isDefault: boolean; // true : c'est la valeur de EXPO_PUBLIC_API_URL / de la plateforme
  save: (url: string) => Promise<void>; // enregistre une adresse déjà validée (normalizeApiUrl)
  reset: () => Promise<void>; // revient à la valeur par défaut
}

const BackendContext = createContext<BackendValue | null>(null);

// Charge l'adresse enregistrée AVANT d'afficher quoi que ce soit : sinon la première requête
// partirait vers l'adresse par défaut.
export function BackendProvider({ children }: { children: React.ReactNode }) {
  const [apiUrl, setApiUrl] = useState(DEFAULT_API_URL);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((saved) => {
        if (saved) {
          setCurrentApiUrl(saved);
          setApiUrl(saved);
        }
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const apply = useCallback((url: string) => {
    setCurrentApiUrl(url);
    setApiUrl(url);
  }, []);

  const save = useCallback(async (url: string) => {
    await AsyncStorage.setItem(KEY, url);
    apply(url);
  }, [apply]);

  const reset = useCallback(async () => {
    await AsyncStorage.removeItem(KEY);
    apply(DEFAULT_API_URL);
  }, [apply]);

  const value = useMemo(
    () => ({ apiUrl, isDefault: apiUrl === DEFAULT_API_URL, save, reset }),
    [apiUrl, save, reset],
  );

  if (!ready) return null;
  return <BackendContext.Provider value={value}>{children}</BackendContext.Provider>;
}

export function useBackend(): BackendValue {
  const ctx = useContext(BackendContext);
  if (!ctx) throw new Error("useBackend doit être utilisé dans <BackendProvider>");
  return ctx;
}
