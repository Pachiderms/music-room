// Toutes les routes du back-end utilisées par l'application, une fonction par route.
// Les écrans n'écrivent jamais d'URL : ils appellent ces fonctions.

import {
  EventFields,
  FriendsResponse,
  MembersResponse,
  ProfileData,
  PublicPage,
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
      // PROPOSÉ : rattache un compte Google au compte connecté (jeton Google, session Music Room).
      linkGoogle: (idToken: string) => http.post("/auth/google/link", { idToken }),
      logout: () => http.post("/auth/logout"),
    },

    // PROPOSÉS, absents du back-end actuel (drapeaux « profile » et « friends »).
    profile: {
      get: () => http.get<ProfileData>("/users/me/profile"),
      save: (data: ProfileData) => http.put<ProfileData>("/users/me/profile", data),
    },
    friends: {
      list: () => http.get<FriendsResponse>("/friends"),
      request: (email: string) => http.post("/friends/requests", { email }),
      accept: (requestId: string) => http.post(`/friends/requests/${requestId}/accept`),
      decline: (requestId: string) => http.del(`/friends/requests/${requestId}`),
      remove: (userId: string) => http.del(`/friends/${userId}`),
    },

    tracks: {
      search: (q: string) => http.get<TrackSearchResult[]>(`/tracks/search?q=${encodeURIComponent(q)}`),
    },

    playlists: {
      mine: () => http.get<PlaylistSummary[]>("/users/playlists"),
      get: (id: string) => http.get<PlaylistDetail>(`/playlists/${id}`),
      // `event` : champs d'événement PROPOSÉS (drapeau « events ») ; absents = playlist ordinaire.
      create: (title: string, isPublic: boolean, event?: EventFields) =>
        http.post<PlaylistSummary>("/playlists", { title, isPublic, ...event }),
      // PROPOSÉ (drapeau « discovery ») : playlists publiques, paginées par curseur.
      discover: (cursor?: string | null) =>
        http.get<PublicPage>(`/playlists/discover${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`),
      update: (id: string, title: string, isPublic: boolean) =>
        http.put<PlaylistSummary>(`/playlists/${id}`, { title, isPublic }),
      remove: (id: string) => http.del(`/playlists/${id}`),

      addTrack: (id: string, track: TrackSearchResult) =>
        http.post<PlaylistItem>(`/playlists/${id}/items`, track),
      // Attention : le back-end attend l'id du MORCEAU (track.id), pas celui de la ligne.
      removeTrack: (id: string, trackId: string) =>
        http.del(`/playlists/${id}/tracks/${trackId}`),

      // POST bascule le vote : voter à nouveau pour la même ligne le retire.
      // `where` : position du téléphone, seulement pour un événement à restriction géographique.
      vote: (id: string, itemId: string, where?: { latitude: number; longitude: number }) =>
        http.post<{ items: PlaylistItem[] }>(`/playlists/${id}/items/${itemId}/vote`, where),

      // PROPOSÉ, absent du back-end (voir docs/frontend-backend-contracts.md) : à n'appeler
      // que si le drapeau « reorder » est allumé. position : 1 = en tête.
      moveItem: (id: string, itemId: string, position: number) =>
        http.patch<{ items: PlaylistItem[] }>(`/playlists/${id}/items/${itemId}/position`, { position }),

      members: (id: string) => http.get<MembersResponse>(`/playlists/${id}/members`),
      addMember: (id: string, email: string, role: "COLLABORATOR" | "VOTER") =>
        http.post(`/playlists/${id}/members`, { email, role }),
      removeMember: (id: string, userId: string) =>
        http.del(`/playlists/${id}/members/${userId}`),
    },
  };
}

export type Api = ReturnType<typeof createApi>;
