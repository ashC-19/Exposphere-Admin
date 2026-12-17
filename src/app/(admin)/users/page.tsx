import type { Metadata } from "next";
import { RequireRole } from "@/components/admin/RequireRole";
import { UsersView } from "@/components/admin/UsersView";

export const metadata: Metadata = { title: "Users" };

export default function UsersPage() {
  return (
    <RequireRole role="ADMIN">
      <UsersView />
    </RequireRole>
  );
}
