import React, { useRef, useState } from "react";
import { PanResponder, View } from "react-native";

import { Txt } from "./ui";
import { formatDuration } from "../lib/format";
import { progressRatio, seekTarget } from "../lib/playback";
import { colors } from "../theme";

const TICKS = 60;

interface RulerProps {
  position: number; // secondes (réelles)
  duration: number; // secondes (réelles) ; 0 = inconnue
  enabled: boolean; // false : pas d'extrait lisible, la règle est grisée et inerte
  onSeek: (seconds: number) => void;
}

// La règle graduée du Player (concept G) : on glisse ou on appuie pour se déplacer.
// Les temps affichés sont ceux du lecteur audio, jamais inventés.
export function Ruler({ position, duration, enabled, onSeek }: RulerProps) {
  const [width, setWidth] = useState(0);
  const [drag, setDrag] = useState<number | null>(null); // fraction pendant le glissement
  const canSeek = enabled && duration > 0;

  // Les valeurs lues par le PanResponder (créé une fois) passent par une ref.
  const live = useRef({ width: 0, duration: 0, canSeek: false, onSeek });
  live.current = { width, duration, canSeek, onSeek };

  const fraction = (x: number) => Math.min(1, Math.max(0, x / (live.current.width || 1)));

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => live.current.canSeek,
      onMoveShouldSetPanResponder: () => live.current.canSeek,
      onPanResponderGrant: (e) => setDrag(fraction(e.nativeEvent.locationX)),
      onPanResponderMove: (e) => setDrag(fraction(e.nativeEvent.locationX)),
      onPanResponderRelease: (e) => {
        live.current.onSeek(seekTarget(fraction(e.nativeEvent.locationX), live.current.duration));
        setDrag(null);
      },
      onPanResponderTerminate: () => setDrag(null),
    }),
  ).current;

  const ratio = drag ?? progressRatio(position, duration);
  const shown = drag !== null ? drag * duration : position;

  return (
    <View>
      <View
        {...pan.panHandlers}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        accessibilityRole="adjustable"
        accessibilityLabel="Position dans le morceau"
        accessibilityValue={canSeek ? { min: 0, max: Math.round(duration), now: Math.round(shown) } : undefined}
        // Équivalent pour le web, où accessibilityValue n'est pas relayé au navigateur.
        aria-valuemin={canSeek ? 0 : undefined}
        aria-valuemax={canSeek ? Math.round(duration) : undefined}
        aria-valuenow={canSeek ? Math.round(shown) : undefined}
        style={{ height: 42, opacity: enabled ? 1 : 0.35 }}
      >
        <View pointerEvents="none" style={{ flex: 1, flexDirection: "row", alignItems: "flex-end", paddingBottom: 6 }}>
          {Array.from({ length: TICKS }, (_, i) => {
            const played = i / TICKS < ratio;
            return (
              <View key={i} style={{ flex: 1, alignItems: "flex-start" }}>
                <View style={{ width: 1, height: i % 10 === 0 ? 16 : 8, backgroundColor: played ? colors.ink : colors.hair }} />
              </View>
            );
          })}
        </View>
        {canSeek ? (
          <View pointerEvents="none" style={{ position: "absolute", left: `${ratio * 100}%`, top: 0, bottom: 6, width: 2, marginLeft: -1, backgroundColor: colors.ink }} />
        ) : null}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 2 }}>
        <Txt size={11}>{canSeek ? formatDuration(shown) : "--:--"}</Txt>
        <Txt grey size={11}>{canSeek ? formatDuration(duration) : "--:--"}</Txt>
      </View>
    </View>
  );
}
