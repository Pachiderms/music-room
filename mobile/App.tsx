import React, { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { RegisterScreen } from "./src/screens/RegisterScreen";
import { LoginScreen } from "./src/screens/LoginScreen";
import { HomeScreen } from "./src/screens/HomeScreen";
import { UserScreen } from "./src/screens/UserScreen";
import { PlaylistScreen } from "./src/screens/PlaylistScreen";

export type RootStackParamList = {
  Register: undefined;
  Login: undefined;
  Home: undefined;
  User: undefined;
  Playlist: { playlistId: string };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

const linking = {
  prefixes: ["http://localhost:8081", "myApp://"],
  config: {
    screens: {
      Register: "register",
      Login: "",
      User: "user",
      Playlist: "playlist/:playlistId",
    },
  },
};

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadToken() {
      const savedToken = await AsyncStorage.getItem("authToken");

      setToken(savedToken);
      setLoading(false);
    }

    loadToken();
  }, []);

  if (loading) {
    return (
      <View>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <NavigationContainer linking={linking}>
      <Stack.Navigator initialRouteName={token ? "Home" : "Login"}>
        <Stack.Screen
          name="Register"
          component={RegisterScreen}
          options={{ title: "Créer un compte", headerShown: false }}
        />

        <Stack.Screen
          name="Login"
          component={LoginScreen}
          options={{ title: "Connexion", headerShown: false }}
        />

        <Stack.Screen
          name="Home"
          component={HomeScreen}
          options={{ title: "Home" }}
        />

        <Stack.Screen
          name="User"
          component={UserScreen}
          options={{ title: "Mes Playlists", headerBackVisible: false }}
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