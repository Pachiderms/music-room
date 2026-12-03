// Droits affichés dans l'interface. Le back-end reste seul juge : ces fonctions ne servent
// qu'à masquer les boutons inutiles. Mêmes règles que PlaylistService (backend).

import { Role } from "../types";

export function canView(role: Role | null, isPublic: boolean): boolean {
  return isPublic || role !== null;
}

export function canEdit(role: Role | null, isPublic: boolean): boolean {
  if (role === "OWNER" || role === "COLLABORATOR") return true;
  if (role === "VOTER") return false;
  return isPublic; // visiteur d'une playlist publique
}

export function canVote(role: Role | null, isPublic: boolean): boolean {
  return isPublic || role !== null;
}

export function canManageMembers(role: Role | null): boolean {
  return role === "OWNER";
}

export const ROLE_LABEL: Record<Role, string> = {
  OWNER: "OWNER",
  COLLABORATOR: "EDITOR",
  VOTER: "VOTER",
};
