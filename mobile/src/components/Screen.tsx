import React from "react";
import { ScrollView, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, space } from "../theme";

interface ScreenProps {
  children: React.ReactNode;
  scroll?: boolean; // true : le contenu défile
  // Place laissée en bas pour le mini-lecteur persistant.
  bottomInset?: number;
  style?: StyleProp<ViewStyle>;
}

// Fond « papier » + marge haute sous l'encoche. Tous les écrans du jeu clair passent par là.
export function Screen({ children, scroll, bottomInset = 0, style }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const padTop = Math.max(insets.top, 12) + 8;

  if (scroll) {
    return (
      <ScrollView
        style={styles.root}
        contentContainerStyle={[{ paddingTop: padTop, paddingBottom: bottomInset + 40 }, style]}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    );
  }
  return <View style={[styles.root, { paddingTop: padTop, paddingBottom: bottomInset }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
});

export const EDGE = space.edge;
