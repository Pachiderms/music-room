import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Switch,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Clipboard from "expo-clipboard";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { RootStackParamList } from "../../App";
import { API_BASE_URL } from "../config";
import { apiFetch } from "../api";
import { logout } from "../session";

interface Playlist {
  id: string;
  title: string;
  isPublic: boolean;
}

type UserScreenProps = NativeStackScreenProps<RootStackParamList, "User">;

export const UserScreen = ({ navigation }: UserScreenProps) => {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const fetchPlaylists = async () => {
    try {
      const token = (await AsyncStorage.getItem("authToken"));
      const response = await apiFetch(`${API_BASE_URL}/users/playlists`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();

      if (response.ok) {
        setPlaylists(data);
      } else {
        Alert.alert(
          "Erreur",
          data.error || "Impossible de charger les playlists.",
        );
      }
    } catch (err) {
      Alert.alert("Erreur", "Impossible de charger les playlists.");
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePlaylist = async () => {
    if (!newPlaylistName.trim()) {
      return Alert.alert("Attention", "Saisis un nom de playlist.");
    }

    setCreating(true);
    try {
      const token = (await AsyncStorage.getItem("authToken"));
      const response = await apiFetch(`${API_BASE_URL}/users/playlists`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: newPlaylistName,
          isPublic: isPublic,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setNewPlaylistName("");
        setIsPublic(true);
        fetchPlaylists();
      } else {
        Alert.alert("Erreur", data.error);
      }
    } catch (err) {
      Alert.alert("Erreur", "Impossible de créer la playlist.");
    } finally {
      setCreating(false);
    }
  };

  const handleJoinPlaylist = (playlistId: string) => {
    navigation.navigate("Playlist", { playlistId });
  };

  const handleCopyId = async (id: string) => {
    await Clipboard.setStringAsync(id);
    Alert.alert(
      "Copié !",
      "L'ID de la playlist a été copié dans le presse-papier.",
    );
  };

  useEffect(() => {
    fetchPlaylists();
  }, []);

  const handleLogout = async () => {
    // Révoque la session côté serveur puis efface le jeton local.
    await logout({
      storage: AsyncStorage,
      fetchFn: apiFetch,
      apiBaseUrl: API_BASE_URL,
    });

    navigation.reset({
      index: 0,
      routes: [{ name: "Login" }],
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Mes Playlists</Text>

      {/* Formulaire de création */}
      <View style={styles.createBox}>
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            placeholder="Nom de la nouvelle playlist"
            placeholderTextColor="#888"
            value={newPlaylistName}
            onChangeText={setNewPlaylistName}
          />
          <TouchableOpacity
            style={styles.createButton}
            onPress={handleCreatePlaylist}
            disabled={creating}
          >
            {creating ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.buttonText}>Créer</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>
            Visibilité : {isPublic ? "Publique 🌐" : "Privée 🔒"}
          </Text>
          <Switch
            value={isPublic}
            onValueChange={setIsPublic}
            trackColor={{ false: "#3e3e3e", true: "#1db954" }}
            thumbColor={isPublic ? "#ffffff" : "#f4f3f4"}
          />
        </View>
      </View>

      {/* Liste des playlists avec affichage de l'ID */}
      {loading ? (
        <ActivityIndicator size="large" color="#1db954" />
      ) : (
        <FlatList
          data={playlists}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <View style={styles.playlistCard}>
              <View style={styles.infoContainer}>
                <Text style={styles.playlistName}>{item.title}</Text>

                {/* Affichage de l'ID et bouton de copie */}
                <TouchableOpacity
                  style={styles.idContainer}
                  onPress={() => handleCopyId(item.id)}
                >
                  <Text style={styles.playlistIdText} numberOfLines={1}>
                    ID: {item.id}
                  </Text>
                  <Text style={styles.copyBadge}>📋 Copier</Text>
                </TouchableOpacity>

                {item.isPublic !== undefined && (
                  <Text style={styles.playlistBadge}>
                    {item.isPublic ? "Publique" : "Privée"}
                  </Text>
                )}
              </View>

              <TouchableOpacity
                style={styles.joinButton}
                onPress={() => handleJoinPlaylist(item.id)}
              >
                <Text style={styles.joinText}>Rejoindre</Text>
              </TouchableOpacity>
            </View>
          )}
          ListEmptyComponent={
            <Text style={styles.emptyText}>Aucune playlist trouvée.</Text>
          }
        />
      )}
      <TouchableOpacity onPress={handleLogout}>
        <Text style={{ color: "red" }}>Déconnexion</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: "#121212" },
  title: { fontSize: 24, fontWeight: "bold", color: "#fff", marginBottom: 20 },
  createBox: {
    backgroundColor: "#1e1e1e",
    padding: 15,
    borderRadius: 8,
    marginBottom: 20,
    gap: 12,
  },
  inputRow: { flexDirection: "row" },
  input: {
    flex: 1,
    backgroundColor: "#2a2a2a",
    color: "#fff",
    paddingHorizontal: 15,
    borderRadius: 8,
    marginRight: 10,
    height: 45,
  },
  createButton: {
    backgroundColor: "#1db954",
    paddingHorizontal: 20,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8,
    height: 45,
  },
  buttonText: { color: "#fff", fontWeight: "bold" },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 5,
  },
  toggleLabel: { color: "#ccc", fontSize: 14 },
  playlistCard: {
    backgroundColor: "#1e1e1e",
    padding: 16,
    borderRadius: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  infoContainer: { flex: 1, marginRight: 10 },
  playlistName: { color: "#fff", fontSize: 16, fontWeight: "600" },
  idContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
    gap: 6,
  },
  playlistIdText: {
    color: "#888",
    fontSize: 12,
    fontFamily: "monospace",
    flexShrink: 1,
  },
  copyBadge: {
    color: "#1db954",
    fontSize: 11,
    fontWeight: "bold",
  },
  playlistBadge: { color: "#666", fontSize: 11, marginTop: 2 },
  joinButton: {
    backgroundColor: "#2a2a2a",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#1db954",
  },
  joinText: { color: "#1db954", fontWeight: "bold", fontSize: 13 },
  emptyText: { color: "#888", textAlign: "center", marginTop: 30 },
});
