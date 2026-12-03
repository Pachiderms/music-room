import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { Screen, EDGE } from "../components/Screen";
import { TopBar } from "../components/TopBar";
import { Field, Hair, Key, Notice, SectionLabel, Txt } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useBackend } from "../context/BackendContext";
import { usePlayer } from "../context/PlayerContext";
import { DEFAULT_API_URL } from "../config";
import { apiFetch } from "../api";
import { isSecure, normalizeApiUrl } from "../lib/apiUrl";
import { RootStackParamList } from "../navigation/types";
import { checkBackend } from "../services/backendCheck";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Settings">;

// Adresse du back-end modifiable dans l'application (exigence V.5 du sujet) : indispensable
// pour tester sur un téléphone, où « localhost » n'est pas l'ordinateur.
// Écran disponible avant et après connexion.
export function SettingsScreen({ navigation }: Props) {
  const { status, signOut } = useAuth();
  const { apiUrl, isDefault, save, reset } = useBackend();
  const { clear } = usePlayer();
  const [text, setText] = useState(apiUrl);
  const [message, setMessage] = useState("");
  const [ok, setOk] = useState(false); // le message est une réussite (pas une erreur)
  const [busy, setBusy] = useState(false);

  const signedIn = status === "signedIn";
  const clean = normalizeApiUrl(text);

  function report(text: string, success = false) {
    setMessage(text);
    setOk(success);
  }

  async function test() {
    if (!clean) return report("Adresse invalide : http://hôte:port ou https://hôte.");
    setBusy(true);
    report("");
    const result = await checkBackend(clean, apiFetch) // avec l'identité du client, comme toute requête;
    setBusy(false);
    report(result.ok ? "Back-end Music Room joignable." : result.reason, result.ok);
  }

  // Changer d'adresse = changer de serveur : la session de l'ancien ne vaut rien sur le nouveau.
  // On se déconnecte donc d'abord (le serveur révoque le jeton, ou on l'oublie s'il est injoignable).
  async function apply(target: string | null) {
    if (target === apiUrl) return report("C'est déjà l'adresse utilisée.");
    setBusy(true);
    try {
      if (signedIn) {
        clear();
        await signOut();
      }
      if (target) await save(target);
      else await reset();
      setText(target ?? DEFAULT_API_URL);
      report(signedIn ? "Adresse enregistrée. Reconnectez-vous." : "Adresse enregistrée.", true);
    } catch {
      report("Enregistrement impossible sur cet appareil.");
    }
    setBusy(false);
  }

  function saveAddress() {
    if (!clean) return report("Adresse invalide : http://hôte:port ou https://hôte.");
    apply(clean);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.paper }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Screen scroll>
        <TopBar onBack={navigation.goBack} center="SETTINGS" />
        <SectionLabel title="BACK-END" />
        <Hair />
        <View style={{ paddingHorizontal: EDGE }}>
          <Field
            label="ADDRESS"
            value={text}
            onChangeText={setText}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            placeholder="http://192.168.1.42:3000"
            editable={!busy}
            onSubmitEditing={saveAddress}
          />
          <Txt grey size={10} style={{ marginTop: 10 }}>
            {isDefault ? "ADRESSE PAR DÉFAUT (EXPO_PUBLIC_API_URL)" : `PAR DÉFAUT : ${DEFAULT_API_URL}`}
          </Txt>
          {clean && !isSecure(clean) ? (
            <Txt grey size={10} style={{ marginTop: 6 }}>
              HTTP : trafic non chiffré, acceptable en réseau local seulement.
            </Txt>
          ) : null}
          <Notice text={message} error={!ok} />
          {signedIn ? (
            <Txt grey size={10} style={{ marginTop: 16 }}>
              Changer d'adresse vous déconnecte : la session appartient à un serveur.
            </Txt>
          ) : null}
        </View>
        <View style={{ paddingHorizontal: EDGE - 14, marginTop: 24, flexDirection: "row", flexWrap: "wrap" }}>
          <Key label="TEST" variant="outline" onPress={test} disabled={busy} style={{ marginLeft: 14 }} />
          <Key label="SAVE" variant="solid" onPress={saveAddress} disabled={busy} style={{ marginLeft: 14 }} />
          {!isDefault ? <Key label="RESET" grey onPress={() => apply(null)} disabled={busy} /> : null}
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}
