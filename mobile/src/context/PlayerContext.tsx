import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";

import { useAuth } from "./AuthContext";
import { useRoom } from "../hooks/useRoom";
import {
  neighbour,
  nextPlayable,
  PlaybackState,
  playbackState,
} from "../lib/playback";
import { api } from "../services/api";
import { PlaylistItem } from "../types";

// Le morceau « sur la platine » : choisi dans une Room, joué par UNE seule instance audio,
// partagée par le Player, le mini-lecteur et le Cinema Mode (ils lisent tous ce contexte).
// Aucun son ni progression n'est simulé : tout vient de l'état réel du lecteur audio, et sans
// `previewUrl` fournie par le back-end le morceau est « unavailable ».
export interface Current {
  roomId: string;
  roomTitle: string;
  item: PlaylistItem;
}

interface PlayerValue {
  current: Current | null; // morceau courant (ligne à jour : votes, etc.)
  queue: PlaylistItem[]; // file d'attente = ordre exact du back-end
  index: number; // rang du morceau dans la file (-1 si retiré entre-temps)
  state: PlaybackState;
  position: number; // secondes écoulées (réel)
  duration: number; // secondes (réel ; 0 tant que inconnu)
  select: (current: Current) => void; // charge ce morceau et le lit
  toggle: () => void; // lecture / pause
  next: () => void;
  previous: () => void;
  seek: (seconds: number) => void;
  clear: () => void;
}

const PlayerContext = createContext<PlayerValue | null>(null);

// Sous 3 secondes de lecture, « précédent » change de morceau ; au-delà il recommence celui-ci.
const RESTART_THRESHOLD = 3;

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const { status: authStatus } = useAuth();
  const player = useAudioPlayer(null, { updateInterval: 250 });
  const audio = useAudioPlayerStatus(player);

  const [selected, setSelected] = useState<Current | null>(null);
  // La file vient de la Room en direct (REST + Socket.IO) : le classement par votes du
  // back-end fait foi, y compris pendant la lecture.
  const { items: queue } = useRoom(selected?.roomId ?? null);

  const lastIndex = useRef(0); // dernière position connue du morceau courant dans la file
  const ended = useRef(false); // la fin du morceau courant a déjà été traitée
  const armed = useRef(false); // la détection de fin n'est active qu'après un état « pas fini » du nouveau morceau
  const retried = useRef(false); // une seule nouvelle tentative par morceau en cas d'erreur
  const [failed, setFailed] = useState(false); // la nouvelle tentative a échoué aussi
  const queueRef = useRef<PlaylistItem[]>([]);
  queueRef.current = queue;

  // Ligne à jour dans la file ; à défaut (retirée entre-temps), celle qu'on avait choisie.
  const item = selected ? (queue.find((i) => i.id === selected.item.id) ?? selected.item) : null;
  const current: Current | null = selected && item ? { ...selected, item } : null;
  const index = current ? queue.findIndex((i) => i.id === current.item.id) : -1;
  if (index >= 0) lastIndex.current = index;

  // Réglage du son : joue même si le téléphone est en mode silencieux.
  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: "doNotMix",
      allowsRecording: false,
      shouldPlayInBackground: false, // la lecture en arrière-plan demande un build natif : non activée
      shouldRouteThroughEarpiece: false,
    }).catch(() => {});
  }, []);

  // Changement de morceau : on (re)charge la source. Seul l'identifiant déclenche le chargement :
  // une URL qui change pendant la lecture (rechargement de la Room) ne relance pas le morceau.
  const itemId = selected?.item.id;
  useEffect(() => {
    ended.current = false;
    armed.current = false; // l'état du morceau précédent peut rester « terminé » un instant
    retried.current = false;
    setFailed(false);
    const url = selected?.item.track.previewUrl;
    if (!itemId || !url) {
      player.pause();
      player.replace(null);
      return;
    }
    player.replace({ uri: url });
    player.play();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId]);

  // Fin du morceau : on enchaîne sur le suivant de la file à jour (qui a un extrait).
  useEffect(() => {
    if (!audio.didJustFinish) {
      armed.current = true;
      return;
    }
    if (!armed.current || ended.current || !current) return;
    ended.current = true;
    const target = nextPlayable(queueRef.current, current.item.id, lastIndex.current);
    if (target) setSelected({ ...current, item: target });
  }, [audio.didJustFinish, current]);

  // Source en erreur (ex. URL d'extrait expirée) : une nouvelle tentative avec l'adresse
  // actuelle du back-end, puis on affiche l'erreur.
  useEffect(() => {
    if (!audio.error || !selected) return;
    if (retried.current) {
      setFailed(true);
      return;
    }
    retried.current = true;
    api.playlists
      .get(selected.roomId)
      .then((room) => {
        const fresh = room.items.find((i) => i.id === selected.item.id)?.track.previewUrl;
        if (!fresh) return setFailed(true);
        player.replace({ uri: fresh });
        player.play();
      })
      .catch(() => setFailed(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audio.error]);

  // Déconnexion, session expirée ou changement de back-end : on coupe tout.
  useEffect(() => {
    if (authStatus !== "signedIn") setSelected(null);
  }, [authStatus]);

  const state = playbackState({
    hasCurrent: !!current,
    hasSource: !!current?.item.track.previewUrl,
    error: failed,
    loaded: audio.isLoaded,
    buffering: audio.isBuffering,
    playing: audio.playing,
  });

  const known = state === "playing" || state === "paused";
  const value = useMemo<PlayerValue>(() => {
    const go = (offset: -1 | 1) => {
      if (!current) return;
      const target = neighbour(queueRef.current, current.item.id, lastIndex.current, offset);
      if (target) setSelected({ ...current, item: target });
    };
    return {
      current,
      queue,
      index,
      state,
      position: known ? audio.currentTime : 0,
      duration: known ? audio.duration : 0,
      select: setSelected,
      toggle: () => {
        if (state === "playing") player.pause();
        else if (state === "paused") {
          if (ended.current) { // fin atteinte : on recommence au début
            ended.current = false;
            player.seekTo(0).catch(() => {});
          }
          player.play();
        }
      },
      next: () => go(1),
      previous: () => {
        if (known && audio.currentTime > RESTART_THRESHOLD) player.seekTo(0).catch(() => {});
        else go(-1);
      },
      seek: (seconds: number) => {
        if (!known) return;
        ended.current = false;
        player.seekTo(Math.min(audio.duration, Math.max(0, seconds))).catch(() => {});
      },
      clear: () => setSelected(null),
    };
  }, [current, queue, index, state, known, audio.currentTime, audio.duration, player]);

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer(): PlayerValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer doit être utilisé dans <PlayerProvider>");
  return ctx;
}
