// Formes des données renvoyées par le back-end (voir backend/src/services).

export type Role = "OWNER" | "COLLABORATOR" | "VOTER";

export interface User {
  id: string;
  email: string;
  name: string;
  emailVerified?: boolean;
}

// Morceau tel que le back-end le stocke (copie des métadonnées Deezer).
export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string | null;
  duration: number; // secondes
  provider: string;
  providerId: string;
  url: string; // page du morceau chez le fournisseur (Deezer)
  coverImageUrl: string | null;
  // Extrait audio jouable (URL https). Absent ou null tant que le back-end ne le fournit pas :
  // voir docs/frontend-backend-contracts.md, contrat « previewUrl ».
  previewUrl?: string | null;
}

// Résultat de recherche : un morceau pas encore enregistré en base (pas d'id).
export type TrackSearchResult = Omit<Track, "id">;

export interface Vote {
  userId: string;
}

// Une ligne de playlist : un morceau, sa position (classement par votes) et ses votes.
export interface PlaylistItem {
  id: string;
  position: number;
  addedById?: string;
  track: Track;
  votes: Vote[];
}

// Restriction de vote d'un événement. PROPOSÉ, absent du back-end actuel : les champs
// ci-dessous sont donc facultatifs (voir docs/frontend-backend-contracts.md, « events »).
export type VoteLicense = "EVERYONE" | "INVITED" | "GEO_TIME";

export interface EventFields {
  type?: "PLAYLIST" | "EVENT";
  license?: VoteLicense;
  startsAt?: string | null; // ISO 8601
  endsAt?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  radiusMeters?: number | null;
}

// Ligne de la liste « mes playlists ».
export interface PlaylistSummary extends EventFields {
  id: string;
  title: string;
  isPublic: boolean;
  createdAt: string;
}

export interface PlaylistDetail extends EventFields {
  id: string;
  title: string;
  isPublic: boolean;
  ownerId: string;
  createdAt: string;
  role: Role | null; // rôle de l'utilisateur ; null = simple visiteur d'une playlist publique
  items: PlaylistItem[];
}

export interface MemberUser {
  id: string;
  name: string;
  email: string;
}

export interface Member {
  id: string;
  role: "COLLABORATOR" | "VOTER";
  joinedAt: string;
  user: MemberUser;
}

export interface MembersResponse {
  owner: MemberUser;
  members: Member[];
}

// ---- Profil et amis : PROPOSÉS, absents du back-end actuel ----

// Trois zones d'information selon qui peut les lire, plus les goûts musicaux.
export interface ProfileData {
  publicInfo: string; // lisible par tous
  friendsInfo: string; // lisible par les amis
  privateInfo: string; // lisible par soi seul
  musicPreferences: string[]; // genres
}

export interface Friend {
  id: string;
  name: string;
  email: string;
}

export interface FriendRequest {
  id: string;
  from: Friend;
  to: Friend;
}

export interface FriendsResponse {
  friends: Friend[];
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
}

export interface PublicPage {
  items: PlaylistSummary[];
  nextCursor: string | null;
}
