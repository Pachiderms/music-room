import React, { useState } from "react";
import { View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AuthLayout } from "../components/AuthLayout";
import { Field, Key, Notice } from "../components/ui";
import { RootStackParamList } from "../navigation/types";
import { api } from "../services/api";
import { ApiError } from "../services/http";

type Props = NativeStackScreenProps<RootStackParamList, "ForgotPassword">;

export function ForgotPasswordScreen({ navigation }: Props) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!email.trim()) {
      setError(true);
      setMessage("Renseignez votre e-mail.");
      return;
    }
    setBusy(true);
    try {
      await api.auth.forgotPassword(email.trim());
      setError(false);
      // Le serveur répond pareil que le compte existe ou non (pas d'énumération de comptes).
      setMessage("Si ce compte existe, un e-mail de réinitialisation a été envoyé.");
    } catch (e) {
      setError(true);
      setMessage(e instanceof ApiError ? e.message : "Envoi impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="RESET PASSWORD">
      <Field
        label="E-MAIL"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        onSubmitEditing={submit}
      />
      <Notice text={message} error={error} />
      <View style={{ marginTop: 28, alignSelf: "flex-start" }}>
        <Key label={busy ? "..." : "SEND LINK"} variant="solid" onPress={submit} disabled={busy} />
      </View>
      <View style={{ marginTop: 20, marginLeft: -14 }}>
        <Key label="BACK TO SIGN IN" grey onPress={() => navigation.navigate("Login")} />
      </View>
    </AuthLayout>
  );
}
