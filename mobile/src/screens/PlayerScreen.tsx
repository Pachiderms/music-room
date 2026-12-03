import React, { useEffect, useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { Sleeve } from "../components/objects/Sleeve";
import { Ruler } from "../components/Ruler";
import { Screen, EDGE } from "../components/Screen";
import { TopBar } from "../components/TopBar";
import { Hair, Key, Txt } from "../components/ui";
import { usePlayer } from "../context/PlayerContext";
import { catalogCode, formatDuration, pad2 } from "../lib/format";
import { STATE_MESSAGE } from "../lib/playback";
import { tintFromId } from "../lib/tint";
import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme";
import { PlaylistItem } from "../types";

type Props = NativeStackScreenProps<RootStackParamList, "Player">;
type Tab = "info" | "queue" | null;

// Le Player du concept G : la pochette est un objet posé, mêmes commandes en texte nu que la
// Room. L'état (lecture, temps, file) vient de PlayerContext : c'est le même que celui du
// mini-lecteur et du Cinema Mode, donc la lecture continue quand on change d'écran.
export function PlayerScreen({ navigation }: Props) {
  const { current, queue, index, state, position, duration, toggle, next, previous, seek, select } = usePlayer();
  const [tab, setTab] = useState<Tab>(null);

  // Plus rien sur la platine (mini-lecteur fermé, déconnexion) : retour à l'écran précédent.
  useEffect(() => {
    if (!current) navigation.goBack();
  }, [current, navigation]);

  if (!current) return <Screen><View /></Screen>;

  const { track } = current.item;
  const code = catalogCode("MX", current.roomId);
  const rank = index >= 0 ? pad2(index + 1) : "--";
  const message = STATE_MESSAGE[state];
  const canPlay = state === "playing" || state === "paused";

  return (
    <Screen>
      <TopBar onBack={navigation.goBack} center={`${code} / ${rank}`} right={{ label: "CINEMA", outline: true, onPress: () => navigation.navigate("Cinema") }} />

      {/* l'objet : pochette + vinyle (il tourne quand le son joue vraiment) */}
      <View style={{ paddingHorizontal: EDGE, marginTop: 40, height: 190, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
        <Sleeve size={150} coverUrl={track.coverImageUrl} tint={tintFromId(track.id)} spin={state === "playing"} glow />
        <View style={{ alignItems: "flex-end", paddingBottom: 6 }}>
          <Txt grey size={11}>{rank} / {pad2(queue.length)}</Txt>
          <Txt grey size={11}>{track.provider}</Txt>
          <Txt grey size={11}>{formatDuration(track.duration)}</Txt>
        </View>
      </View>

      <View style={{ paddingHorizontal: EDGE, marginTop: 22 }}>
        <Txt size={18} style={{ lineHeight: 23, letterSpacing: 0.4 }}>{track.title}</Txt>
        <Txt size={13}>{track.artist}</Txt>
        <Txt grey size={11}>{[code, current.roomTitle, track.album].filter(Boolean).join(" / ")}</Txt>
      </View>

      {/* règle graduée : temps réels du lecteur audio */}
      <View style={{ paddingHorizontal: EDGE, marginTop: 24 }}>
        <Ruler position={position} duration={duration} enabled={canPlay} onSeek={seek} />
      </View>

      {/* commandes : PREV · PLAY/PAUSE · NEXT */}
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: EDGE - 14, marginTop: 8, gap: 8 }}>
        <Key label="PREV" onPress={previous} />
        <Key
          label={state === "playing" ? "PAUSE" : state === "loading" ? "..." : "PLAY"}
          variant="solid"
          square={state === "playing"}
          disabled={!canPlay}
          onPress={toggle}
          style={{ minWidth: 110 }}
        />
        <Key label="NEXT" onPress={next} />
      </View>
      {message ? (
        <Txt grey={state !== "error"} size={10} style={{ paddingHorizontal: EDGE, marginTop: 10, color: state === "error" ? colors.error : undefined }}>
          {message}
        </Txt>
      ) : null}

      {/* panneau INFO / QUEUE */}
      {tab ? (
        <View style={{ position: "absolute", top: 120, bottom: 52, left: 0, right: 0, backgroundColor: colors.paper }}>
          <Txt grey size={11} style={{ paddingHorizontal: EDGE, paddingTop: 12, paddingBottom: 6 }}>{tab === "info" ? "INFO" : "QUEUE · SERVER ORDER"}</Txt>
          {tab === "queue" ? (
            <Queue queue={queue} currentId={current.item.id} onPick={(i) => { select({ ...current, item: i }); setTab(null); }} />
          ) : (
            <Info item={current.item} />
          )}
        </View>
      ) : null}
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: colors.paper }}>
        <Hair />
        <View style={{ flexDirection: "row", paddingLeft: EDGE, paddingBottom: 24 }}>
          {(["info", "queue"] as const).map((t) => (
            <Pressable key={t} accessibilityRole="button" accessibilityState={{ selected: tab === t }} onPress={() => setTab(tab === t ? null : t)} style={{ minHeight: 44, justifyContent: "center", marginRight: 26 }}>
              <Txt grey={tab !== t} size={12}>{t === "info" ? "INFO" : "QUEUE"}</Txt>
            </Pressable>
          ))}
        </View>
      </View>
    </Screen>
  );
}

function Queue({ queue, currentId, onPick }: { queue: PlaylistItem[]; currentId: string; onPick: (i: PlaylistItem) => void }) {
  return (
    <View>
      {queue.map((item, i) => (
        <Pressable key={item.id} accessibilityRole="button" onPress={() => onPick(item)}>
          <Hair />
          <View style={{ flexDirection: "row", paddingHorizontal: EDGE, paddingVertical: 10, minHeight: 44, alignItems: "center", backgroundColor: item.id === currentId ? colors.wash : "transparent" }}>
            <Txt grey size={11} style={{ width: 28 }}>{pad2(i + 1)}</Txt>
            <Txt numberOfLines={1} style={{ flex: 1 }}>{item.track.title}</Txt>
            {item.track.previewUrl ? null : <Txt grey size={10} style={{ marginRight: 8 }}>NO AUDIO</Txt>}
            <Txt grey size={11}>+{item.votes.length}</Txt>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

function Info({ item }: { item: PlaylistItem }) {
  const rows: [string, string][] = [
    ["ARTIST", item.track.artist],
    ["ALBUM", item.track.album || "—"],
    ["DURATION", formatDuration(item.track.duration)],
    ["SOURCE", item.track.provider],
    ["VOTES", String(item.votes.length)],
    ["AUDIO", item.track.previewUrl ? "PREVIEW" : "NONE"],
  ];
  return (
    <View>
      {rows.map(([k, v]) => (
        <View key={k}>
          <Hair />
          <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: EDGE, paddingVertical: 9 }}>
            <Txt grey size={11}>{k}</Txt>
            <Txt numberOfLines={1} style={{ flexShrink: 1, marginLeft: 16 }}>{v}</Txt>
          </View>
        </View>
      ))}
      <Hair />
      <View style={{ paddingHorizontal: EDGE - 14, marginTop: 8, alignSelf: "flex-start" }}>
        <Key label="OPEN ON DEEZER" grey onPress={() => Linking.openURL(item.track.url).catch(() => {})} style={{ marginLeft: 14 }} />
      </View>
    </View>
  );
}
