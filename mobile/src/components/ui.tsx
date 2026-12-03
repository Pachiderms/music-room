// Briques visuelles de base du concept G. Aucune logique métier ici.

import React from "react";
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextProps,
  TextStyle,
  View,
  ViewStyle,
} from "react-native";

import { colors, font, FONT, space } from "../theme";

// ---------- Texte ----------

interface TxtProps extends TextProps {
  grey?: boolean; // texte secondaire
  size?: number;
  raw?: boolean; // true : garde la casse d'origine (e-mails, messages)
}

// Tout le texte de l'application est en capitales, comme dans le prototype.
export function Txt({ grey, size, raw, style, ...props }: TxtProps) {
  return (
    <Text
      {...props}
      style={[
        styles.text,
        grey && { color: colors.grey },
        size !== undefined && { fontSize: size },
        !raw && { textTransform: "uppercase" },
        style,
      ]}
    />
  );
}

// Petit carré plein : repère « en direct / en lecture » (.sq du prototype).
export function Square({ off, style }: { off?: boolean; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.square, off && styles.squareOff, style]} />;
}

// ---------- Boutons ----------

interface KeyProps {
  label: string;
  onPress?: () => void;
  // text : texte nu · solid : fond encre (action principale) · outline : cadre fin
  variant?: "text" | "solid" | "outline";
  grey?: boolean;
  disabled?: boolean;
  square?: boolean; // ajoute le carré plein devant le libellé
  style?: StyleProp<ViewStyle>;
}

export function Key({ label, onPress, variant = "text", grey, disabled, square, style }: KeyProps) {
  const solid = variant === "solid";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.key,
        variant === "solid" && styles.keySolid,
        variant === "outline" && styles.keyOutline,
        pressed && { opacity: 0.55 },
        disabled && { opacity: 0.35 },
        style,
      ]}
    >
      {square ? <Square style={{ backgroundColor: solid ? colors.paper : colors.ink, marginRight: 8 }} /> : null}
      <Txt grey={grey && !solid} style={solid ? { color: colors.paper } : undefined}>
        {label}
      </Txt>
    </Pressable>
  );
}

// ---------- Champ de saisie ----------

interface FieldProps extends TextInputProps {
  label?: string;
}

// Une ligne, un filet dessous. Pas de boîte arrondie.
export function Field({ label, style, ...props }: FieldProps) {
  return (
    <View style={{ marginTop: 18 }}>
      {label ? <Txt grey size={font.small}>{label}</Txt> : null}
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.grey}
        selectionColor={colors.ink}
        {...props}
        style={[styles.input, style]}
      />
    </View>
  );
}

// ---------- Structure ----------

// Filet fin pleine largeur.
export function Hair({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: 1, backgroundColor: colors.hair }, style]} />;
}

// Titre de section : « CONTRIBUTORS » à gauche, action facultative à droite.
export function SectionLabel({
  title,
  right,
  style,
}: {
  title: string;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.label, style]}>
      <Txt grey size={font.small}>{title}</Txt>
      {right}
    </View>
  );
}

// Message d'état ou d'erreur sous un formulaire.
export function Notice({ text, error }: { text: string; error?: boolean }) {
  if (!text) return null;
  return (
    <Txt raw accessibilityRole="alert" style={{ marginTop: 16, color: error ? colors.error : colors.ink }}>
      {text}
    </Txt>
  );
}

const styles = StyleSheet.create({
  text: {
    fontFamily: FONT,
    fontSize: font.body,
    color: colors.ink,
    letterSpacing: font.spacing,
    lineHeight: font.body * 1.5,
  } as TextStyle,
  square: { width: 7, height: 7, backgroundColor: colors.ink },
  squareOff: { backgroundColor: "transparent", borderWidth: 1, borderColor: colors.grey },
  key: {
    minHeight: space.touch,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  keySolid: { backgroundColor: colors.ink },
  keyOutline: { borderWidth: 1, borderColor: colors.ink },
  input: {
    height: 46,
    fontFamily: FONT,
    fontSize: font.input,
    color: colors.ink,
    letterSpacing: font.spacing,
    borderBottomWidth: 1,
    borderBottomColor: colors.ink,
    paddingHorizontal: 0,
  },
  label: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: space.edge,
    paddingTop: 36,
    paddingBottom: 6,
  },
});

// Fonction dont l'interface existe mais dont la route back-end n'existe pas encore :
// on le dit franchement plutôt que d'afficher une fausse réponse.
export function Unavailable({ what }: { what: string }) {
  return (
    <View style={{ paddingHorizontal: space.edge, paddingTop: 20 }}>
      <Txt size={12}>{what}: UNAVAILABLE</Txt>
      <Txt grey size={10} style={{ marginTop: 6, lineHeight: 15 }}>
        THE BACK-END DOES NOT OFFER THIS YET. THE SCREEN IS READY AND WILL TURN ON WITH THE ROUTES
        DESCRIBED IN DOCS/FRONTEND-BACKEND-CONTRACTS.MD.
      </Txt>
    </View>
  );
}
