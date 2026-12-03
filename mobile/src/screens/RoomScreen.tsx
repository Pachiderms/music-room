import React, { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { MINI_HEIGHT } from "../components/MiniPlayer";
import { Cassette } from "../components/objects/Cassette";
import { Screen, EDGE } from "../components/Screen";
import { TopBar } from "../components/TopBar";
import { TrackRow } from "../components/TrackRow";
import { Hair, Key, Notice, SectionLabel, Square, Txt } from "../components/ui";
import { usePlayer } from "../context/PlayerContext";
import { useRoom } from "../hooks/useRoom";
import { catalogCode, formatDate, formatTotalMinutes } from "../lib/format";
import { canEdit, canManageMembers, canVote, ROLE_LABEL } from "../lib/permissions";
import { features } from "../features";
import { movedPosition, votedItemId } from "../lib/roomState";
import { tintFromId } from "../lib/tint";
import { RootStackParamList } from "../navigation/types";
import { api } from "../services/api";
import { PlaylistItem } from "../types";

type Props = NativeStackScreenProps<RootStackParamList, "Room">;

// Une Room : la cassette, les actions, et le classement des morceaux par votes en temps réel.
export function RoomScreen({ route, navigation }: Props) {
  const { playlistId } = route.params;
  const { current, select } = usePlayer();
  const { room, items, loading, error, connected, userId, vote, removeTrack, moveItem } = useRoom(playlistId);

  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (loading) {
    return (
      <Screen>
        <TopBar onBack={navigation.goBack} />
        <ActivityIndicator style={{ marginTop: 60 }} />
      </Screen>
    );
  }
  if (!room) {
    return (
      <Screen>
        <TopBar onBack={navigation.goBack} />
        <View style={{ padding: EDGE }}><Notice text={error || "Playlist introuvable."} error /></View>
      </Screen>
    );
  }

  const role = room.role;
  const tint = tintFromId(room.id);
  const code = catalogCode("MX", room.id);
  const mineId = userId ? votedItemId(items, userId) : null;
  const mayEdit = canEdit(role, room.isPublic);
  const mayVote = canVote(role, room.isPublic);

  // Toute action serveur passe par ici : le message d'erreur du back-end est affiché tel quel.
  async function run(action: () => Promise<unknown>) {
    setMessage("");
    try {
      await action();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Action impossible.");
    }
  }

  function openPlayer(item: PlaylistItem) {
    select({ roomId: room!.id, roomTitle: room!.title, item });
    navigation.navigate("Player");
  }

  async function toggleVisibility() {
    await run(async () => {
      await api.playlists.update(room!.id, room!.title, !room!.isPublic);
      navigation.replace("Room", { playlistId }); // recharge la Room avec la nouvelle visibilité
    });
  }

  async function deleteRoom() {
    if (!confirmDelete) return setConfirmDelete(true);
    await run(async () => {
      await api.playlists.remove(room!.id);
      navigation.navigate("Library");
    });
  }

  return (
    <Screen scroll bottomInset={current ? MINI_HEIGHT : 0}>
      <TopBar onBack={navigation.goBack} center={code} />

      {/* en-tête : la cassette et la fiche de la Room */}
      <View style={{ flexDirection: "row", paddingHorizontal: EDGE, marginTop: 24 }}>
        <View style={{ marginRight: 22, paddingTop: 12 }}>
          <Cassette width={110} tint={tint} code={code} title={room.title} glow />
        </View>
        <View style={{ flex: 1 }}>
          <Txt size={14} style={{ lineHeight: 20 }}>{room.title}</Txt>
          <View style={{ marginTop: 10 }}>
            <Txt grey size={10}>{room.isPublic ? "PUBLIC PLAYLIST" : "PRIVATE PLAYLIST"}</Txt>
            <Txt grey size={10}>{items.length} TRACKS / {formatTotalMinutes(items.map((i) => i.track.duration))}</Txt>
            <Txt grey size={10}>OPENED {formatDate(room.createdAt)}</Txt>
            <Txt grey size={10}>YOU: {role ? ROLE_LABEL[role] : "GUEST"}</Txt>
            {room.type === "EVENT" && room.license ? (
              <Txt grey size={10}>EVENT · VOTE: {room.license.replace("_", " + ")}{room.endsAt ? ` · UNTIL ${formatDate(room.endsAt)}` : ""}</Txt>
            ) : null}
            <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4 }}>
              <Square off={!connected} />
              <Txt size={10} style={{ marginLeft: 6 }}>{connected ? "LIVE" : "OFFLINE"}</Txt>
            </View>
          </View>
        </View>
      </View>

      {/* actions : la première est pleine d'encre, les autres en texte nu */}
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: EDGE, marginTop: 28, gap: 8 }}>
        <Key
          label="OPEN PLAYER"
          variant="solid"
          square
          disabled={items.length === 0}
          onPress={() => openPlayer(current?.roomId === room.id ? current.item : items[0])}
        />
        {mayEdit ? <Key label="+ ADD" onPress={() => navigation.navigate("Search", { playlistId })} /> : null}
        {canManageMembers(role) ? <Key label="MEMBERS" onPress={() => navigation.navigate("Members", { playlistId })} /> : null}
      </View>
      <View style={{ paddingHorizontal: EDGE }}><Notice text={message} error /></View>

      {/* morceaux, classés par votes */}
      <SectionLabel
        title="TRACKS"
        right={
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            {mayEdit && items.length > 0 ? (
              <Key label={editing ? "DONE" : "EDIT"} grey onPress={() => setEditing(!editing)} style={{ minHeight: 32 }} />
            ) : null}
            <Txt grey size={11}>VOTES</Txt>
          </View>
        }
      />
      {items.length === 0 ? (
        <Txt grey style={{ paddingHorizontal: EDGE, paddingTop: 16 }}>
          {mayEdit ? "Aucun morceau. Ajoutez-en avec + ADD." : "Aucun morceau pour l'instant."}
        </Txt>
      ) : null}
      {items.map((item, i) => (
        <TrackRow
          key={item.id}
          item={item}
          index={i + 1}
          playing={current?.item.id === item.id}
          mine={mineId === item.id}
          canVote={mayVote}
          editing={editing}
          onOpen={() => openPlayer(item)}
          onVote={() => run(() => vote(item.id))}
          onRemove={() => run(() => removeTrack(item.track.id))}
          onMove={features.reorder ? (offset) => {
            const target = movedPosition(items, item.id, offset);
            if (target !== null) run(() => moveItem(item.id, target));
          } : undefined}
        />
      ))}
      {items.length > 0 ? <Hair /> : null}
      {editing && !features.reorder ? (
        <Txt grey size={10} style={{ paddingHorizontal: EDGE, paddingTop: 12 }}>
          MOVE TRACKS: UNAVAILABLE. THE BACK-END HAS NO REORDER ROUTE YET.
        </Txt>
      ) : null}
      {mayVote && items.length > 0 ? (
        <Txt grey size={10} style={{ paddingHorizontal: EDGE, paddingTop: 12 }}>
          ONE VOTE PER PLAYLIST. VOTE AGAIN ON THE SAME TRACK TO REMOVE IT.
        </Txt>
      ) : null}

      {/* réglages du propriétaire */}
      {role === "OWNER" ? (
        <>
          <SectionLabel title="SETTINGS" />
          <View style={{ paddingHorizontal: EDGE - 14, flexDirection: "row", alignItems: "center", flexWrap: "wrap" }}>
            <Key label={room.isPublic ? "MAKE PRIVATE" : "MAKE PUBLIC"} onPress={toggleVisibility} />
            <Key label={confirmDelete ? "CONFIRM DELETE" : "DELETE"} grey={!confirmDelete} onPress={deleteRoom} />
          </View>
        </>
      ) : null}
    </Screen>
  );
}
