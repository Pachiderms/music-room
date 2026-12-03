import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Key, Txt } from "./ui";
import { formatDuration } from "../lib/format";
import { progressRatio } from "../lib/playback";
import { colors } from "../theme";
import { usePlayer } from "../context/PlayerContext";

export const MINI_HEIGHT = 74;

interface MiniPlayerProps {
  onOpen: () => void; // ouvre le Player
}

// Bande persistante en bas des écrans : même état de lecture que le Player (un seul lecteur
// audio, voir PlayerContext). Un appui sur le titre ouvre le Player.
export function MiniPlayer({ onOpen }: MiniPlayerProps) {
  const insets = useSafeAreaInsets();
  const { current, state, position, duration, toggle, clear } = usePlayer();
  if (!current) return null;
  const { track } = current.item;
  const playable = state === "playing" || state === "paused" || state === "loading";

  return (
    <View style={[styles.bar, { height: MINI_HEIGHT + insets.bottom, paddingBottom: insets.bottom }]}>
      {/* progression réelle : un filet qui avance avec le lecteur audio */}
      <View style={[styles.progress, { width: `${progressRatio(position, duration) * 100}%` }]} />
      <Key
        label={state === "playing" ? "PAUSE" : "PLAY"}
        onPress={toggle}
        disabled={state !== "playing" && state !== "paused"}
        style={{ width: 70, paddingHorizontal: 0 }}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Ouvrir le Player : ${track.title}, ${track.artist}`}
        onPress={onOpen}
        style={styles.main}
      >
        <View style={{ flex: 1 }}>
          <Txt numberOfLines={1} size={12}>{track.title}</Txt>
          <Txt numberOfLines={1} grey size={11}>{state === "unavailable" ? "NO AUDIO" : state === "error" ? "AUDIO ERROR" : track.artist}</Txt>
        </View>
        <Txt grey size={11} style={{ marginRight: 4 }}>
          {playable && duration > 0 ? formatDuration(position) : formatDuration(track.duration)}
        </Txt>
      </Pressable>
      <Key label="×" onPress={clear} style={{ minWidth: 44, paddingHorizontal: 0 }} />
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
    paddingLeft: 6,
    paddingRight: 6,
  },
  progress: { position: "absolute", left: 0, top: -1, height: 1, backgroundColor: colors.ink },
  main: { flex: 1, flexDirection: "row", alignItems: "center", minHeight: 44 },
});
