import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { MINI_HEIGHT } from "../components/MiniPlayer";
import { Screen, EDGE } from "../components/Screen";
import { TopBar } from "../components/TopBar";
import { Hair, Key, Notice, SectionLabel, Txt, Unavailable } from "../components/ui";
import { usePlayer } from "../context/PlayerContext";
import { features } from "../features";
import { catalogCode, formatDate } from "../lib/format";
import { RootStackParamList } from "../navigation/types";
import { api } from "../services/api";
import { ApiError } from "../services/http";
import { PlaylistSummary } from "../types";

type Props = NativeStackScreenProps<RootStackParamList, "Discover">;

// Playlists et événements publics, pages de 20 par curseur (route proposée : « discovery »).
export function DiscoverScreen({ navigation }: Props) {
  const { current } = usePlayer();
  const [items, setItems] = useState<PlaylistSummary[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(features.discovery);
  const [error, setError] = useState("");

  const load = useCallback(async (from: string | null) => {
    setLoading(true);
    try {
      const page = await api.playlists.discover(from);
      setItems((prev) => (from ? [...prev, ...page.items] : page.items));
      setCursor(page.nextCursor);
      setError("");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Chargement impossible.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (features.discovery) load(null);
  }, [load]);

  return (
    <Screen scroll bottomInset={current ? MINI_HEIGHT : 0}>
      <TopBar onBack={navigation.goBack} center="DISCOVER" />
      {!features.discovery ? <Unavailable what="DISCOVER PUBLIC PLAYLISTS" /> : (
        <>
          <SectionLabel title="PUBLIC" />
          {items.map((p) => (
            <Pressable key={p.id} accessibilityRole="button" onPress={() => navigation.navigate("Room", { playlistId: p.id })}>
              <Hair />
              <View style={{ flexDirection: "row", paddingVertical: 12, paddingHorizontal: EDGE, minHeight: 44, alignItems: "center" }}>
                <Txt grey size={11} style={{ width: 70 }}>{catalogCode("MX", p.id)}</Txt>
                <Txt numberOfLines={1} style={{ flex: 1 }}>{p.title}</Txt>
                <Txt grey size={11}>{p.type === "EVENT" ? "EVENT" : formatDate(p.createdAt)}</Txt>
              </View>
            </Pressable>
          ))}
          {items.length > 0 ? <Hair /> : null}
          {loading ? <ActivityIndicator color="#000" style={{ marginTop: 24 }} /> : null}
          <View style={{ paddingHorizontal: EDGE }}><Notice text={error} error /></View>
          {!loading && !error && items.length === 0 ? <Txt grey style={{ paddingHorizontal: EDGE, paddingTop: 24 }}>Aucune playlist publique pour l'instant.</Txt> : null}
          {cursor && !loading ? <Key label="MORE" grey onPress={() => load(cursor)} /> : null}
        </>
      )}
    </Screen>
  );
}
