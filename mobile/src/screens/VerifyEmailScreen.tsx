import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AuthLayout } from "../components/AuthLayout";
import { Field, Key, Notice } from "../components/ui";
import { RootStackParamList } from "../navigation/types";
import { api } from "../services/api";
import { ApiError } from "../services/http";

type Props = NativeStackScreenProps<RootStackParamList, "VerifyEmail">;

// Validation de l'adresse e-mail. Le jeton arrive par le lien (verify-email?token=…) ou se
// colle à la main : le lien envoyé par le back-end pointe aujourd'hui vers son propre serveur
// (voir docs/frontend-backend-contracts.md), donc la saisie manuelle reste indispensable.
export function VerifyEmailScreen({ route, navigation }: Props) {
  const fromLink = route.params?.token ?? "";
  const [token, setToken] = useState(fromLink);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const tried = useRef("");

  async function verify(value: string) {
    const clean = value.trim();
    if (!clean) return setMessage("Collez le jeton reçu par e-mail.");
    setBusy(true);
    setMessage("");
    try {
      await api.auth.verifyEmail(clean);
      setDone(true);
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : "Validation impossible.");
    } finally {
      setBusy(false);
    }
  }

  // Ouvert par un lien : on valide tout de suite, une seule fois par jeton.
  useEffect(() => {
    if (fromLink && tried.current !== fromLink) {
      tried.current = fromLink;
      setToken(fromLink);
      verify(fromLink);
    }
  }, [fromLink]);

  if (done) {
    return (
      <AuthLayout title="E-MAIL VERIFIED">
        <Notice text="Adresse validée. Vous pouvez vous connecter." />
        <View style={{ marginTop: 28, alignSelf: "flex-start" }}>
          <Key label="SIGN IN" variant="solid" onPress={() => navigation.reset({ index: 0, routes: [{ name: "Login" }] })} />
        </View>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="VERIFY E-MAIL">
      <Field
        label="TOKEN"
        value={token}
        onChangeText={setToken}
        autoCapitalize="none"
        autoCorrect={false}
        onSubmitEditing={() => verify(token)}
      />
      <Notice text={message} error />
      <View style={{ marginTop: 28, alignSelf: "flex-start" }}>
        <Key label={busy ? "..." : "VERIFY"} variant="solid" onPress={() => verify(token)} disabled={busy} />
      </View>
      <View style={{ marginTop: 20, marginLeft: -14 }}>
        <Key label="BACK TO SIGN IN" grey onPress={() => navigation.navigate("Login")} />
      </View>
    </AuthLayout>
  );
}
