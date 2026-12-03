import { User } from "../types";

type Props = {
  onSuccess: (token: string, user?: User) => void;
  onError: (message: string) => void;
  link?: { label: string; exchange: (idToken: string) => Promise<unknown> };
};

// Pas de connexion Google sur le web pour l'instant (voir docs/avancement.md).
export function GoogleLoginButton(_props: Props) {
  return null;
}
