import React, { useState } from "react";
import { View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AuthLayout } from "../components/AuthLayout";
import { Field, Key, Notice } from "../components/ui";
import { RootStackParamList } from "../navigation/types";
import { api } from "../services/api";
import { ApiError } from "../services/http";

type Props = NativeStackScreenProps<RootStackParamList, "ResetPassword">;

export function ResetPasswordScreen({ route, navigation }: Props) {
  const token = route.params?.token;
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!token) return setMessage("Lien invalide : jeton manquant.");
    if (password.length < 8) return setMessage("Le mot de passe doit contenir au moins 8 caractères.");
    if (password !== confirm) return setMessage("Les mots de passe ne correspondent pas.");

    setBusy(true);
    setMessage("");
    try {
      await api.auth.resetPassword(token, password);
      navigation.reset({ index: 0, routes: [{ name: "Login" }] });
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : "Réinitialisation impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="NEW PASSWORD">
      <Field label="PASSWORD (8+)" value={password} onChangeText={setPassword} secureTextEntry textContentType="newPassword" />
      <Field label="CONFIRM" value={confirm} onChangeText={setConfirm} secureTextEntry textContentType="newPassword" onSubmitEditing={submit} />
      <Notice text={message} error />
      <View style={{ marginTop: 28, alignSelf: "flex-start" }}>
        <Key label={busy ? "..." : "SAVE"} variant="solid" onPress={submit} disabled={busy} />
      </View>
    </AuthLayout>
  );
}
