import "server-only";

import { getProfile } from "@/lib/auth/dal";

/** ¿Quien llama es superadmin? Fuera de "use server" para no exponerla como acción. */
export async function isSuperadmin(): Promise<boolean> {
  const profile = await getProfile();
  return profile?.role === "superadmin";
}
