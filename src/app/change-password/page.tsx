import type { Metadata } from "next";
import { Suspense } from "react";
import { ChangePasswordForm } from "@/components/admin/ChangePasswordForm";

export const metadata: Metadata = { title: "Change password" };

export default function ChangePasswordPage() {
  return (
    <main id="main" className="flex flex-1 items-center justify-center bg-ivory px-6 py-12">
      <div className="w-full max-w-md rounded-feature border border-slate/30 bg-white p-8">
        <h1 className="mb-6 font-heading text-h3 font-bold text-midnight">Change your password</h1>
        <Suspense>
          <ChangePasswordForm />
        </Suspense>
      </div>
    </main>
  );
}
