import { Suspense } from "react";
import { AdminShell } from "@/components/admin/AdminShell";

/** Every signed-in page: the shell checks the session with the backend before anything private is shown. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
