import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { MINI_HEIGHT } from "../components/MiniPlayer";
import { Screen, EDGE } from "../components/Screen";
import { TopBar } from "../components/TopBar";
import { Field, Hair, Key, Notice, SectionLabel, Txt, Unavailable } from "../components/ui";
import { usePlayer } from "../context/PlayerContext";
import { features } from "../features";
import { RootStackParamList } from "../navigation/types";
import { api } from "../services/api";
import { ApiError } from "../services/http";
import { FriendsResponse } from "../types";

type Props = NativeStackScreenProps<RootStackParamList, "Friends">;

// Amis : demandes envoyées / reçues et liste (routes proposées : drapeau « friends »).
export function FriendsScreen({ navigation }: Props) {
  const { current } = usePlayer();
  const [data, setData] = useState<FriendsResponse | null>(null);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(features.friends);
  const [message, setMessage] = useState("");
  const [ok, setOk] = useState(false);

  const load = useCallback(() => {
    return api.friends
      .list()
      .then(setData)
      .catch((e) => setMessage(e instanceof ApiError ? e.message : "Chargement impossible."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (features.friends) load();
  }, [load]);

  // Chaque action passe par le back-end puis recharge la liste : lui seul sait l'état des demandes.
  async function run(action: () => Promise<unknown>, success?: string) {
    setMessage("");
    try {
      await action();
      await load();
      setOk(!!success);
      if (success) setMessage(success);
    } catch (e) {
      setOk(false);
      setMessage(e instanceof ApiError ? e.message : "Action impossible.");
    }
  }

  return (
    <Screen scroll bottomInset={current ? MINI_HEIGHT : 0}>
      <TopBar onBack={navigation.goBack} center="FRIENDS" />
      {!features.friends ? <Unavailable what="FRIENDS" /> : loading ? (
        <ActivityIndicator color="#000" style={{ marginTop: 24 }} />
      ) : (
        <>
          <View style={{ paddingHorizontal: EDGE }}>
            <Field label="ADD BY E-MAIL" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" />
            <View style={{ marginTop: 12, marginLeft: -14 }}>
              <Key label="SEND REQUEST" onPress={() => email.trim() && run(async () => { await api.friends.request(email.trim()); setEmail(""); }, "Demande envoyée.")} />
            </View>
            <Notice text={message} error={!ok} />
          </View>

          {data && data.incoming.length > 0 ? <SectionLabel title="REQUESTS" /> : null}
          {data?.incoming.map((r) => (
            <Row key={r.id} name={r.from.name} email={r.from.email}>
              <Key label="ACCEPT" onPress={() => run(() => api.friends.accept(r.id))} />
              <Key label="DECLINE" grey onPress={() => run(() => api.friends.decline(r.id))} />
            </Row>
          ))}

          <SectionLabel title={`${data?.friends.length ?? 0} FRIENDS`} />
          {data?.friends.map((f) => (
            <Row key={f.id} name={f.name} email={f.email}>
              <Key label="REMOVE" grey onPress={() => run(() => api.friends.remove(f.id))} />
            </Row>
          ))}
          {data && data.friends.length === 0 ? <Txt grey style={{ paddingHorizontal: EDGE, paddingTop: 16 }}>Aucun ami pour l'instant.</Txt> : null}

          {data && data.outgoing.length > 0 ? <SectionLabel title="SENT" /> : null}
          {data?.outgoing.map((r) => (
            <Row key={r.id} name={r.to.name} email={r.to.email}>
              <Key label="CANCEL" grey onPress={() => run(() => api.friends.decline(r.id))} />
            </Row>
          ))}
        </>
      )}
    </Screen>
  );
}

function Row({ name, email, children }: { name: string; email: string; children: React.ReactNode }) {
  return (
    <View>
      <Hair />
      <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: EDGE, minHeight: 52 }}>
        <View style={{ flex: 1, paddingVertical: 8 }}>
          <Txt numberOfLines={1}>{name}</Txt>
          <Txt raw grey size={11} numberOfLines={1}>{email}</Txt>
        </View>
        {children}
      </View>
    </View>
  );
}
