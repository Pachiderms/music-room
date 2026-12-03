import React from "react";
import { StyleSheet, View } from "react-native";

import { Key, Txt } from "./ui";
import { space } from "../theme";

interface TopBarProps {
  onBack?: () => void;
  center?: string; // ex. « MX-003 »
  right?: { label: string; onPress: () => void; outline?: boolean };
  title?: string; // à gauche, à la place du bouton retour (écran racine)
}

// Barre du haut : « < » · repère au centre · action à droite.
export function TopBar({ onBack, center, right, title }: TopBarProps) {
  return (
    <View style={styles.row}>
      <View style={styles.side}>
        {onBack ? <Key label="<" onPress={onBack} style={{ paddingHorizontal: 0, minWidth: space.touch, alignSelf: "flex-start" }} /> : null}
        {title ? <Txt size={13} style={{ marginLeft: space.edge }}>{title}</Txt> : null}
      </View>
      {center ? <Txt grey size={11}>{center}</Txt> : null}
      <View style={[styles.side, { alignItems: "flex-end" }]}>
        {right ? (
          <Key
            label={right.label}
            onPress={right.onPress}
            variant={right.outline ? "outline" : "text"}
            grey={!right.outline}
            style={right.outline ? { marginRight: 10, minHeight: 34 } : { marginRight: 10 }}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: space.touch },
  side: { flex: 1, justifyContent: "center" },
});
