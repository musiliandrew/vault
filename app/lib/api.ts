"use client";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "/api/v1").replace(
  /\/$/,
  ""
);

const ACTOR_STORAGE_KEY = "vault_active_actor";
const TOKEN_STORAGE_KEY = "vault_session_token";

export function getActiveActorHandle(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(ACTOR_STORAGE_KEY) || "";
}

export function getSessionToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAuthSession(handle: string, token?: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ACTOR_STORAGE_KEY, handle);
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  }
  window.dispatchEvent(
    new CustomEvent("vault-actor-changed", { detail: handle })
  );
}

export function setActiveActorHandle(handle: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ACTOR_STORAGE_KEY, handle);
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  window.dispatchEvent(
    new CustomEvent("vault-actor-changed", { detail: handle })
  );
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  window.localStorage.removeItem(ACTOR_STORAGE_KEY);
}

export async function vaultFetch<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const actor = getActiveActorHandle();
  const token = getSessionToken();
  const cleanEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  const url = `${API_BASE}${cleanEndpoint}`;

  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (actor) {
    headers.set("X-Vault-User", actor);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    cache: "no-store",
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (
      res.status === 401 &&
      typeof window !== "undefined" &&
      window.location.pathname.startsWith("/dashboard")
    ) {
      clearAuthSession();
      window.location.href = "/login";
    }
    throw new Error(data.error || data.detail || `API error (${res.status})`);
  }
  return data as T;
}
