import React from "react";
import { View } from "react-native";

import { Txt } from "../ui";
import { colors } from "../../theme";
import { Glow } from "./Glow";

interface CassetteProps {
  width: number;
  tint: string;
  code: string; // « MX-003 »
  title: string;
  glow?: boolean;
}

// Une playlist est une cassette : le « mixtape » du prototype, dessiné avec des View.
// Proportions réelles d'une K7 : environ 1,6 de large pour 1 de haut.
export function Cassette({ width, tint, code, title, glow }: CassetteProps) {
  const h = width * 0.64;
  const u = width / 105; // unité de dessin : le prototype est dessiné sur 105 px de large

  const reel = (left: number) => (
    <View
      style={{
        position: "absolute",
        left,
        top: 2.5 * u,
        width: 17 * u,
        height: 17 * u,
        borderRadius: 9 * u,
        backgroundColor: colors.paper,
        borderWidth: 3 * u,
        borderColor: colors.ink,
      }}
    />
  );

  return (
    <View style={{ width, height: h, alignItems: "center", justifyContent: "center" }}>
      {glow ? <Glow tint={tint} size={width * 1.5} /> : null}
      {/* boîtier */}
      <View style={{ width, height: h, backgroundColor: "#2b2b29", borderRadius: 4 * u, overflow: "hidden" }}>
        {/* étiquette blanche, liseré de teinte en haut */}
        <View style={{ position: "absolute", left: 6 * u, right: 6 * u, top: 6 * u, height: 36 * u, backgroundColor: "#f2f1ec" }}>
          <View style={{ height: 3 * u, backgroundColor: tint }} />
          <View style={{ paddingHorizontal: 3 * u, paddingTop: 2 * u }}>
            <Txt numberOfLines={1} style={{ fontSize: Math.max(4, 3.6 * u), lineHeight: Math.max(5, 4.6 * u) }}>{code} {title}</Txt>
          </View>
          {/* fenêtre avec les deux bobines */}
          <View
            style={{
              position: "absolute",
              left: 14 * u,
              right: 14 * u,
              bottom: 3 * u,
              height: 22 * u,
              backgroundColor: "#d9d7d1",
              borderRadius: 11 * u,
            }}
          >
            {reel(5 * u)}
            {reel(width - 12 * u - 28 * u - 17 * u)}
          </View>
        </View>
        {/* pied du boîtier */}
        <View
          style={{
            position: "absolute",
            left: 22 * u,
            right: 22 * u,
            bottom: 0,
            height: 15 * u,
            backgroundColor: "#1c1c1b",
            borderTopLeftRadius: 5 * u,
            borderTopRightRadius: 5 * u,
          }}
        />
      </View>
    </View>
  );
}
