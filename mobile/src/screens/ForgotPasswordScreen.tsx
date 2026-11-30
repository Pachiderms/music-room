import React, { useState } from "react";
import { Button, StyleSheet, Text, TextInput, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { RootStackParamList } from "../../App";
import { API_BASE_URL } from "../config";
import { apiFetch } from "../api";

type Props = NativeStackScreenProps<RootStackParamList, "ForgotPassword">;

export function ForgotPasswordScreen({ navigation }: Props) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  async function forgotPassword() {
    if (!email) {
      setMessage("Email requis.");
      return;
    }

    try {
      const response = await apiFetch(`${API_BASE_URL}/auth/forgot-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();
      setMessage(data.message || data.error);
    } catch (error) {
      setMessage("Erreur de connexion.");
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Forgot password</Text>

      <TextInput
        style={styles.input}
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
      />

      <Button title="Send reset email" onPress={forgotPassword} />

      <Button
        title="Back to login"
        onPress={() => navigation.navigate("Login")}
      />

      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 15,
    backgroundColor: "#121212",
  },
  title: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#fff",
  },
  input: {
    width: 250,
    padding: 10,
    borderWidth: 1,
    borderColor: "#333",
    borderRadius: 5,
    backgroundColor: "#1e1e1e",
    color: "#fff",
  },
  message: {
    color: "#fff",
  },
});