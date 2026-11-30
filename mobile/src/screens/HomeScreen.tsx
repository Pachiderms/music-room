import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Modal,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { RootStackParamList } from "../../App";
import { API_BASE_URL } from "../config";
import { apiFetch } from "../api";

type HomeScreenProps = NativeStackScreenProps<RootStackParamList, "Home">;

interface TrackResult {
  id?: string | number;
  providerId?: string | number;
  title: string;
  artist: string;
  url?: string;
  trackUrl?: string;
  provider?: string;
  duration?: number;
}

interface Playlist {
  id: string;
  title: string;
}

export function HomeScreen({ navigation }: HomeScreenProps) {
  const [targetPlaylistId, setTargetPlaylistId] = useState("");

  // Champs de recherche
  const [trackTitle, setTrackTitle] = useState("");
  const [trackArtist, setTrackArtist] = useState("");
  const [searchResults, setSearchResults] = useState<TrackResult[]>([]);
  const [searching, setSearching] = useState(false);

  // Modale de sélection de playlist
  const [userPlaylists, setUserPlaylists] = useState<Playlist[]>([]);
  const [selectedTrack, setSelectedTrack] = useState<TrackResult | null>(null);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [adding, setAdding] = useState(false);

  // Rejoindre directement une playlist
  const handleJoinPlaylist = () => {
    if (!targetPlaylistId.trim()) {
      return Alert.alert(
        "Attention",
        "Veuillez entrer un ID de playlist valide.",
      );
    }
    navigation.navigate("Playlist", { playlistId: targetPlaylistId.trim() });
  };

  // Recherche via le backend (/tracks/search)
  const handleSearchTracks = async () => {
    if (!trackTitle.trim() && !trackArtist.trim()) return;

    setSearching(true);
    try {
      const token = await AsyncStorage.getItem("authToken");
      const trackInfo = `${encodeURIComponent(trackTitle)}+${encodeURIComponent(trackArtist)}`;

      const searchResponse = await apiFetch(
        `${API_BASE_URL}/tracks/search?q=${trackInfo}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        },
      );

      if (!searchResponse.ok) {
        const errData = await searchResponse.json();
        console.error("Erreur serveur lors de la recherche:", errData);
        Alert.alert("Erreur", errData.error || "Échec de la recherche.");
        return;
      }

      const results = await searchResponse.json();
      setSearchResults(results);
    } catch (error) {
      console.error("Erreur lors de la recherche du morceau:", error);
      Alert.alert("Erreur", "Impossible de joindre le serveur de recherche.");
    } finally {
      setSearching(false);
    }
  };

  // Charger les playlists de l'utilisateur et ouvrir la modale
  const openAddModal = async (track: TrackResult) => {
    setSelectedTrack(track);
    try {
      const token = await AsyncStorage.getItem("authToken");
      const response = await apiFetch(`${API_BASE_URL}/users/playlists`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json();

      if (response.ok) {
        setUserPlaylists(data);
        setIsModalVisible(true);
      } else {
        Alert.alert(
          "Erreur",
          data.error || "Impossible de charger vos playlists.",
        );
      }
    } catch (err) {
      Alert.alert(
        "Erreur",
        "Erreur réseau lors de la récupération des playlists.",
      );
    }
  };

  // Ajouter le morceau à la playlist sélectionnée (/playlists/:id/items)
  const selectAndAddTrack = async (playlistId: string) => {
    if (!selectedTrack) return;

    setAdding(true);
    try {
      const token = await AsyncStorage.getItem("authToken");

      const response = await apiFetch(
        `${API_BASE_URL}/playlists/${playlistId}/items`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            title: selectedTrack.title || trackTitle,
            artist: selectedTrack.artist || trackArtist,
            url: selectedTrack.trackUrl || selectedTrack.url || "",
            provider: selectedTrack.provider || "deezer",
            providerId: (
              selectedTrack.providerId ||
              selectedTrack.id ||
              ""
            ).toString(),
            duration: selectedTrack.duration || 0,
          }),
        },
      );

      if (response.ok) {
        Alert.alert("Succès", `Morceau ajouté à la playlist !`);
        setIsModalVisible(false);
        setSelectedTrack(null);
      } else {
        const errData = await response.json();
        console.error("Erreur serveur lors de l'ajout:", errData);
        Alert.alert(
          "Erreur",
          errData.error || "Impossible d'ajouter le morceau.",
        );
      }
    } catch (error) {
      console.error("Erreur lors de l'ajout du morceau:", error);
      Alert.alert("Erreur", "Erreur lors de l'ajout du morceau.");
    } finally {
      setAdding(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Bouton vers la page Utilisateur */}
      <TouchableOpacity
        style={styles.userButton}
        onPress={() => navigation.navigate("User")}
      >
        <Text style={styles.userButtonText}>👤 Mon Profil & Playlists</Text>
      </TouchableOpacity>

      {/* Rejoindre par ID */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Rejoindre une playlist par ID</Text>
        <View style={styles.row}>
          <TextInput
            style={styles.input}
            placeholder="ID de la playlist"
            placeholderTextColor="#888"
            value={targetPlaylistId}
            onChangeText={setTargetPlaylistId}
            autoCapitalize="none"
          />
          <TouchableOpacity
            style={styles.actionButton}
            onPress={handleJoinPlaylist}
          >
            <Text style={styles.buttonText}>Rejoindre</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Formulaire de Recherche (Titre + Artiste) */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Rechercher une musique</Text>
        <TextInput
          style={[styles.input, styles.mb10]}
          placeholder="Titre du morceau"
          placeholderTextColor="#888"
          value={trackTitle}
          onChangeText={setTrackTitle}
        />
        <View style={styles.row}>
          <TextInput
            style={styles.input}
            placeholder="Artiste (Optionnel)"
            placeholderTextColor="#888"
            value={trackArtist}
            onChangeText={setTrackArtist}
            onSubmitEditing={handleSearchTracks}
          />
          <TouchableOpacity
            style={styles.actionButton}
            onPress={handleSearchTracks}
          >
            <Text style={styles.buttonText}>Chercher</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Résultats de recherche */}
      {searching ? (
        <ActivityIndicator
          size="large"
          color="#1db954"
          style={{ marginTop: 20 }}
        />
      ) : (
        <FlatList
          data={searchResults}
          keyExtractor={(item, index) =>
            (item.providerId || item.id || index).toString()
          }
          renderItem={({ item }) => (
            <View style={styles.trackCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.trackTitle}>{item.title}</Text>
                <Text style={styles.trackArtist}>{item.artist}</Text>
              </View>
              <TouchableOpacity
                style={styles.addButton}
                onPress={() => openAddModal(item)}
              >
                <Text style={styles.addButtonText}>+ Ajouter</Text>
              </TouchableOpacity>
            </View>
          )}
          ListEmptyComponent={
            trackTitle || trackArtist ? (
              <Text style={styles.emptyText}>Aucun morceau trouvé.</Text>
            ) : null
          }
        />
      )}

      {/* Modale de sélection de la playlist cible */}
      <Modal visible={isModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Ajouter à quelle playlist ?</Text>
            <Text style={styles.modalSubTitle}>{selectedTrack?.title}</Text>

            {adding ? (
              <ActivityIndicator
                size="large"
                color="#1db954"
                style={{ marginVertical: 20 }}
              />
            ) : (
              <FlatList
                data={userPlaylists}
                keyExtractor={(p) => p.id}
                style={{ maxHeight: 250 }}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.playlistOption}
                    onPress={() => selectAndAddTrack(item.id)}
                  >
                    <Text style={styles.playlistOptionText}>{item.title}</Text>
                  </TouchableOpacity>
                )}
                ListEmptyComponent={
                  <Text style={styles.emptyText}>
                    Aucune playlist disponible.
                  </Text>
                }
              />
            )}

            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setIsModalVisible(false)}
            >
              <Text style={styles.closeButtonText}>Annuler</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 15, backgroundColor: "#121212" },
  userButton: {
    backgroundColor: "#2a2a2a",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    marginBottom: 15,
    borderWidth: 1,
    borderColor: "#3e3e3e",
  },
  userButtonText: { color: "#fff", fontWeight: "bold", fontSize: 16 },
  card: {
    backgroundColor: "#1e1e1e",
    padding: 15,
    borderRadius: 8,
    marginBottom: 15,
  },
  sectionTitle: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 10,
  },
  row: { flexDirection: "row", gap: 10 },
  mb10: { marginBottom: 10 },
  input: {
    flex: 1,
    backgroundColor: "#2a2a2a",
    color: "#fff",
    paddingHorizontal: 12,
    borderRadius: 6,
    height: 42,
  },
  actionButton: {
    backgroundColor: "#1db954",
    paddingHorizontal: 15,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 6,
  },
  buttonText: { color: "#fff", fontWeight: "bold" },
  trackCard: {
    backgroundColor: "#1e1e1e",
    padding: 12,
    borderRadius: 6,
    marginBottom: 8,
    flexDirection: "row",
    alignItems: "center",
  },
  trackTitle: { color: "#fff", fontWeight: "bold", fontSize: 14 },
  trackArtist: { color: "#aaa", fontSize: 12, marginTop: 2 },
  addButton: {
    backgroundColor: "#2a2a2a",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "#1db954",
  },
  addButtonText: { color: "#1db954", fontWeight: "bold", fontSize: 12 },
  emptyText: { color: "#888", textAlign: "center", marginTop: 20 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContainer: {
    backgroundColor: "#1e1e1e",
    borderRadius: 10,
    padding: 20,
    width: "100%",
  },
  modalTitle: { color: "#fff", fontSize: 18, fontWeight: "bold" },
  modalSubTitle: { color: "#1db954", fontSize: 14, marginBottom: 15 },
  playlistOption: {
    padding: 12,
    backgroundColor: "#2a2a2a",
    borderRadius: 6,
    marginBottom: 8,
  },
  playlistOptionText: { color: "#fff", fontWeight: "600" },
  closeButton: {
    marginTop: 10,
    alignItems: "center",
    padding: 10,
  },
  closeButtonText: { color: "#888", fontWeight: "bold" },
});
