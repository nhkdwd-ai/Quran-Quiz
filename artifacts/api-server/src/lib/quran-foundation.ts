import { QuranClient, Language } from "@quranjs/api";

/**
 * Quran Foundation Content API client.
 * Requires QURAN_CLIENT_ID and QURAN_CLIENT_SECRET environment variables.
 * Falls back gracefully when credentials are not set.
 */

let _client: QuranClient | null = null;

export function getQFClient(): QuranClient | null {
  const clientId = process.env["QURAN_CLIENT_ID"];
  const clientSecret = process.env["QURAN_CLIENT_SECRET"];
  if (!clientId || !clientSecret) return null;
  if (!_client) {
    _client = new QuranClient({
      clientId,
      clientSecret,
      defaults: { language: Language.ENGLISH },
    });
  }
  return _client;
}

export function hasQFCredentials(): boolean {
  return !!(process.env["QURAN_CLIENT_ID"] && process.env["QURAN_CLIENT_SECRET"]);
}

// ── OAuth2 / User API config ─────────────────────────────────────────────────
// Set QURAN_ENV=prelive to use pre-live environment, defaults to production
const IS_PRELIVE = process.env["QURAN_ENV"] === "prelive";

export const QF_AUTH_URL = IS_PRELIVE
  ? "https://prelive-oauth2.quran.foundation/oauth2/auth"
  : "https://oauth2.quran.foundation/oauth2/auth";
export const QF_TOKEN_URL = IS_PRELIVE
  ? "https://prelive-oauth2.quran.foundation/oauth2/token"
  : "https://oauth2.quran.foundation/oauth2/token";
export const QF_USERINFO_URL = IS_PRELIVE
  ? "https://prelive-oauth2.quran.foundation/userinfo"
  : "https://oauth2.quran.foundation/userinfo";
export const QF_USER_API_URL =
  process.env["QURAN_USER_API_URL"] ??
  (IS_PRELIVE ? "https://apis-prelive.quran.foundation" : "https://apis.quran.foundation");

// Scopes needed for the user features we use
// offline_access = refresh tokens, streak/reading_session/activity_day for progress tracking
export const QF_SCOPES = [
  "openid",
  "offline_access",
  "profile",
  "email",
  "user",
  "reading_session",
  "streak",
  "activity_day",
].join(" ");
