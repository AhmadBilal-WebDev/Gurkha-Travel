import "server-only";

import { decryptMapsKey } from "./decrypt-maps-key";

const CACHE_SKEW_SECONDS = 60;

let cached = {
  key: "",
  expiresAt: 0,
  inflight: null,
};

function getMapsEndpoint() {

  const apiBase = process.env.NEXT_PUBLIC_API_URL;
  if (apiBase) return `${apiBase}/api/google-maps/frontend-key`;

  return "";
}

function getFallbackMapsKey() {
  const key = process.env.GOOGLE_MAPS_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";
  return typeof key === "string" ? key.trim() : "";
}

async function fetchAndDecryptMapsKey() {
  const endpoint = getMapsEndpoint();
  if (!endpoint) {
    throw new Error("LARAVEL_MAPS_ENDPOINT / NEXT_PUBLIC_API_URL is not configured");
  }

  const response = await fetch(endpoint, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Laravel Maps key request failed (${response.status})`);
  }

  const body = await response.json();
  if (body?.status !== "success" || !body?.data) {
    throw new Error("Laravel returned an invalid Maps key response");
  }

  return decryptMapsKey(body.data);
}

/**
 * Server-side Google Maps API key (fetched encrypted from Laravel, decrypted once, cached).
 * Prefer this over NEXT_PUBLIC_GOOGLE_MAPS_API_KEY everywhere on the server.
 */
export async function getGoogleMapsApiKey() {
  const now = Math.floor(Date.now() / 1000);

  if (cached.key && cached.expiresAt > now + CACHE_SKEW_SECONDS) {
    return cached.key;
  }

  if (cached.inflight) {
    return cached.inflight.then((result) => result.key);
  }

  cached.inflight = fetchAndDecryptMapsKey()
    .catch((error) => {
      const fallback = getFallbackMapsKey();
      if (!fallback) throw error;
      return {
        key: fallback,
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
      };
    })
    .then((result) => {
      cached = {
        key: result.key,
        expiresAt: result.expiresAt,
        inflight: null,
      };
      return result;
    })
    .catch((error) => {
      cached.inflight = null;
      throw error;
    });

  const result = await cached.inflight;
  return result.key;
}
