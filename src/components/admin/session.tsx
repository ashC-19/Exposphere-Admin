"use client";

import { createContext, useContext } from "react";

export type AdminRole = "ADMIN" | "STAFF";

/** The signed-in staff member, from GET /auth/me (4.1). */
export type CurrentUser = {
  id: number;
  email: string;
  displayName: string;
  role: AdminRole;
  mustChangePassword: boolean;
};

export const SessionContext = createContext<CurrentUser | null>(null);

/** The signed-in user. Only inside AdminShell, which renders children only once the session is confirmed. */
export function useCurrentUser(): CurrentUser {
  const user = useContext(SessionContext);
  if (!user) throw new Error("useCurrentUser outside AdminShell");
  return user;
}
