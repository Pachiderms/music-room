import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Key, Txt } from "./ui";
import { formatDuration } from "../lib/format";
import { colors } from "../theme";
import { Current } from "../context/PlayerContext";

export const MINI_HEIGHT = 74;

interface MiniPlayerProps {
  current: Current;
  onOpen: () => void; // ouvre le Player
  onClear: () => void; // retire le morceau de la platine
}

// Bande persistante en bas des écrans : le morceau sur la platine, un appui ouvre le Player.
export function MiniPlayer({ current, onOpen, onClear }: MiniPlayerProps) {
  const insets = useSafeAreaInsets();
  const { track } = current.item;

  return (
    <View style={[styles.bar, { height: MINI_HEIGHT + insets.bottom, paddingBottom: insets.bottom }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Ouvrir le Player : ${track.title}, ${track.artist}`}
        onPress={onOpen}
        style={styles.main}
      >
        <Txt size={11} style={{ width: 62 }}>PLAYER</Txt>
        <View style={{ flex: 1 }}>
          <Txt numberOfLines={1} size={12}>{track.title}</Txt>
          <Txt numberOfLines={1} grey size={11}>{track.artist}</Txt>
        </View>
        <Txt grey size={11} style={{ marginRight: 4 }}>{formatDuration(track.duration)}</Txt>
      </Pressable>
      <Key label="×" onPress={onClear} style={{ minWidth: 44, paddingHorizontal: 0 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.paper,
    borderTopWidth: 1,
    borderTopColor: colors.hair,
    paddingLeft: 24,
    paddingRight: 6,
  },
  main: { flex: 1, flexDirection: "row", alignItems: "center", minHeight: 44 },
});
