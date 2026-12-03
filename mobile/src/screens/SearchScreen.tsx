import React, { useState } from "react";
import { ActivityIndicator, Image, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { Screen, EDGE } from "../components/Screen";
import { TopBar } from "../components/TopBar";
import { Field, Hair, Key, Notice, SectionLabel, Txt } from "../components/ui";
import { formatDuration } from "../lib/format";
import { RootStackParamList } from "../navigation/types";
import { api } from "../services/api";
import { ApiError } from "../services/http";
import { colors } from "../theme";
import { TrackSearchResult } from "../types";

type Props = NativeStackScreenProps<RootStackParamList, "Search">;

// Recherche Deezer (via le back-end) et ajout à la Room.
export function SearchScreen({ route, navigation }: Props) {
  const { playlistId } = route.params;
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TrackSearchResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [added, setAdded] = useState<string[]>([]); // providerId déjà ajoutés pendant cette visite
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  async function search() {
    if (!query.trim()) return;
    setSearching(true);
    setMessage("");
    try {
      setResults(await api.tracks.search(query.trim()));
    } catch (e) {
      setIsError(true);
      setMessage(e instanceof ApiError ? e.message : "Recherche impossible.");
    } finally {
      setSearching(false);
    }
  }

  async function add(track: TrackSearchResult) {
    setMessage("");
    try {
      // Le back-end notifie la Room en temps réel (événement track_added).
      await api.playlists.addTrack(playlistId, track);
      setAdded((prev) => [...prev, track.providerId]);
      setIsError(false);
      setMessage(`AJOUTÉ : ${track.title}`);
    } catch (e) {
      setIsError(true);
      setMessage(e instanceof ApiError ? e.message : "Ajout impossible.");
    }
  }

  return (
    <Screen scroll>
      <TopBar onBack={navigation.goBack} center="SEARCH" />
      <View style={{ paddingHorizontal: EDGE }}>
        <Field
          label="TITLE OR ARTIST"
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={search}
          returnKeyType="search"
          autoFocus
        />
        <View style={{ flexDirection: "row", marginTop: 12, marginLeft: -14 }}>
          <Key label={searching ? "..." : "SEARCH"} variant="solid" onPress={search} disabled={searching} style={{ marginLeft: 14 }} />
        </View>
        <Notice text={message} error={isError} />
      </View>

      {searching ? <ActivityIndicator color={colors.ink} style={{ marginTop: 30 }} /> : null}
      {results ? <SectionLabel title={`${results.length} RESULTS · DEEZER`} /> : null}
      {results && results.length === 0 ? <Txt grey style={{ paddingHorizontal: EDGE }}>Aucun résultat.</Txt> : null}

      {results?.map((track) => {
        const done = added.includes(track.providerId);
        return (
          <View key={track.providerId}>
            <Hair />
            <View style={{ flexDirection: "row", alignItems: "center", paddingVertical: 10, paddingLeft: EDGE, paddingRight: 8 }}>
              <View style={{ width: 44, height: 44, backgroundColor: colors.wash, marginRight: 12 }}>
                {track.coverImageUrl ? <Image source={{ uri: track.coverImageUrl }} style={{ width: 44, height: 44 }} accessibilityIgnoresInvertColors /> : null}
              </View>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Txt numberOfLines={1} size={13}>{track.title}</Txt>
                <Txt numberOfLines={1} grey size={11}>{track.artist} · {formatDuration(track.duration)}</Txt>
              </View>
              <Key label={done ? "ADDED" : "+ ADD"} grey={done} disabled={done} onPress={() => add(track)} />
            </View>
          </View>
        );
      })}
    </Screen>
  );
}
