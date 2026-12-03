import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, Pressable, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { Glow } from "../components/objects/Glow";
import { Key, Txt } from "../components/ui";
import { usePlayer } from "../context/PlayerContext";
import { largeCover } from "../lib/cover";
import { progressRatio } from "../lib/playback";
import { tintFromId } from "../lib/tint";
import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Cinema">;

const BAR = 112; // hauteur des deux bandes noires (concept G)
const HIDE_AFTER_MS = 4000;

// Cinema Mode : la pochette s'ouvre jusqu'au plein cadre, deux bandes noires se referment,
// la lumière respire dans la teinte du morceau, les commandes s'effacent seules.
// Non reproduits : le grain de pellicule et les sous-titres du prototype (pas de données réelles).
export function CinemaScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  // Même état de lecture que le Player : entrer ou sortir du Cinema Mode ne coupe jamais le son.
  const { current, queue, index, state, position, duration, toggle, next, previous } = usePlayer();

  const [uiVisible, setUiVisible] = useState(true);
  const [coverFailed, setCoverFailed] = useState(false);

  const open = useRef(new Animated.Value(0)).current; // 0 → 1 : ouverture du cadre
  const drift = useRef(new Animated.Value(0)).current; // lent zoom de l'image
  const breathe = useRef(new Animated.Value(0)).current; // respiration de la lumière
  const controls = useRef(new Animated.Value(1)).current; // opacité des commandes

  useEffect(() => {
    Animated.timing(open, { toValue: 1, duration: 1400, easing: Easing.bezier(0.7, 0, 0.2, 1), useNativeDriver: true }).start();
    const slow = (value: Animated.Value, duration: number) =>
      Animated.loop(Animated.sequence([
        Animated.timing(value, { toValue: 1, duration, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(value, { toValue: 0, duration, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]));
    const a = slow(drift, 45000);
    const b = slow(breathe, 6000);
    a.start();
    b.start();
    return () => { a.stop(); b.stop(); };
  }, [open, drift, breathe]);

  // Les commandes se fondent après quelques secondes ; un appui les ramène.
  useEffect(() => {
    Animated.timing(controls, { toValue: uiVisible ? 1 : 0, duration: 900, useNativeDriver: true }).start();
    if (!uiVisible) return;
    const timer = setTimeout(() => setUiVisible(false), HIDE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [uiVisible, controls]);

  useEffect(() => {
    if (!current) navigation.goBack();
  }, [current, navigation]);
  if (!current) return <View style={styles.root} />;

  const { track } = current.item;
  const tint = tintFromId(track.id);
  const cover = coverFailed ? track.coverImageUrl : largeCover(track.coverImageUrl);
  const canPlay = state === "playing" || state === "paused";

  const scale = open.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] });
  const bandTop = open.interpolate({ inputRange: [0, 1], outputRange: [-BAR - insets.top, 0] });
  const bandBottom = open.interpolate({ inputRange: [0, 1], outputRange: [BAR + insets.bottom, 0] });
  const zoom = drift.interpolate({ inputRange: [0, 1], outputRange: [1.02, 1.1] });
  const glowOpacity = breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 0.3] });

  return (
    <Pressable style={styles.root} onPress={() => setUiVisible(true)} accessibilityLabel="Cinema Mode">
      <StatusBar style="light" />

      {/* image plein cadre, entre les deux bandes */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: open, transform: [{ scale }] }]}>
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: zoom }] }]}>
          {cover ? (
            <Image
              source={{ uri: cover }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
              onError={() => setCoverFailed(true)}
              accessibilityIgnoresInvertColors
            />
          ) : (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: tint, opacity: 0.55 }]} />
          )}
        </Animated.View>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.28)" }]} />
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", opacity: glowOpacity }]}>
          <Glow tint={tint} size={620} strength={0.34} />
        </Animated.View>
      </Animated.View>

      {/* bande du haut : titre à gauche, artiste à droite */}
      <Animated.View style={[styles.band, { top: 0, height: BAR + insets.top, paddingTop: insets.top, transform: [{ translateY: bandTop }], justifyContent: "flex-end" }]}>
        <View style={styles.bandRow}>
          <Txt numberOfLines={1} style={styles.light}>{track.title}</Txt>
          <Txt numberOfLines={1} style={[styles.light, { color: colors.cinemaGrey, textAlign: "right" }]}>{track.artist}</Txt>
        </View>
      </Animated.View>

      {/* bande du bas : commandes discrètes, qui s'effacent */}
      <Animated.View style={[styles.band, { bottom: 0, height: BAR + insets.bottom, paddingBottom: insets.bottom, transform: [{ translateY: bandBottom }] }]}>
        <Animated.View style={{ opacity: controls, paddingHorizontal: 24 }} pointerEvents={uiVisible ? "auto" : "none"}>
          {/* progression réelle du lecteur audio (rien tant qu'il n'y a pas d'extrait) */}
          <View style={styles.progress}>
            <View style={{ height: 1, backgroundColor: colors.cinemaText, width: `${progressRatio(position, duration) * 100}%` }} />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <CinemaKey label="PREV" onPress={() => { setCoverFailed(false); previous(); }} />
            <CinemaKey label={state === "playing" ? "PAUSE" : "PLAY"} onPress={toggle} disabled={!canPlay} />
            <CinemaKey label="NEXT" onPress={() => { setCoverFailed(false); next(); }} disabled={index >= 0 && index >= queue.length - 1} />
            <View style={{ flex: 1 }} />
            <CinemaKey label="LEAVE" onPress={() => navigation.goBack()} />
          </View>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

function CinemaKey({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={{ minHeight: 44, minWidth: 56, justifyContent: "center", opacity: disabled ? 0.3 : 1 }}>
      <Txt style={styles.light}>{label}</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black },
  band: { position: "absolute", left: 0, right: 0, backgroundColor: colors.black, zIndex: 4 },
  bandRow: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 24, paddingBottom: 14, gap: 16 },
  progress: { height: 1, backgroundColor: "rgba(232,231,227,0.22)", marginTop: 18, marginBottom: 4 },
  light: { color: colors.cinemaText, fontSize: 11.5, letterSpacing: 0.35, flexShrink: 1 },
});
