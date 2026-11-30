import React, { useEffect, useState } from "react";
import {
  View,
  Modal,
  Text,
  FlatList,
  StyleSheet,
  Button,
  TextInput,
  TouchableOpacity,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { io } from "socket.io-client";
import { API_URL, API_BASE_URL } from "../config";
import { apiFetch, getClientInfo } from "../api";
import { RootStackParamList } from "../../App";

type Props = NativeStackScreenProps<RootStackParamList, "Playlist">;

export interface PlaylistItem {
  id: string;
  position: number;
  track: {
    id: string;
    title: string;
    artist: string;
    url?: string;
  };
  votes?: any[];
}

type PlaylistRole =
  | "OWNER"
  | "COLLABORATOR"
  | "VOTER"
  | null;

interface PlaylistMember {
  id: string;
  role: "COLLABORATOR" | "VOTER";
  user: {
    id: string;
    name: string;
    email: string;
  };
}

interface PlaylistMembersResponse {
  owner: {
    id: string;
    name: string;
    email: string;
  };
  members: PlaylistMember[];
}

const socket = io(API_URL, {
  autoConnect: false,
});

export function PlaylistScreen({ route }: Props) {
  const { playlistId } = route.params;
  const [items, setItems] = useState<PlaylistItem[]>([]);
  const [role, setRole] = useState<PlaylistRole>(null);
  const [isPublic, setIsPublic] = useState(false);

  // États pour le formulaire d'ajout
  const [trackTitle, setTrackTitle] = useState("");
  const [trackArtist, setTrackArtist] = useState("");

  const [members, setMembers] =
    useState<PlaylistMembersResponse | null>(null);

  const [isMembersModalVisible, setIsMembersModalVisible] =
    useState(false);

    const [memberEmail, setMemberEmail] = useState("");
    const [newMemberRole, setNewMemberRole] =
      useState<"VOTER" | "COLLABORATOR">("VOTER");

  useEffect(() => {
    const connectSocket = async () => {
    const token = await AsyncStorage.getItem("authToken");

    if (!token) {
      console.error("Token manquant pour Socket.IO");
      return;
    }

    socket.auth = {
      token,
      // Identification du client pour le journal serveur.
      client: getClientInfo(),
    };

    socket.connect();

    socket.emit("join_playlist", playlistId);
  };

  connectSocket();

    // Charger les pistes de la playlist
    const fetchPlaylistDetails = async () => {
      try {
        const token = await AsyncStorage.getItem("authToken");
        const response = await apiFetch(
          `${API_BASE_URL}/playlists/${playlistId}`,
          {
            headers: {
              "Content-Type": "application/json",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
          },
        );

        if (response.ok) {
          const data = await response.json();

          setItems(data.items || []);
          setRole(data.role || null);
          setIsPublic(data.isPublic);
        }
      } catch (error) {
        console.error("Erreur chargement playlist:", error);
      }
    };

    fetchPlaylistDetails();

    // Écoute des événements en temps réel via WebSockets
    // 1. Ajout d'un morceau
    socket.on(
      "track_added",
      (data: { playlistId: string; track: PlaylistItem }) => {
        if (data.playlistId === playlistId) {
          setItems((prevItems) => [...prevItems, data.track]);
        }
      },
    );

    // 2. Ajout d'un vote (mise à jour locale ciblée)
    socket.on(
      "add_vote_to_track",
      (data: { playlistId: string; itemId: string; userId: string }) => {
        if (data.playlistId === playlistId) {
          setItems((prevItems) =>
            prevItems.map((item) => {
              if (item.id === data.itemId) {
                const votes = item.votes || [];
                return {
                  ...item,
                  votes: [...votes, { userId: data.userId }],
                };
              }
              return item;
            }),
          );
        }
      },
    );

    // 3. Retrait d'un vote (mise à jour locale ciblée)
    socket.on(
      "remove_vote_from_track",
      (data: { playlistId: string; itemId: string; userId: string }) => {
        if (data.playlistId === playlistId) {
          setItems((prevItems) =>
            prevItems.map((item) => {
              if (item.id === data.itemId) {
                return {
                  ...item,
                  votes: (item.votes || []).filter(
                    (v) => v.userId !== data.userId,
                  ),
                };
              }
              return item;
            }),
          );
        }
      },
    );

    // 4. Suppression d'un morceau
    socket.on(
      "track_removed",
      (data: { playlistId: string; trackId: string }) => {
        if (data.playlistId === playlistId) {
          setItems((prevItems) =>
            prevItems.filter((item) => item.track.id !== data.trackId),
          );
        }
      },
    );

    // 5. Réordonnancement complet (déclenché par le backend si les positions changent)
    socket.on(
      "track_reordered",
      (data: { playlistId: string; items: PlaylistItem[] }) => {
        if (data.playlistId === playlistId) {
          setItems(data.items);
        }
      },
    );

    socket.on("connect_error", (error) => {
      console.error(
        "Erreur connexion Socket.IO:",
        error.message,
      );
    });

    socket.on(
      "playlist_error",
      (data: { error: string }) => {
        console.error(
          "Erreur playlist Socket.IO:",
          data.error,
        );
      },
    );

    return () => {
      socket.emit("leave_playlist", playlistId);

      socket.off("track_added");
      socket.off("track_reordered");
      socket.off("add_vote_to_track");
      socket.off("remove_vote_from_track");
      socket.off("track_removed");
      socket.off("connect_error");
      socket.off("playlist_error");

      socket.disconnect();
    };
  }, [playlistId]);

  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isModalVisible, setIsModalVisible] = useState(false);

  const handleSearchTracks = async () => {
    if (!trackTitle && !trackArtist) return;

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
        return;
      }

      const results = await searchResponse.json();

      // On met à jour les résultats et on affiche la modale
      setSearchResults(results);
      setIsModalVisible(true);
    } catch (error) {
      console.error("Erreur lors de la recherche du morceau:", error);
    }
  };

  const selectAndAddTrack = async (selectedTrack: any) => {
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
            url: selectedTrack.trackUrl || selectedTrack.url,
            provider: selectedTrack.provider || "deezer",
            providerId: selectedTrack.providerId || selectedTrack.id,
            duration: selectedTrack.duration || 0,
          }),
        },
      );

      if (response.ok) {
        setTrackTitle("");
        setTrackArtist("");
        setSearchResults([]);
        setIsModalVisible(false); // Ferme la modale
      } else {
        const errData = await response.json();
        console.error("Erreur serveur lors de l'ajout:", errData);
      }
    } catch (error) {
      console.error("Erreur lors de l'ajout du morceau:", error);
    }
  };

  // Action pour voter
  const handleVote = async (itemId: string) => {
    try {
      const token = await AsyncStorage.getItem("authToken");
      await apiFetch(
        `${API_BASE_URL}/playlists/${playlistId}/items/${itemId}/vote`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        },
      );
    } catch (error) {
      console.error("Erreur lors du vote:", error);
    }
  };

  const canEdit =
    role === "OWNER" ||
    role === "COLLABORATOR" ||
    (isPublic && role === null);

    const handleOpenMembers = async () => {
      try {
        const token = await AsyncStorage.getItem("authToken");

        const response = await apiFetch(
          `${API_BASE_URL}/playlists/${playlistId}/members`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );

        const data = await response.json();

        if (!response.ok) {
          console.error("Erreur membres:", data);
          return;
        }

        setMembers(data);
        setIsMembersModalVisible(true);
      } catch (error) {
        console.error(
          "Erreur lors du chargement des membres:",
          error,
        );
      }
    };

    const handleAddMember = async () => {
      if (!memberEmail.trim()) {
        return;
      }

      try {
        const token = await AsyncStorage.getItem("authToken");

        const response = await apiFetch(
          `${API_BASE_URL}/playlists/${playlistId}/members`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              email: memberEmail.trim(),
              role: newMemberRole,
            }),
          },
        );

        const data = await response.json();

        if (!response.ok) {
          console.error("Erreur ajout membre:", data);
          return;
        }

        setMemberEmail("");

        await handleOpenMembers();
      } catch (error) {
        console.error(
          "Erreur lors de l'ajout du membre:",
          error,
        );
      }
    };

    const handleRemoveMember = async (memberUserId: string) => {
      try {
        const token = await AsyncStorage.getItem("authToken");

        const response = await apiFetch(
          `${API_BASE_URL}/playlists/${playlistId}/members/${memberUserId}`,
          {
            method: "DELETE",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );

        const data = await response.json();

        if (!response.ok) {
          console.error("Erreur suppression membre:", data);
          return;
        }

        await handleOpenMembers();
      } catch (error) {
        console.error(
          "Erreur lors de la suppression du membre:",
          error,
        );
      }
    };

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Playlist collaborative</Text>
      {role === "OWNER" && (
        <Button
          title="Gérer les membres"
          onPress={handleOpenMembers}
        />
      )}

      {/* Formulaire d'ajout de morceau */}
      {canEdit && (
        <View style={styles.addForm}>
          <Text style={styles.subHeader}>
            Ajouter un morceau
          </Text>

          <TextInput
            style={styles.input}
            placeholder="Titre du morceau"
            value={trackTitle}
            onChangeText={setTrackTitle}
          />

          <TextInput
            style={styles.input}
            placeholder="Artiste"
            value={trackArtist}
            onChangeText={setTrackArtist}
          />

          <Button
            title="Rechercher sur Deezer"
            onPress={handleSearchTracks}
          />
        </View>
      )}

      {/* Liste des morceaux */}
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.trackCard}>
            <View style={styles.trackInfo}>
              <Text style={styles.title}>{item.track.title}</Text>
              <Text style={styles.artist}>{item.track.artist}</Text>
            </View>
            <TouchableOpacity
              style={styles.voteButton}
              onPress={() => handleVote(item.id)}
            >
              <Text style={styles.voteText}>
                {item.votes ? item.votes.length : 0}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      />

      {/* LA MODALE S'AJOUTE ICI, JUSTE AVANT LA FERMETURE DU CONTENEUR */}
      <Modal
        visible={isModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Résultats de la recherche</Text>

            <FlatList
              data={searchResults}
              keyExtractor={(item, index) =>
                item.providerId?.toString() || index.toString()
              }
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.resultCard}
                  onPress={() => selectAndAddTrack(item)}
                >
                  <View style={styles.resultInfo}>
                    <Text style={styles.resultTitle}>{item.title}</Text>
                    <Text style={styles.resultArtist}>{item.artist}</Text>
                  </View>
                </TouchableOpacity>
              )}
            />

            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setIsModalVisible(false)}
            >
              <Text style={styles.closeButtonText}>Annuler</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      <Modal
        visible={isMembersModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() =>
          setIsMembersModalVisible(false)
        }
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              Membres de la playlist
            </Text>
            <View style={styles.memberForm}>
              <TextInput
                style={styles.input}
                placeholder="Email du membre"
                value={memberEmail}
                onChangeText={setMemberEmail}
                autoCapitalize="none"
              />

              <View style={styles.roleRow}>
                <TouchableOpacity
                  style={[
                    styles.roleButton,
                    newMemberRole === "VOTER" &&
                      styles.roleButtonSelected,
                  ]}
                  onPress={() => setNewMemberRole("VOTER")}
                >
                  <Text>VOTER</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.roleButton,
                    newMemberRole === "COLLABORATOR" &&
                      styles.roleButtonSelected,
                  ]}
                  onPress={() =>
                    setNewMemberRole("COLLABORATOR")
                  }
                >
                  <Text>COLLABORATOR</Text>
                </TouchableOpacity>
              </View>

              <Button
                title="Ajouter / modifier"
                onPress={handleAddMember}
              />
            </View>

            {members && (
              <>
                <View style={styles.memberCard}>
                  <Text style={styles.memberName}>
                    {members.owner.name}
                  </Text>

                  <Text style={styles.memberEmail}>
                    {members.owner.email}
                  </Text>

                  <Text style={styles.memberRole}>
                    OWNER
                  </Text>
                </View>

                {members.members.map((member) => (
                  <View
                    key={member.id}
                    style={styles.memberCard}
                  >
                    <View style={styles.memberInfo}>
                      <Text style={styles.memberName}>
                        {member.user.name}
                      </Text>

                      <Text style={styles.memberEmail}>
                        {member.user.email}
                      </Text>

                      <Text style={styles.memberRole}>
                        {member.role}
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={styles.removeMemberButton}
                      onPress={() =>
                        handleRemoveMember(member.user.id)
                      }
                    >
                      <Text style={styles.removeMemberText}>
                        Supprimer
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </>
            )}

            <TouchableOpacity
              style={styles.closeButton}
              onPress={() =>
                setIsMembersModalVisible(false)
              }
            >
              <Text style={styles.closeButtonText}>
                Fermer
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: "#fff",
  },
  header: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 16,
  },
  subHeader: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 8,
  },
  addForm: {
    marginBottom: 20,
    padding: 12,
    backgroundColor: "#f5f5f5",
    borderRadius: 8,
    gap: 8,
  },
  input: {
    backgroundColor: "#fff",
    padding: 8,
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 4,
  },
  trackCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  trackInfo: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: "600",
  },
  artist: {
    fontSize: 14,
    color: "#666",
  },
  voteButton: {
    backgroundColor: "#e3f2fd",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  voteText: {
    color: "#1976d2",
    fontWeight: "bold",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    padding: 20,
  },
  modalContent: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    maxHeight: "80%",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 12,
    textAlign: "center",
  },
  resultCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  coverImage: {
    width: 48,
    height: 48,
    borderRadius: 4,
    marginRight: 12,
  },
  resultInfo: {
    flex: 1,
  },
  resultTitle: {
    fontSize: 16,
    fontWeight: "600",
  },
  resultArtist: {
    fontSize: 14,
    color: "#666",
  },
  closeButton: {
    marginTop: 12,
    padding: 12,
    backgroundColor: "#eee",
    borderRadius: 8,
    alignItems: "center",
  },
  closeButtonText: {
    fontWeight: "bold",
    color: "#333",
  },
  memberCard: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  memberName: {
    fontSize: 16,
    fontWeight: "600",
  },

  memberEmail: {
    fontSize: 13,
    color: "#666",
  },

  memberRole: {
    fontSize: 12,
    fontWeight: "bold",
    marginTop: 4,
  },

  memberForm: {
    gap: 10,
    marginBottom: 15,
  },

  roleRow: {
    flexDirection: "row",
    gap: 10,
  },

  roleButton: {
    flex: 1,
    padding: 10,
    alignItems: "center",
    backgroundColor: "#eee",
    borderRadius: 6,
  },

  roleButtonSelected: {
    borderWidth: 2,
    borderColor: "#1976d2",
  },

  memberInfo: {
    flex: 1,
  },

  removeMemberButton: {
    padding: 8,
  },

  removeMemberText: {
    color: "red",
    fontWeight: "bold",
  },
});
