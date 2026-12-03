import React, { useState } from "react";
import { View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AuthLayout } from "../components/AuthLayout";
import { Field, Key, Notice } from "../components/ui";
import { RootStackParamList } from "../navigation/types";
import { api } from "../services/api";
import { ApiError } from "../services/http";

type Props = NativeStackScreenProps<RootStackParamList, "Register">;

export function RegisterScreen({ navigation }: Props) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function register() {
    if (!name.trim() || !email.trim() || !password) {
      setMessage("Remplissez tous les champs.");
      return;
    }
    if (password.length < 8) {
      setMessage("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      await api.auth.register(name.trim(), email.trim(), password);
      setDone(true);
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : "Inscription impossible.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <AuthLayout title="CHECK YOUR MAILBOX">
        <Notice text="Un e-mail de validation vous a été envoyé. Cliquez sur le lien, puis connectez-vous." />
        <View style={{ marginTop: 28, alignSelf: "flex-start" }}>
          <Key label="SIGN IN" variant="solid" onPress={() => navigation.navigate("Login")} />
        </View>
        <View style={{ marginTop: 12, marginLeft: -14 }}>
          <Key label="ENTER VERIFICATION TOKEN" grey onPress={() => navigation.navigate("VerifyEmail", {})} />
        </View>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="CREATE ACCOUNT">
      <Field label="NAME" value={name} onChangeText={setName} textContentType="name" />
      <Field
        label="E-MAIL"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <Field label="PASSWORD (8+)" value={password} onChangeText={setPassword} secureTextEntry textContentType="newPassword" />
      <Notice text={message} error />
      <View style={{ marginTop: 28, alignSelf: "flex-start" }}>
        <Key label={busy ? "..." : "CREATE"} variant="solid" onPress={register} disabled={busy} />
      </View>
      <View style={{ marginTop: 20, marginLeft: -14 }}>
        <Key label="BACK TO SIGN IN" grey onPress={() => navigation.navigate("Login")} />
      </View>
    </AuthLayout>
  );
}
