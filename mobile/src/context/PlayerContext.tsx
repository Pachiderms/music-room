import React, { createContext, useCallback, useContext, useMemo, useState } from "react";

import { PlaylistItem } from "../types";

// Le morceau « sur la platine » : choisi dans une Room, affiché dans le mini-lecteur
// et dans le Player. Voir docs/avancement.md : aucun son tant que le back-end ne fournit
// pas d'extrait audio ; on ne simule donc ni lecture ni durée écoulée.
export interface Current {
  roomId: string;
  roomTitle: string;
  item: PlaylistItem;
}

interface PlayerValue {
  current: Current | null;
  select: (current: Current) => void;
  clear: () => void;
}

const PlayerContext = createContext<PlayerValue | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const [current, setCurrent] = useState<Current | null>(null);
  const select = useCallback((next: Current) => setCurrent(next), []);
  const clear = useCallback(() => setCurrent(null), []);
  const value = useMemo(() => ({ current, select, clear }), [current, select, clear]);
  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer(): PlayerValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer doit être utilisé dans <PlayerProvider>");
  return ctx;
}
