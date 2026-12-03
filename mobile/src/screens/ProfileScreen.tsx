import React, { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { MINI_HEIGHT } from "../components/MiniPlayer";
import { Screen, EDGE } from "../components/Screen";
import { TopBar } from "../components/TopBar";
import { Field, Hair, Key, Notice, SectionLabel, Txt, Unavailable } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { usePlayer } from "../context/PlayerContext";
import { features } from "../features";
import { parseGenres } from "../lib/profile";
import { RootStackParamList } from "../navigation/types";
import { api } from "../services/api";
import { ApiError } from "../services/http";

type Props = NativeStackScreenProps<RootStackParamList, "Profile">;

// Profil : le nom et l'e-mail viennent de la session ; les trois zones d'information et les
// goûts musicaux dépendent d'une route proposée (drapeau « profile »).
export function ProfileScreen({ navigation }: Props) {
  const { user } = useAuth();
  const { current } = usePlayer();
  const [publicInfo, setPublicInfo] = useState("");
  const [friendsInfo, setFriendsInfo] = useState("");
  const [privateInfo, setPrivateInfo] = useState("");
  const [genres, setGenres] = useState("");
  const [loading, setLoading] = useState(features.profile);
  const [message, setMessage] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!features.profile) return;
    api.profile
      .get()
      .then((p) => {
        setPublicInfo(p.publicInfo);
        setFriendsInfo(p.friendsInfo);
        setPrivateInfo(p.privateInfo);
        setGenres(p.musicPreferences.join(", "));
      })
      .catch((e) => setMessage(e instanceof ApiError ? e.message : "Chargement impossible."))
      .finally(() => setLoading(false));
  }, []);

  async function save() {
    setBusy(true);
    setMessage("");
    try {
      const saved = await api.profile.save({ publicInfo, friendsInfo, privateInfo, musicPreferences: parseGenres(genres) });
      setGenres(saved.musicPreferences.join(", "));
      setOk(true);
      setMessage("Profil enregistré.");
    } catch (e) {
      setOk(false);
      setMessage(e instanceof ApiError ? e.message : "Enregistrement impossible.");
    }
    setBusy(false);
  }

  return (
    <Screen scroll bottomInset={current ? MINI_HEIGHT : 0}>
      <TopBar onBack={navigation.goBack} center="PROFILE" />
      <SectionLabel title="YOU" />
      <Hair />
      <View style={{ paddingHorizontal: EDGE, paddingVertical: 11 }}>
        <Txt>{user?.name ?? "—"}</Txt>
        <Txt raw grey size={11}>{user?.email ?? "—"}</Txt>
      </View>
      {!features.profile ? <Unavailable what="PROFILE INFO AND MUSIC PREFERENCES" /> : loading ? (
        <ActivityIndicator color="#000" style={{ marginTop: 24 }} />
      ) : (
        <View style={{ paddingHorizontal: EDGE }}>
          <Field label="PUBLIC INFO · EVERYONE" value={publicInfo} onChangeText={setPublicInfo} multiline maxLength={500} />
          <Field label="FRIENDS INFO · FRIENDS ONLY" value={friendsInfo} onChangeText={setFriendsInfo} multiline maxLength={500} />
          <Field label="PRIVATE INFO · ONLY YOU" value={privateInfo} onChangeText={setPrivateInfo} multiline maxLength={500} />
          <Field label="MUSIC PREFERENCES · GENRES, COMMA SEPARATED" value={genres} onChangeText={setGenres} autoCapitalize="none" />
          <Notice text={message} error={!ok} />
          <View style={{ marginTop: 24, alignSelf: "flex-start" }}>
            <Key label={busy ? "..." : "SAVE"} variant="solid" onPress={save} disabled={busy} />
          </View>
        </View>
      )}
    </Screen>
  );
}
