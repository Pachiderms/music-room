import React, { useState } from "react";
import { View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { GoogleLoginButton } from "../components/GoogleLoginButton";
import { MINI_HEIGHT } from "../components/MiniPlayer";
import { Screen, EDGE } from "../components/Screen";
import { TopBar } from "../components/TopBar";
import { Hair, Key, SectionLabel, Txt } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { usePlayer } from "../context/PlayerContext";
import { useBackend } from "../context/BackendContext";
import { features } from "../features";
import { RootStackParamList } from "../navigation/types";
import { api } from "../services/api";

type Props = NativeStackScreenProps<RootStackParamList, "Account">;

export function AccountScreen({ navigation }: Props) {
  const { user, userId, signOut } = useAuth();
  const { current, clear } = usePlayer();
  const { apiUrl, isDefault } = useBackend();
  const [linkMessage, setLinkMessage] = useState("");

  async function leave() {
    clear();
    await signOut(); // la navigation revient seule à l'écran de connexion
  }

  return (
    <Screen scroll bottomInset={current ? MINI_HEIGHT : 0}>
      <TopBar onBack={navigation.goBack} center="ACCOUNT" />
      <SectionLabel title="YOU" />
      <Line label="NAME" value={user?.name ?? "—"} />
      <Line label="E-MAIL" value={user?.email ?? "—"} raw />
      <Line label="ID" value={userId ?? "—"} raw />
      <View style={{ paddingHorizontal: EDGE - 14, marginTop: 12, flexDirection: "row", flexWrap: "wrap" }}>
        <Key label="PROFILE" grey onPress={() => navigation.navigate("Profile")} />
        <Key label="FRIENDS" grey onPress={() => navigation.navigate("Friends")} />
      </View>
      <SectionLabel title="GOOGLE" />
      <Hair />
      {features.googleLink ? (
        <View style={{ paddingHorizontal: EDGE - 14 }}>
          <GoogleLoginButton
            link={{ label: "LINK GOOGLE ACCOUNT", exchange: api.auth.linkGoogle }}
            onSuccess={() => setLinkMessage("Compte Google rattaché.")}
            onError={setLinkMessage}
          />
          {linkMessage ? <Txt raw size={11} style={{ paddingHorizontal: 14, paddingTop: 6 }}>{linkMessage}</Txt> : null}
        </View>
      ) : (
        <Txt grey size={10} style={{ paddingHorizontal: EDGE, paddingTop: 10 }}>
          LINK GOOGLE ACCOUNT: UNAVAILABLE. NEEDS A BACK-END ROUTE (SEE CONTRACTS DOC).
        </Txt>
      )}
      <SectionLabel title="SERVER" />
      <Line label="API" value={apiUrl} raw />
      <Line label="SOURCE" value={isDefault ? "DEFAULT" : "SET IN APP"} />
      <Hair />
      <View style={{ paddingHorizontal: EDGE - 14, marginTop: 12, alignSelf: "flex-start" }}>
        <Key label="CHANGE ADDRESS" grey onPress={() => navigation.navigate("Settings")} />
      </View>
      <View style={{ paddingHorizontal: EDGE - 14, marginTop: 28, alignSelf: "flex-start" }}>
        <Key label="SIGN OUT" variant="outline" onPress={leave} style={{ marginLeft: 14 }} />
      </View>
    </Screen>
  );
}

function Line({ label, value, raw }: { label: string; value: string; raw?: boolean }) {
  return (
    <View>
      <Hair />
      <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: EDGE, paddingVertical: 11 }}>
        <Txt grey size={11}>{label}</Txt>
        <Txt raw={raw} numberOfLines={1} style={{ flexShrink: 1, marginLeft: 16 }}>{value}</Txt>
      </View>
    </View>
  );
}
