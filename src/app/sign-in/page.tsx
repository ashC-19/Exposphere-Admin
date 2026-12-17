import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInForm } from "@/components/admin/SignInForm";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <main id="main" className="flex flex-1 items-center justify-center bg-ivory px-6 py-12">
      <div className="w-full max-w-md rounded-feature border border-slate/30 bg-white p-8">
        <p className="font-heading text-h4 font-extrabold text-midnight">
          ExpoSphere <span className="font-semibold text-slate-on-light">Admin</span>
        </p>
        <h1 className="mt-4 mb-6 font-heading text-h3 font-bold text-midnight">Sign in</h1>
        <Suspense>
          <SignInForm />
        </Suspense>
      </div>
    </main>
  );
}
