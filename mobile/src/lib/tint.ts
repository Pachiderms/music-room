// Teinte d'un objet. Le prototype tire la teinte de la pochette ; ici elle est dérivée de
// l'identifiant (stable d'un appel à l'autre), sans bibliothèque d'analyse d'image.

import { hashString } from "./format";

function hslToHex(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * c)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

// Couleur de teinte (désaturée, comme dans le prototype) pour un identifiant donné.
export function tintFromId(id: string): string {
  const hue = hashString(id) % 360;
  return hslToHex(hue, 0.55, 0.5);
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Mélange deux couleurs hexadécimales : ratio 0 -> a, 1 -> b.
export function mixHex(a: string, b: string, ratio: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const mix = (x: number, y: number) =>
    Math.round(x + (y - x) * ratio)
      .toString(16)
      .padStart(2, "0");
  return `#${mix(ar, br)}${mix(ag, bg)}${mix(ab, bb)}`;
}

// Couleur rgba à partir d'un hexadécimal (pour les halos translucides).
export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}
