import { useCallback, useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";

import { getClientInfo } from "../api";
import { getApiUrl } from "../config";
import { useAuth } from "../context/AuthContext";
import {
  applyReordered,
  applyTrackAdded,
  applyTrackRemoved,
  applyVoteAdded,
  applyVoteRemoved,
} from "../lib/roomState";
import { features } from "../features";
import { api } from "../services/api";
import { getPosition } from "../services/location";
import { ApiError } from "../services/http";
import { PlaylistDetail, PlaylistItem, TrackSearchResult } from "../types";

// Une Room = une playlist chargée par REST, puis tenue à jour par Socket.IO.
// Le back-end reste la référence : chaque action passe par l'API, jamais seulement en local.
export function useRoom(playlistId: string | null) {
  const { token, userId } = useAuth();
  const [room, setRoom] = useState<PlaylistDetail | null>(null);
  const [items, setItems] = useState<PlaylistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  const load = useCallback(async () => {
    if (!playlistId) return;
    try {
      const data = await api.playlists.get(playlistId);
      setRoom(data);
      setItems(data.items);
      setError("");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Erreur de chargement.");
    } finally {
      setLoading(false);
    }
  }, [playlistId]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  // Temps réel : on rejoint la room Socket.IO à chaque (re)connexion, et on recharge pour
  // rattraper les événements manqués pendant une coupure.
  useEffect(() => {
    if (!playlistId || !token) return;

    const socket = io(getApiUrl(), { auth: { token, client: getClientInfo() } });
    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      socket.emit("join_playlist", playlistId);
      load();
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on("connect_error", () => setConnected(false));

    const mine = (d: { playlistId: string }) => d.playlistId === playlistId;
    socket.on("track_added", (d: { playlistId: string; track: PlaylistItem }) =>
      mine(d) && setItems((prev) => applyTrackAdded(prev, d.track)),
    );
    socket.on("track_removed", (d: { playlistId: string; trackId: string }) =>
      mine(d) && setItems((prev) => applyTrackRemoved(prev, d.trackId)),
    );
    socket.on("add_vote_to_track", (d: { playlistId: string; itemId: string; userId: string }) =>
      mine(d) && setItems((prev) => applyVoteAdded(prev, d.itemId, d.userId)),
    );
    socket.on("remove_vote_from_track", (d: { playlistId: string; itemId: string; userId: string }) =>
      mine(d) && setItems((prev) => applyVoteRemoved(prev, d.itemId, d.userId)),
    );
    socket.on("track_reordered", (d: { playlistId: string; items: PlaylistItem[] }) =>
      mine(d) && setItems(applyReordered(d.items)),
    );

    return () => {
      socket.emit("leave_playlist", playlistId);
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [playlistId, token, load]);

  // ---- Actions (le message d'erreur du back-end est renvoyé tel quel) ----

  async function vote(itemId: string) {
    if (!playlistId) return;
    // Événement à restriction géographique : le back-end juge, le téléphone fournit sa position.
    let where;
    if (features.events && room?.license === "GEO_TIME") {
      const position = await getPosition();
      if (!position.ok) throw new Error(position.reason);
      where = { latitude: position.latitude, longitude: position.longitude };
    }
    const result = await api.playlists.vote(playlistId, itemId, where);
    setItems(applyReordered(result.items));
  }

  async function addTrack(track: TrackSearchResult) {
    if (!playlistId) return;
    const item = await api.playlists.addTrack(playlistId, track);
    setItems((prev) => applyTrackAdded(prev, item));
  }

  async function removeTrack(trackId: string) {
    if (!playlistId) return;
    await api.playlists.removeTrack(playlistId, trackId);
    setItems((prev) => applyTrackRemoved(prev, trackId));
  }

  // Déplacement manuel : n'existe pas encore côté back-end (drapeau « reorder »). La liste
  // renvoyée par le serveur fait foi, comme pour le vote.
  async function moveItem(itemId: string, position: number) {
    if (!playlistId) return;
    const result = await api.playlists.moveItem(playlistId, itemId, position);
    setItems(applyReordered(result.items));
  }

  return { room, items, loading, error, connected, userId, reload: load, vote, addTrack, removeTrack, moveItem };
}
