import React, { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  View,
  FlatList,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from "react-native";
import { io } from "socket.io-client";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

// 1. Définition de la liste des routes et leurs paramètres
export type RootStackParamList = {
  Home: undefined;
  Playlist: { playlistId: string };
};

// 2. Typage automatique des props pour l'écran "Playlist"
type Props = NativeStackScreenProps<RootStackParamList, "Playlist">;

export interface MusicTrack {
  id: string;
  deezerId: string;
  title: string;
  artist: string;
  album?: string;
  coverUrl?: string;
}

export interface PlaylistItem {
  id: string;
  playlistId: string;
  trackId: string;
  track: MusicTrack;
  position: number;
  votes: Array<{ id: string; userId: string }>;
}

const SOCKET_URL =
  Platform.OS === "android" ? "http://10.0.2.2:3000" : "http://localhost:3000";
const socket = io(SOCKET_URL);

// 3. Utilisation du type 'Props' généré par React Navigation
export const PlaylistScreen: React.FC<Props> = ({ route }) => {
  const { playlistId } = route.params;
  const [items, setItems] = useState<PlaylistItem[]>([]);

  useEffect(() => {
    socket.emit("join_playlist", playlistId);

    const fetchPlaylistDetails = async () => {
      try {
        let token = await AsyncStorage.getItem("authToken");

        if (!token) {
          token =
            "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiIyYTE5YzUzYy04YTJiLTQzZmMtOGY5YS01OGE3ZmUzOTg1MWMiLCJpYXQiOjE3ODgzNzIyMjYsImV4cCI6MTc4ODM3NTgyNn0.wbVSOQQlm35n3pUPRtaygYyzKEF1jyLG0z0LUOFdUpU";
        }

        const response = await fetch(
          `${SOCKET_URL}/api/playlists/${playlistId}`,
          {
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          },
        );
        if (response.ok) {
          const data = await response.json();
          // Si ton backend renvoie la playlist avec ses items :
          setItems(data.items || []);
        } else {
          console.error(
            "Erreur lors de la récupération de la playlist:",
            response.status,
          );
        }
      } catch (error) {
        console.error(
          "Erreur réseau lors de la récupération de la playlist:",
          error,
        );
      }
    };

    fetchPlaylistDetails();

    socket.on(
      "track_reordered",
      ({ items: newItems }: { items: PlaylistItem[] }) => {
        setItems(newItems);
      },
    );

    socket.on("track_added", (newItem: PlaylistItem) => {
      setItems((prevItems) => [...prevItems, newItem]);
    });

    return () => {
      socket.emit("leave_playlist", playlistId);
      socket.off("track_reordered");
      socket.off("track_added");
    };
  }, [playlistId]);

  const handleVote = async (itemId: string) => {
    try {
      await fetch(
        `${SOCKET_URL}/api/playlists/${playlistId}/items/${itemId}/vote`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
        },
      );
    } catch (error) {
      console.error("Erreur lors du vote:", error);
    }
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <View style={styles.itemRow}>
            <Text style={styles.itemText}>
              {index + 1}. {item.track.title} - {item.track.artist}
            </Text>
            <TouchableOpacity onPress={() => handleVote(item.id)}>
              <Text style={styles.voteButton}>{item.votes?.length || 0}</Text>
            </TouchableOpacity>
          </View>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#ccc",
  },
  itemText: { fontSize: 16, flex: 1 },
  voteButton: { fontSize: 16, paddingLeft: 10 },
});
