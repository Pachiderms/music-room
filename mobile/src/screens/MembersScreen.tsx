import React, { useCallback, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { Screen, EDGE } from "../components/Screen";
import { TopBar } from "../components/TopBar";
import { Field, Hair, Key, Notice, SectionLabel, Txt } from "../components/ui";
import { ROLE_LABEL } from "../lib/permissions";
import { RootStackParamList } from "../navigation/types";
import { api } from "../services/api";
import { ApiError } from "../services/http";
import { MembersResponse } from "../types";

type Props = NativeStackScreenProps<RootStackParamList, "Members">;
type NewRole = "VOTER" | "COLLABORATOR";

// Membres et permissions d'une Room (réservé au propriétaire : le back-end refuse les autres).
export function MembersScreen({ route, navigation }: Props) {
  const { playlistId } = route.params;
  const [data, setData] = useState<MembersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<NewRole>("VOTER");

  const load = useCallback(async () => {
    try {
      setData(await api.playlists.members(playlistId));
    } catch (e) {
      setIsError(true);
      setMessage(e instanceof ApiError ? e.message : "Chargement impossible.");
    } finally {
      setLoading(false);
    }
  }, [playlistId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function add() {
    if (!email.trim()) return;
    try {
      await api.playlists.addMember(playlistId, email.trim(), role);
      setEmail("");
      setIsError(false);
      setMessage("Membre ajouté.");
      await load();
    } catch (e) {
      setIsError(true);
      setMessage(e instanceof ApiError ? e.message : "Ajout impossible.");
    }
  }

  async function remove(userId: string) {
    try {
      await api.playlists.removeMember(playlistId, userId);
      setIsError(false);
      setMessage("Membre retiré.");
      await load();
    } catch (e) {
      setIsError(true);
      setMessage(e instanceof ApiError ? e.message : "Suppression impossible.");
    }
  }

  return (
    <Screen scroll>
      <TopBar onBack={navigation.goBack} center="MEMBERS" />
      {loading ? <ActivityIndicator style={{ marginTop: 40 }} /> : null}

      {data ? (
        <>
          <SectionLabel title="CONTRIBUTORS" right={<Txt grey size={11}>ROLE</Txt>} />
          <MemberLine name={data.owner.name} email={data.owner.email} role={ROLE_LABEL.OWNER} />
          {data.members.map((m) => (
            <MemberLine
              key={m.id}
              name={m.user.name}
              email={m.user.email}
              role={ROLE_LABEL[m.role]}
              onRemove={() => remove(m.user.id)}
            />
          ))}
          <Hair />
        </>
      ) : null}

      <View style={{ paddingHorizontal: EDGE, marginTop: 8 }}>
        <SectionLabel title="INVITE" style={{ paddingHorizontal: 0 }} />
        <Field
          label="E-MAIL OF A MUSIC ROOM ACCOUNT"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          onSubmitEditing={add}
        />
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 8, marginLeft: -14 }}>
          <Key label={role === "VOTER" ? "VOTER" : "EDITOR"} grey square onPress={() => setRole(role === "VOTER" ? "COLLABORATOR" : "VOTER")} />
          <View style={{ flex: 1 }} />
          <Key label="ADD" variant="solid" onPress={add} />
        </View>
        <Txt grey size={10} style={{ marginTop: 8 }}>
          VOTER : VOIT ET VOTE. EDITOR : VOIT, VOTE, AJOUTE ET RETIRE DES MORCEAUX.
        </Txt>
        <Notice text={message} error={isError} />
      </View>
    </Screen>
  );
}

function MemberLine({ name, email, role, onRemove }: { name: string; email: string; role: string; onRemove?: () => void }) {
  return (
    <View>
      <Hair />
      <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: EDGE, paddingRight: 8, paddingVertical: 8, minHeight: 52 }}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Txt numberOfLines={1} size={13}>{name}</Txt>
          <Txt raw numberOfLines={1} grey size={11}>{email}</Txt>
        </View>
        <Txt grey size={11}>{role}</Txt>
        {onRemove ? <Key label="×" onPress={onRemove} style={{ minWidth: 44, paddingHorizontal: 0 }} /> : <View style={{ width: 44 }} />}
      </View>
    </View>
  );
}
