/**
 * "Remember me" on the dashboard. The sign-in cookie always lasts, so for a
 * sign-in without "Remember me" a second cookie marks the open browser. It
 * disappears when the browser closes and the proxy then asks to sign in again.
 */
export const BROWSER_SESSION_COOKIE = "achieverplus-browser-session";
const idKey = (role: "admin" | "administrator") => `achieverplus-remembered-id-${role}`;

export function rememberedId(role: "admin" | "administrator"): string {
  try { return localStorage.getItem(idKey(role)) ?? ""; } catch { return ""; }
}
export function saveRememberedId(role: "admin" | "administrator", id: string | null) {
  try {
    if (id) localStorage.setItem(idKey(role), id);
    else localStorage.removeItem(idKey(role));
  } catch { /* storage can be blocked; signing in still works */ }
}
export function markBrowserSession() {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${BROWSER_SESSION_COOKIE}=1; Path=/; SameSite=Lax${secure}`;
}
