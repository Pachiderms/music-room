import React, { useEffect, useRef } from "react";
import { Animated, Easing, Image, View } from "react-native";

import { colors } from "../../theme";
import { withAlpha } from "../../lib/tint";
import { Glow } from "./Glow";

interface SleeveProps {
  size: number; // côté de la pochette
  coverUrl: string | null;
  tint: string;
  spin?: boolean; // le vinyle tourne
  glow?: boolean;
}

// Un morceau est un disque : pochette carrée (la vraie image Deezer) et vinyle qui en sort
// par la droite, comme dans le Player du concept G.
export function Sleeve({ size, coverUrl, tint, spin, glow }: SleeveProps) {
  const disc = size * 0.96;
  const turn = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!spin) return;
    const loop = Animated.loop(
      Animated.timing(turn, { toValue: 1, duration: 1800, easing: Easing.linear, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [spin, turn]);

  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  const rings = [1, 0.84, 0.68, 0.52];

  return (
    <View style={{ width: size * 1.4, height: size, justifyContent: "center" }}>
      {glow ? (
        <View style={{ position: "absolute", left: size * 0.2, top: -size * 0.1 }}>
          <Glow tint={tint} size={size * 1.25} />
        </View>
      ) : null}

      {/* vinyle, derrière la pochette */}
      <Animated.View
        style={{
          position: "absolute",
          left: size * 0.44,
          top: (size - disc) / 2,
          width: disc,
          height: disc,
          borderRadius: disc / 2,
          backgroundColor: "#141414",
          alignItems: "center",
          justifyContent: "center",
          transform: [{ rotate }],
        }}
      >
        {rings.map((r) => (
          <View
            key={r}
            style={{
              position: "absolute",
              width: disc * r,
              height: disc * r,
              borderRadius: (disc * r) / 2,
              borderWidth: 1,
              borderColor: "#262626",
            }}
          />
        ))}
        {/* reflet : permet de voir la rotation */}
        <View
          style={{
            position: "absolute",
            top: disc * 0.08,
            width: 2,
            height: disc * 0.16,
            backgroundColor: withAlpha("#ffffff", 0.35),
          }}
        />
        <View style={{ width: disc * 0.34, height: disc * 0.34, borderRadius: disc * 0.17, backgroundColor: tint, alignItems: "center", justifyContent: "center" }}>
          <View style={{ width: disc * 0.05, height: disc * 0.05, borderRadius: disc * 0.025, backgroundColor: colors.paper }} />
        </View>
      </Animated.View>

      {/* pochette */}
      <View style={{ width: size, height: size, backgroundColor: tint, overflow: "hidden" }}>
        {coverUrl ? <Image source={{ uri: coverUrl }} style={{ width: size, height: size }} accessibilityIgnoresInvertColors /> : null}
      </View>
    </View>
  );
}
