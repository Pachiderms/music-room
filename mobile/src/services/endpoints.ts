// Toutes les routes du back-end utilisées par l'application, une fonction par route.
// Les écrans n'écrivent jamais d'URL : ils appellent ces fonctions.

import {
  MembersResponse,
  PlaylistDetail,
  PlaylistItem,
  PlaylistSummary,
  TrackSearchResult,
  User,
} from "../types";
import { Http } from "./http";

export function createApi(http: Http) {
  return {
    auth: {
      login: (email: string, password: string) =>
        http.post<{ token: string; user: User }>("/auth/login", { email, password }),
      register: (name: string, email: string, password: string) =>
        http.post<User>("/auth/register", { name, email, password }),
      forgotPassword: (email: string) => http.post("/auth/forgot-password", { email }),
      resetPassword: (token: string, password: string) =>
        http.post("/auth/reset-password", { token, password }),
      verifyEmail: (token: string) => http.post("/auth/verify-email", { token }),
      google: (idToken: string) =>
        http.post<{ token: string; user?: User }>("/auth/google", { idToken }),
      logout: () => http.post("/auth/logout"),
    },

    tracks: {
      search: (q: string) => http.get<TrackSearchResult[]>(`/tracks/search?q=${encodeURIComponent(q)}`),
    },

    playlists: {
      mine: () => http.get<PlaylistSummary[]>("/users/playlists"),
      get: (id: string) => http.get<PlaylistDetail>(`/playlists/${id}`),
      create: (title: string, isPublic: boolean) =>
        http.post<PlaylistSummary>("/playlists", { title, isPublic }),
      update: (id: string, title: string, isPublic: boolean) =>
        http.put<PlaylistSummary>(`/playlists/${id}`, { title, isPublic }),
      remove: (id: string) => http.del(`/playlists/${id}`),

      addTrack: (id: string, track: TrackSearchResult) =>
        http.post<PlaylistItem>(`/playlists/${id}/items`, track),
      // Attention : le back-end attend l'id du MORCEAU (track.id), pas celui de la ligne.
      removeTrack: (id: string, trackId: string) =>
        http.del(`/playlists/${id}/tracks/${trackId}`),

      // POST bascule le vote : voter à nouveau pour la même ligne le retire.
      vote: (id: string, itemId: string) =>
        http.post<{ items: PlaylistItem[] }>(`/playlists/${id}/items/${itemId}/vote`),

      members: (id: string) => http.get<MembersResponse>(`/playlists/${id}/members`),
      addMember: (id: string, email: string, role: "COLLABORATOR" | "VOTER") =>
        http.post(`/playlists/${id}/members`, { email, role }),
      removeMember: (id: string, userId: string) =>
        http.del(`/playlists/${id}/members/${userId}`),
    },
  };
}

export type Api = ReturnType<typeof createApi>;
