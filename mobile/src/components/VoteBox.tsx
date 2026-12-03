import React from "react";
import { Pressable } from "react-native";

import { Txt } from "./ui";
import { colors } from "../theme";

interface VoteBoxProps {
  count: number;
  mine: boolean; // l'utilisateur a voté pour cette ligne
  disabled?: boolean;
  onPress: () => void;
}

// Le vote en case du concept G : « +9 », plein d'encre quand c'est mon vote.
export function VoteBox({ count, mine, disabled, onPress }: VoteBoxProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={mine ? `Retirer mon vote, ${count} votes` : `Voter, ${count} votes`}
      accessibilityState={{ selected: mine, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
      style={{
        minWidth: 40,
        height: 32,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: mine ? colors.ink : colors.hair,
        backgroundColor: mine ? colors.ink : "transparent",
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <Txt size={11} style={{ color: mine ? colors.paper : colors.ink }}>
        {count > 0 ? `+${count}` : "0"}
      </Txt>
    </Pressable>
  );
}
