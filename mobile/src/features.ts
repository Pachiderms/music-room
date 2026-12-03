import { parseFeatures } from "./lib/features";

// Drapeaux lus une fois au lancement (voir lib/features.ts).
export const features = parseFeatures(process.env.EXPO_PUBLIC_FEATURES);
