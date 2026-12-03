import React, { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { createNavigationContainerRef, NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { MiniPlayer } from "./src/components/MiniPlayer";
import { BackendProvider } from "./src/context/BackendContext";
import { AuthProvider, useAuth } from "./src/context/AuthContext";
import { PlayerProvider, usePlayer } from "./src/context/PlayerContext";
import { RootStackParamList } from "./src/navigation/types";
import { AccountScreen } from "./src/screens/AccountScreen";
import { CinemaScreen } from "./src/screens/CinemaScreen";
import { DiscoverScreen } from "./src/screens/DiscoverScreen";
import { FriendsScreen } from "./src/screens/FriendsScreen";
import { ProfileScreen } from "./src/screens/ProfileScreen";
import { ForgotPasswordScreen } from "./src/screens/ForgotPasswordScreen";
import { LibraryScreen } from "./src/screens/LibraryScreen";
import { LoginScreen } from "./src/screens/LoginScreen";
import { MembersScreen } from "./src/screens/MembersScreen";
import { PlayerScreen } from "./src/screens/PlayerScreen";
import { RegisterScreen } from "./src/screens/RegisterScreen";
import { ResetPasswordScreen } from "./src/screens/ResetPasswordScreen";
import { RoomScreen } from "./src/screens/RoomScreen";
import { VerifyEmailScreen } from "./src/screens/VerifyEmailScreen";
import { SearchScreen } from "./src/screens/SearchScreen";
import { SettingsScreen } from "./src/screens/SettingsScreen";
import { colors } from "./src/theme";

const Stack = createNativeStackNavigator<RootStackParamList>();
const navigationRef = createNavigationContainerRef<RootStackParamList>();

const linking = {
  prefixes: ["http://localhost:8081", "myApp://"],
  config: {
    screens: {
      Register: "register",
      Login: "",
      Library: "library",
      Room: "playlist/:playlistId",
      ForgotPassword: "forgot-password",
      ResetPassword: "reset-password",
      Settings: "settings",
      VerifyEmail: "verify-email",
    },
  },
};

// Pas d'en-tête natif : chaque écran dessine sa propre barre (TopBar), comme dans le prototype.
const screenOptions = { headerShown: false, contentStyle: { backgroundColor: colors.paper } };

// Écrans où le mini-lecteur est masqué : le Player et le Cinema Mode sont déjà « la platine ».
const NO_MINI = ["Player", "Cinema"];

function Navigation() {
  const { status } = useAuth();
  const { current } = usePlayer();
  const [routeName, setRouteName] = useState<string | undefined>();

  if (status === "loading") {
    return (
      <View style={{ flex: 1, backgroundColor: colors.paper, justifyContent: "center" }}>
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }

  const signedIn = status === "signedIn";
  const showMini = signedIn && current && routeName && !NO_MINI.includes(routeName);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <NavigationContainer
        ref={navigationRef}
        linking={linking}
        onReady={() => setRouteName(navigationRef.getCurrentRoute()?.name)}
        onStateChange={() => setRouteName(navigationRef.getCurrentRoute()?.name)}
      >
        {/* Les écrans affichés dépendent de la session : se connecter ou se déconnecter
            change la pile sans navigation manuelle. */}
        <Stack.Navigator screenOptions={screenOptions}>
          {signedIn ? (
            <>
              <Stack.Screen name="Library" component={LibraryScreen} />
              <Stack.Screen name="Room" component={RoomScreen} />
              <Stack.Screen name="Search" component={SearchScreen} />
              <Stack.Screen name="Members" component={MembersScreen} />
              <Stack.Screen name="Account" component={AccountScreen} />
              <Stack.Screen name="Discover" component={DiscoverScreen} />
              <Stack.Screen name="Profile" component={ProfileScreen} />
              <Stack.Screen name="Friends" component={FriendsScreen} />
              <Stack.Screen name="Settings" component={SettingsScreen} />
              <Stack.Screen name="VerifyEmail" component={VerifyEmailScreen} />
              <Stack.Screen name="Player" component={PlayerScreen} options={{ animation: "slide_from_bottom" }} />
              <Stack.Screen name="Cinema" component={CinemaScreen} options={{ animation: "fade", presentation: "fullScreenModal" }} />
              <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
            </>
          ) : (
            <>
              <Stack.Screen name="Login" component={LoginScreen} />
              <Stack.Screen name="Register" component={RegisterScreen} />
              <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
              <Stack.Screen name="VerifyEmail" component={VerifyEmailScreen} />
              <Stack.Screen name="Settings" component={SettingsScreen} />
              <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>

      {showMini ? (
        <MiniPlayer onOpen={() => navigationRef.navigate("Player")} />
      ) : null}
    </View>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    FragmentMono: require("./assets/fonts/FragmentMono-Regular.ttf"),
  });

  // Sans la police, on attend : évite un flash de texte dans une autre fonte.
  if (!fontsLoaded) {
    return <View style={{ flex: 1, backgroundColor: colors.paper }} />;
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <BackendProvider>
        <AuthProvider>
          <PlayerProvider>
            <Navigation />
          </PlayerProvider>
        </AuthProvider>
      </BackendProvider>
    </SafeAreaProvider>
  );
}
