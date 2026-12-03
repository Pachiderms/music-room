import React, { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { Screen, EDGE } from "../components/Screen";
import { TopBar } from "../components/TopBar";
import { Cassette } from "../components/objects/Cassette";
import { Field, Hair, Key, Notice, SectionLabel, Square, Txt } from "../components/ui";
import { usePlayer } from "../context/PlayerContext";
import { features } from "../features";
import { eventFormError, EventForm, parseLocalDateTime, VoteLicense } from "../lib/events";
import { getPosition } from "../services/location";
import { catalogCode, formatDate } from "../lib/format";
import { tintFromId } from "../lib/tint";
import { RootStackParamList } from "../navigation/types";
import { api } from "../services/api";
import { ApiError } from "../services/http";
import { MINI_HEIGHT } from "../components/MiniPlayer";
import { colors } from "../theme";
import { PlaylistSummary } from "../types";

type Props = NativeStackScreenProps<RootStackParamList, "Library">;
type Filter = "ALL" | "PUBLIC" | "PRIVATE";

// L'accueil : « mes playlists » posées comme des cassettes (ou en index, sous forme de tableau).
export function LibraryScreen({ navigation }: Props) {
  const { current } = usePlayer();
  const [playlists, setPlaylists] = useState<PlaylistSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("ALL");
  const [asIndex, setAsIndex] = useState(false);

  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [isPublic, setIsPublic] = useState(true); // publique par défaut (sujet) ; le choix reste libre
  const [formError, setFormError] = useState("");
  // Événement (drapeau « events ») : restriction de vote. Désactivé = playlist ordinaire.
  const [asEvent, setAsEvent] = useState(false);
  const [license, setLicense] = useState<VoteLicense>("EVERYONE");
  const [startText, setStartText] = useState("");
  const [endText, setEndText] = useState("");
  const [radius, setRadius] = useState("200");
  const [place, setPlace] = useState<{ latitude: number; longitude: number } | null>(null);

  // Rechargé à chaque retour sur l'écran (playlist créée, supprimée ou rendue privée ailleurs).
  const load = useCallback(() => {
    return api.playlists
      .mine()
      .then((list) => {
        setPlaylists(list);
        setError("");
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : "Chargement impossible."))
      .finally(() => setLoading(false));
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const [refreshing, setRefreshing] = useState(false);
  const refresh = () => {
    setRefreshing(true);
    load().finally(() => setRefreshing(false));
  };

  async function useMyPosition() {
    setFormError("");
    const result = await getPosition();
    if (result.ok) setPlace({ latitude: result.latitude, longitude: result.longitude });
    else setFormError(result.reason);
  }

  async function create() {
    if (!title.trim()) return setFormError("Donnez un titre à la playlist.");
    let event;
    if (features.events && asEvent) {
      const form: EventForm = {
        license,
        startsAt: parseLocalDateTime(startText),
        endsAt: parseLocalDateTime(endText),
        latitude: place?.latitude ?? null,
        longitude: place?.longitude ?? null,
        radiusMeters: Number(radius),
      };
      const problem = eventFormError(form);
      if (problem) return setFormError(problem);
      event = {
        type: "EVENT" as const,
        license,
        ...(license === "GEO_TIME" && {
          startsAt: form.startsAt!.toISOString(),
          endsAt: form.endsAt!.toISOString(),
          latitude: form.latitude,
          longitude: form.longitude,
          radiusMeters: form.radiusMeters,
        }),
      };
    }
    try {
      const created = await api.playlists.create(title.trim(), isPublic, event);
      setPlaylists((prev) => [...prev, created]);
      setTitle("");
      setCreating(false);
      setFormError("");
      navigation.navigate("Room", { playlistId: created.id });
    } catch (e) {
      setFormError(e instanceof ApiError ? e.message : "Création impossible.");
    }
  }

  const shown = playlists.filter((p) => (filter === "ALL" ? true : filter === "PUBLIC" ? p.isPublic : !p.isPublic));
  const open = (id: string) => navigation.navigate("Room", { playlistId: id });

  return (
    <Screen scroll bottomInset={current ? MINI_HEIGHT : 0} onRefresh={refresh} refreshing={refreshing}>
      <TopBar title="MUSIC ROOM" right={{ label: asIndex ? "OBJECTS" : "INDEX", onPress: () => setAsIndex(!asIndex) }} />

      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: EDGE, marginTop: 6 }}>
        {(["ALL", "PUBLIC", "PRIVATE"] as Filter[]).map((f) => (
          <Pressable
            key={f}
            accessibilityRole="button"
            accessibilityState={{ selected: filter === f }}
            onPress={() => setFilter(f)}
            style={{ minHeight: 44, justifyContent: "center", marginRight: 22, borderBottomWidth: 1, borderBottomColor: filter === f ? colors.ink : "transparent" }}
          >
            <Txt grey={filter !== f} size={12.5}>{f}</Txt>
          </Pressable>
        ))}
        <View style={{ flex: 1 }} />
        <Key label="DISCOVER" grey onPress={() => navigation.navigate("Discover")} style={{ paddingHorizontal: 0, marginRight: 14 }} />
        <Key label="ACCOUNT" grey onPress={() => navigation.navigate("Account")} style={{ paddingHorizontal: 0 }} />
      </View>

      <SectionLabel
        title={`${shown.length} ${shown.length === 1 ? "PLAYLIST" : "PLAYLISTS"}`}
        style={{ paddingTop: 20 }}
        right={<Key label={creating ? "CANCEL" : "+ NEW"} grey onPress={() => setCreating(!creating)} style={{ minHeight: 32, paddingHorizontal: 0 }} />}
      />

      {creating ? (
        <View style={{ paddingHorizontal: EDGE, paddingBottom: 12 }}>
          <Field label="TITLE" value={title} onChangeText={setTitle} onSubmitEditing={create} autoFocus />
          <View style={{ flexDirection: "row", alignItems: "center", marginTop: 8, marginLeft: -14 }}>
            <Key label={isPublic ? "PUBLIC" : "PRIVATE"} grey onPress={() => setIsPublic(!isPublic)} square />
          </View>
          {asEvent && features.events ? (
            <View style={{ marginTop: 8 }}>
              <Txt grey size={10}>WHO CAN VOTE</Txt>
              <View style={{ flexDirection: "row", marginLeft: -14, flexWrap: "wrap" }}>
                {(["EVERYONE", "INVITED", "GEO_TIME"] as VoteLicense[]).map((l) => (
                  <Key key={l} label={l.replace("_", " + ")} grey={license !== l} onPress={() => setLicense(l)} />
                ))}
              </View>
              {license === "GEO_TIME" ? (
                <>
                  <Field label="VOTING FROM · YYYY-MM-DD HH:MM" value={startText} onChangeText={setStartText} autoCapitalize="none" />
                  <Field label="VOTING UNTIL · YYYY-MM-DD HH:MM" value={endText} onChangeText={setEndText} autoCapitalize="none" />
                  <Field label="RADIUS · METERS" value={radius} onChangeText={setRadius} keyboardType="number-pad" />
                  <View style={{ marginLeft: -14, marginTop: 8, alignItems: "flex-start" }}>
                    <Key label={place ? "PLACE SET · UPDATE" : "USE MY POSITION AS THE PLACE"} grey onPress={useMyPosition} />
                  </View>
                </>
              ) : null}
            </View>
          ) : null}
          {features.events ? (
            <View style={{ marginLeft: -14, marginTop: 4, alignItems: "flex-start" }}>
              <Key label={asEvent ? "EVENT WITH VOTE RULES" : "PLAIN PLAYLIST"} grey onPress={() => setAsEvent(!asEvent)} square />
            </View>
          ) : (
            <Txt grey size={10} style={{ marginTop: 10 }}>EVENTS WITH GEO / TIME VOTING: UNAVAILABLE, BACK-END REQUIRED.</Txt>
          )}
          <Notice text={formError} error />
          <View style={{ marginTop: 20, alignSelf: "flex-start" }}>
            <Key label="CREATE" variant="solid" onPress={create} />
          </View>
        </View>
      ) : null}

      {loading ? <ActivityIndicator color={colors.ink} style={{ marginTop: 40 }} /> : null}
      <View style={{ paddingHorizontal: EDGE }}><Notice text={error} error /></View>

      {!loading && !error && shown.length === 0 ? (
        <Txt grey style={{ paddingHorizontal: EDGE, paddingTop: 30 }}>
          {playlists.length === 0 ? "Aucune playlist. Créez la première avec + NEW." : "Aucune playlist dans ce filtre."}
        </Txt>
      ) : null}

      {asIndex ? (
        <View style={{ marginTop: 8 }}>
          {shown.map((p) => (
            <Pressable key={p.id} accessibilityRole="button" onPress={() => open(p.id)}>
              <Hair />
              <View style={{ flexDirection: "row", paddingVertical: 12, paddingHorizontal: EDGE, minHeight: 44, alignItems: "center" }}>
                <Txt grey size={11} style={{ width: 70 }}>{catalogCode("MX", p.id)}</Txt>
                <Txt numberOfLines={1} style={{ flex: 1 }}>{p.title}</Txt>
                <Txt grey size={11}>{p.isPublic ? "PUBLIC" : "PRIVATE"}</Txt>
              </View>
            </Pressable>
          ))}
        </View>
      ) : (
        // Les cassettes sont posées en quinconce, comme sur le plan de travail du prototype.
        <View style={{ paddingHorizontal: EDGE }}>
          {shown.map((p, i) => (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityLabel={`${p.title}, ${p.isPublic ? "publique" : "privée"}`}
              onPress={() => open(p.id)}
              style={{ marginTop: 36, marginLeft: i % 2 === 0 ? 0 : 56, alignSelf: "flex-start" }}
            >
              <Cassette width={104} tint={tintFromId(p.id)} code={catalogCode("MX", p.id)} title={p.title} glow={i === 0} />
              <View style={{ marginTop: 14, maxWidth: 190 }}>
                <Txt grey size={10}>{catalogCode("MX", p.id)}</Txt>
                <Txt numberOfLines={2} size={13}>{p.title}</Txt>
                <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4 }}>
                  <Square off={!p.isPublic} />
                  <Txt size={10} style={{ marginLeft: 6 }}>{p.isPublic ? "PUBLIC" : "PRIVATE"}</Txt>
                  <Txt grey size={10} style={{ marginLeft: 10 }}>{formatDate(p.createdAt)}</Txt>
                </View>
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}
