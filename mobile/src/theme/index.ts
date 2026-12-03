// Direction artistique G : archive grise, brute, fonctionnelle.
// Valeurs reprises du prototype (Music_Room___sept_directions.html, concept G).

export const colors = {
  paper: "#e9e8e4", // fond (--bg)
  ink: "#161616", // texte et traits pleins (--ink)
  grey: "rgba(22,22,22,0.62)", // texte secondaire (--g du concept G)
  hair: "rgba(22,22,22,0.18)", // filets (--h du concept G)
  wash: "rgba(22,22,22,0.06)", // fond léger (survol, ligne active)
  black: "#000000", // Cinema Mode
  cinemaText: "#e8e7e3",
  cinemaGrey: "rgba(232,231,227,0.62)",
  error: "#8a1c1c",
};

// Une seule famille : Fragment Mono (chargée dans App.tsx).
export const FONT = "FragmentMono";

export const font = {
  body: 12.5,
  title: 13,
  small: 11,
  tiny: 10,
  input: 16,
  big: 18, // titre du Player
  spacing: 0.25, // letter-spacing .02em
};

export const space = {
  edge: 24, // marge latérale des écrans (concept G)
  touch: 44, // zone tactile minimale
};
