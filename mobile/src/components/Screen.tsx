import React from "react";
import { RefreshControl, ScrollView, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, space } from "../theme";

interface ScreenProps {
  children: React.ReactNode;
  scroll?: boolean; // true : le contenu défile
  // Place laissée en bas pour le mini-lecteur persistant.
  bottomInset?: number;
  style?: StyleProp<ViewStyle>;
  // Tirer pour rafraîchir (écrans à défilement) : le fond reste celui du back-end.
  onRefresh?: () => void;
  refreshing?: boolean;
}

// Fond « papier » + marge haute sous l'encoche. Tous les écrans du jeu clair passent par là.
export function Screen({ children, scroll, bottomInset = 0, style, onRefresh, refreshing = false }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const padTop = Math.max(insets.top, 12) + 8;

  if (scroll) {
    return (
      <ScrollView
        style={styles.root}
        // Dernière ligne jamais sous la barre de gestes, ni sous le clavier (iOS).
        contentContainerStyle={[{ paddingTop: padTop, paddingBottom: bottomInset + 40 + insets.bottom }, style]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.ink} /> : undefined}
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
