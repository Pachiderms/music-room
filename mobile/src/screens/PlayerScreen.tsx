import React, { useEffect, useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { Sleeve } from "../components/objects/Sleeve";
import { Screen, EDGE } from "../components/Screen";
import { TopBar } from "../components/TopBar";
import { Hair, Key, Notice, Txt } from "../components/ui";
import { usePlayer } from "../context/PlayerContext";
import { useRoom } from "../hooks/useRoom";
import { catalogCode, formatDuration, pad2 } from "../lib/format";
import { tintFromId } from "../lib/tint";
import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Player">;
type Tab = "info" | "queue" | null;

// Le Player du concept G : la pochette devient un objet posé, mêmes commandes en texte nu.
// Il n'y a PAS de lecture audio : le back-end ne fournit aucun extrait (voir docs/avancement.md).
// Le bouton central ouvre donc le morceau chez Deezer, et aucune durée écoulée n'est simulée.
export function PlayerScreen({ navigation }: Props) {
  const { current, select } = usePlayer();
  const { items } = useRoom(current?.roomId ?? null); // file d'attente à jour en temps réel
  const [tab, setTab] = useState<Tab>(null);
  const [message, setMessage] = useState("");

  // Plus rien sur la platine (ex. mini-lecteur fermé) : retour à l'écran précédent.
  useEffect(() => {
    if (!current) navigation.goBack();
  }, [current, navigation]);

  if (!current) return <Screen><View /></Screen>;

  const { track } = current.item;
  const tint = tintFromId(track.id);
  // La ligne courante est cherchée dans la liste à jour : son rang peut changer avec les votes.
  const queue = items.length > 0 ? items : [current.item];
  const index = Math.max(0, queue.findIndex((i) => i.id === current.item.id));
  const code = catalogCode("MX", current.roomId);

  function go(offset: number) {
    const target = queue[index + offset];
    if (target) select({ ...current!, item: target });
  }

  async function openProvider() {
    try {
      await Linking.openURL(track.url);
      setMessage("");
    } catch {
      setMessage("Impossible d'ouvrir le lien du morceau.");
    }
  }

  return (
    <Screen>
      <TopBar onBack={navigation.goBack} center={`${code} / ${pad2(index + 1)}`} right={{ label: "CINEMA", outline: true, onPress: () => navigation.navigate("Cinema") }} />

      {/* l'objet : pochette + vinyle, et la fiche technique à droite */}
      <View style={{ paddingHorizontal: EDGE, marginTop: 48, height: 190, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
        <Sleeve size={150} coverUrl={track.coverImageUrl} tint={tint} glow />
        <View style={{ alignItems: "flex-end", paddingBottom: 6 }}>
          <Txt grey size={11}>{pad2(index + 1)} / {pad2(queue.length)}</Txt>
          <Txt grey size={11}>{track.provider}</Txt>
          <Txt grey size={11}>{formatDuration(track.duration)}</Txt>
        </View>
      </View>

      <View style={{ paddingHorizontal: EDGE, marginTop: 24 }}>
        <Txt size={18} style={{ lineHeight: 23, letterSpacing: 0.4 }}>{track.title}</Txt>
        <Txt size={13}>{track.artist}</Txt>
        <Txt grey size={11}>{[code, current.roomTitle, track.album].filter(Boolean).join(" / ")}</Txt>
      </View>

      {/* commandes : PREV · OPEN · NEXT (OPEN est la touche pleine, comme PLAY dans le prototype) */}
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: EDGE - 14, marginTop: 36, gap: 8 }}>
        <Key label="PREV" onPress={() => go(-1)} disabled={index === 0} />
        <Key label="OPEN ON DEEZER" variant="solid" square onPress={openProvider} />
        <Key label="NEXT" onPress={() => go(1)} disabled={index >= queue.length - 1} />
      </View>
      <View style={{ paddingHorizontal: EDGE }}>
        <Notice text={message} error />
        <Txt grey size={10} style={{ marginTop: 14 }}>NO AUDIO SOURCE YET: THE BACK-END PROVIDES NO PLAYABLE EXTRACT.</Txt>
      </View>

      {/* panneau INFO / QUEUE */}
      {tab ? (
        <View style={{ position: "absolute", top: 330, bottom: 52, left: 0, right: 0, backgroundColor: colors.paper }}>
          <PanelContent tab={tab} queue={queue} currentId={current.item.id} onPick={(i) => { select({ ...current, item: i }); setTab(null); }} />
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

function PanelContent({ tab, queue, currentId, onPick }: { tab: "info" | "queue"; queue: ReturnType<typeof useRoom>["items"]; currentId: string; onPick: (i: ReturnType<typeof useRoom>["items"][number]) => void }) {
  if (tab === "queue") {
    return (
      <View>
        {queue.map((item, i) => (
          <Pressable key={item.id} accessibilityRole="button" onPress={() => onPick(item)}>
            <Hair />
            <View style={{ flexDirection: "row", paddingHorizontal: EDGE, paddingVertical: 10, minHeight: 44, alignItems: "center", backgroundColor: item.id === currentId ? colors.wash : "transparent" }}>
              <Txt grey size={11} style={{ width: 28 }}>{pad2(i + 1)}</Txt>
              <Txt numberOfLines={1} style={{ flex: 1 }}>{item.track.title}</Txt>
              <Txt grey size={11}>+{item.votes.length}</Txt>
            </View>
          </Pressable>
        ))}
      </View>
    );
  }
  const item = queue.find((i) => i.id === currentId) ?? queue[0];
  const rows: [string, string][] = [
    ["ARTIST", item.track.artist],
    ["ALBUM", item.track.album || "—"],
    ["DURATION", formatDuration(item.track.duration)],
    ["SOURCE", item.track.provider],
    ["VOTES", String(item.votes.length)],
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
    </View>
  );
}
