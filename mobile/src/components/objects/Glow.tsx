import React from "react";
import { View } from "react-native";

import { withAlpha } from "../../lib/tint";

// Halo de couleur derrière un objet (le « .F-ob::before » du prototype : un dégradé radial).
// React Native n'a pas de dégradé radial natif : on empile des disques de plus en plus
// petits, de plus en plus opaques. Pas de dépendance en plus.
export function Glow({ tint, size, strength = 0.22 }: { tint: string; size: number; strength?: number }) {
  const steps = 20; // plus il y en a, plus le dégradé est doux
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", width: size, height: size, alignItems: "center", justifyContent: "center" }}
    >
      {Array.from({ length: steps }, (_, i) => {
        const d = size * (1 - i / steps);
        return (
          <View
            key={i}
            style={{
              position: "absolute",
              width: d,
              height: d,
              borderRadius: d / 2,
              backgroundColor: withAlpha(tint, strength / steps),
            }}
          />
        );
      })}
    </View>
  );
}
