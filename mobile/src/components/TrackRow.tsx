import React from "react";
import { Pressable, View } from "react-native";

import { Hair, Key, Txt } from "./ui";
import { VoteBox } from "./VoteBox";
import { formatDuration, pad2 } from "../lib/format";
import { colors, space } from "../theme";
import { PlaylistItem } from "../types";

interface TrackRowProps {
  item: PlaylistItem;
  index: number; // rang affiché (1, 2, 3...)
  playing: boolean; // morceau sur la platine : repéré d'un trait à gauche
  mine: boolean; // mon vote
  canVote: boolean;
  editing: boolean; // mode édition : la durée laisse la place à « × »
  onOpen: () => void;
  onVote: () => void;
  onRemove: () => void;
  // Monter / descendre d'un rang (mode édition) ; absent = déplacement indisponible.
  onMove?: (offset: -1 | 1) => void;
}

// Une ligne du « tracklist » : rang, titre / artiste, durée, case de vote.
export function TrackRow({ item, index, playing, mine, canVote, editing, onOpen, onVote, onRemove, onMove }: TrackRowProps) {
  return (
    <View>
      <Hair />
      <View style={[{ flexDirection: "row", alignItems: "center" }, playing && { backgroundColor: colors.wash }]}>
        {playing ? <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 3, backgroundColor: colors.ink }} /> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${item.track.title}, ${item.track.artist}`}
          onPress={onOpen}
          style={{ flex: 1, flexDirection: "row", alignItems: "center", paddingVertical: 12, paddingLeft: space.edge, minHeight: space.touch }}
        >
          <Txt grey size={11} style={{ width: 28 }}>{pad2(index)}</Txt>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <Txt numberOfLines={1} size={14}>{item.track.title}</Txt>
            <Txt numberOfLines={1} grey size={11}>{item.track.artist}</Txt>
          </View>
          {editing ? null : <Txt grey size={11} style={{ marginRight: 10 }}>{formatDuration(item.track.duration)}</Txt>}
        </Pressable>
        <View style={{ paddingRight: 12, flexDirection: "row", alignItems: "center" }}>
          {editing && onMove ? (
            <>
              <Key label="↑" onPress={() => onMove(-1)} style={{ minWidth: 36, paddingHorizontal: 0 }} />
              <Key label="↓" onPress={() => onMove(1)} style={{ minWidth: 36, paddingHorizontal: 0 }} />
            </>
          ) : null}
          {editing ? <Key label="×" onPress={onRemove} style={{ minWidth: 40, paddingHorizontal: 0 }} /> : null}
          <VoteBox count={item.votes.length} mine={mine} disabled={!canVote} onPress={onVote} />
        </View>
      </View>
    </View>
  );
}
