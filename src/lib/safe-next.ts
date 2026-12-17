/**
 * The page to return to after sign-in (?next=). Only a path on this site is accepted, never another site
 * ("//host", "/\host", "https://…") and never the sign-in page itself; anything else gives null.
 */
export function safeNext(value: string | null | undefined): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return null;
  // Control characters (header injection, odd parsing) are never part of a real admin path.
  if (/[\u0000-\u001f\u007f]/.test(value)) return null;
  const parsed = new URL(value, "http://admin.invalid");
  if (parsed.origin !== "http://admin.invalid") return null;
  if (parsed.pathname === "/sign-in" || parsed.pathname.startsWith("/sign-in/")) return null;
  return value;
}
