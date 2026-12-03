import React, { useState } from "react";
import { View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AuthLayout } from "../components/AuthLayout";
import { GoogleLoginButton } from "../components/GoogleLoginButton";
import { Field, Key, Notice } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { api } from "../services/api";
import { ApiError } from "../services/http";

type Props = NativeStackScreenProps<RootStackParamList, "Login">;

export function LoginScreen({ navigation }: Props) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [unverified, setUnverified] = useState(false);

  async function login() {
    if (!email.trim() || !password) {
      setMessage("Renseignez l'e-mail et le mot de passe.");
      return;
    }
    setBusy(true);
    setMessage("");
    setUnverified(false);
    try {
      const result = await api.auth.login(email.trim(), password);
      await signIn(result.token, result.user); // la navigation bascule toute seule
    } catch (e) {
      // « Email not verified » est le message exact du back-end pour un compte non validé.
      if (e instanceof ApiError && /not verified/i.test(e.message)) setUnverified(true);
      setMessage(e instanceof ApiError ? e.message : "Connexion impossible.");
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="SIGN IN">
      <Field
        label="E-MAIL"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <Field
        label="PASSWORD"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        textContentType="password"
        onSubmitEditing={login}
      />
      <Notice text={message} error />
      {unverified ? (
        <View style={{ marginTop: 4, marginLeft: -14 }}>
          <Key label="ENTER VERIFICATION TOKEN" grey onPress={() => navigation.navigate("VerifyEmail", {})} />
        </View>
      ) : null}

      <View style={{ marginTop: 28, alignSelf: "flex-start" }}>
        <Key label={busy ? "..." : "SIGN IN"} variant="solid" onPress={login} disabled={busy} />
      </View>

      <View style={{ marginTop: 20, marginLeft: -14 }}>
        <GoogleLoginButton
          onSuccess={(token, user) => signIn(token, user)}
          onError={setMessage}
        />
        <View style={{ flexDirection: "row" }}>
          <Key label="CREATE ACCOUNT" grey onPress={() => navigation.navigate("Register")} />
          <Key label="FORGOT PASSWORD" grey onPress={() => navigation.navigate("ForgotPassword")} />
        </View>
        <Key label="SERVER SETTINGS" grey onPress={() => navigation.navigate("Settings")} />
      </View>
    </AuthLayout>
  );
}
