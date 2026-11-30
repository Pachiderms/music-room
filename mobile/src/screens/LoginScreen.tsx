import React, { useState } from "react";
import { Button, StyleSheet, Text, TextInput, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { RootStackParamList } from "../../App";
import { API_BASE_URL } from "../config";
import { apiFetch } from "../api";

import { GoogleLoginButton } from "../components/GoogleLoginButton";

type LoginScreenProps = NativeStackScreenProps<RootStackParamList, "Login">;

export function LoginScreen({ navigation }: LoginScreenProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  async function login() {
    try {
      const response = await apiFetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email,
          password: password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.error || "Login failed");
        return;
      }

      if (data.token) {
        await AsyncStorage.setItem("authToken", data.token);
      }

      setMessage("Login successful");

      // Redirection vers l'écran des playlists (User) au lieu de la playlist par défaut
      navigation.reset({
        index: 0,
        routes: [{ name: "Home" }],
      });
    } catch (error) {
      console.log("Erreur de connexion:", error);
      setMessage("Connection failed");
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Music Room</Text>

      <TextInput
        style={styles.input}
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
      />

      <TextInput
        style={styles.input}
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />

      <Button title="Login" onPress={login} />

      <GoogleLoginButton
        onSuccess={() =>
          navigation.reset({
            index: 0,
            routes: [{ name: "Home" }],
          })
        }
        onError={setMessage}
      />

      <Button
        title="Create account"
        onPress={() => navigation.navigate("Register")}
      />

      <Button
        title="Forgot password"
        onPress={() => navigation.navigate("ForgotPassword")}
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
    marginTop: 10,
  },
});
