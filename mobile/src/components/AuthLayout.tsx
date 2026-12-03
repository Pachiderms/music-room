import React from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";

import { Screen, EDGE } from "./Screen";
import { Txt } from "./ui";
import { Cassette } from "./objects/Cassette";
import { colors } from "../theme";

// Cadre commun des écrans avant connexion : la marque, une cassette, puis le formulaire.
export function AuthLayout({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.paper }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Screen scroll>
        <View style={{ paddingHorizontal: EDGE }}>
          <Txt size={13}>MUSIC ROOM</Txt>
          <View style={{ marginTop: 36, marginBottom: 8 }}>
            <Cassette width={120} tint="#d4533b" code="MX-001" title="MUSIC ROOM" glow />
          </View>
          <Txt grey size={11} style={{ marginTop: 28 }}>{title}</Txt>
          {children}
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}
