import React, { useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  Button,
  StyleSheet,
  Text,
  TextInput,
  View,
  Platform,
} from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import {
  PlaylistScreen,
  RootStackParamList,
} from "./src/screens/PlaylistScreen";

const Stack = createNativeStackNavigator<RootStackParamList>();

// 1. Définition du composant HomeScreen (Connexion)
type HomeScreenProps = NativeStackScreenProps<RootStackParamList, "Home">;

function HomeScreen({ navigation }: HomeScreenProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  const API_URL =
    Platform.OS === "android"
      ? "http://10.0.2.2:3000"
      : "http://localhost:3000";

  async function login() {
    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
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

      await AsyncStorage.setItem("authToken", data.token);

      setMessage("Login successful");
      navigation.navigate("Playlist", {
        playlistId: "809790bb-d9db-43d7-b718-9d848c1a2d9e",
      });
    } catch (error) {
      console.log(error);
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

      {message ? <Text>{message}</Text> : null}
    </View>
  );
}

// 2. Configuration du Linking pour l'accès Web via l'URL
const linking = {
  prefixes: ["http://localhost:8081", "myApp://"],
  config: {
    screens: {
      Home: "",
      Playlist: "playlist/:playlistId",
    },
  },
};

// 3. Composant principal App avec la Navigation
export default function App() {
  return (
    <NavigationContainer linking={linking}>
      <Stack.Navigator initialRouteName="Home">
        <Stack.Screen
          name="Home"
          component={HomeScreen}
          options={{ title: "Connexion" }}
        />
        <Stack.Screen
          name="Playlist"
          component={PlaylistScreen}
          options={{ title: "Playlist" }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 15,
  },
  title: {
    fontSize: 32,
    fontWeight: "bold",
  },
  input: {
    width: 250,
    padding: 10,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 5,
  },
});
