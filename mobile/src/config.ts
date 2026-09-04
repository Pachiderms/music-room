import { Platform } from "react-native";

const DEFAULT_API_URL = Platform.select({
  android: "http://10.0.2.2:3000",
  ios: "http://localhost:3000",
  web: "http://localhost:3000",
});

export const API_URL =
  process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_URL || "";

export const API_BASE_URL = `${API_URL}/api`;