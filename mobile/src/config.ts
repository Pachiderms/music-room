import { Platform } from "react-native";

export const DEV_IP = "192.168.56.1";

export const API_URL = __DEV__
  ? Platform.select({
      ios: `http://${DEV_IP}:3000`,
      android: `http://10.0.2.2:3000`,
      default: `http://10.0.2.2:3000`,
      web: `http://localhost:3000`,
    })
  : "https://music-room-backend.onrender.com";

export const API_BASE_URL = `${API_URL}/api`;
