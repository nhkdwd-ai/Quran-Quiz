import { Router, type IRouter } from "express";
import { generateCodeVerifier, generateCodeChallenge, generateState } from "../lib/pkce";
import {
  QF_AUTH_URL,
  QF_TOKEN_URL,
  QF_USERINFO_URL,
  QF_SCOPES,
} from "../lib/quran-foundation";
import { logger } from "../lib/logger";

const router: IRouter = Router();

const CLIENT_ID = process.env["QURAN_CLIENT_ID"] ?? "";
const CLIENT_SECRET = process.env["QURAN_CLIENT_SECRET"] ?? "";
const APP_BASE_URL =
  process.env["APP_BASE_URL"] ??
  (process.env["REPLIT_DEV_DOMAIN"]
    ? `https://${process.env["REPLIT_DEV_DOMAIN"]}`
    : `http://localhost:${process.env["PORT"]}`);

const REDIRECT_URI = `${APP_BASE_URL}/api/auth/callback`;

/** Start OAuth2 PKCE login flow */
router.get("/auth/login", (req, res): void => {
  if (!CLIENT_ID) {
    res.status(503).json({ error: "Quran Foundation API credentials not configured" });
    return;
  }

  const codeVerifier = generateCodeVerifier();
  const codeChallenge = generateCodeChallenge(codeVerifier);
  const state = generateState();

  (req.session as any).oauthCodeVerifier = codeVerifier;
  (req.session as any).oauthState = state;

  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    response_type: "code",
    scope: QF_SCOPES,
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
  });

  const authUrl = `${QF_AUTH_URL}?${params.toString()}`;

  // Save session before redirecting so PKCE state is persisted
  req.session.save((err) => {
    if (err) {
      logger.error({ err }, "Session save failed before OAuth2 redirect");
      res.status(500).json({ error: "Session error" });
      return;
    }
    res.redirect(authUrl);
  });
});

/** OAuth2 callback — exchange code for tokens */
router.get("/auth/callback", async (req, res): Promise<void> => {
  const { code, state, error } = req.query as Record<string, string>;

  if (error) {
    logger.warn({ error }, "OAuth2 error from Quran Foundation");
    res.redirect("/?auth_error=" + encodeURIComponent(error));
    return;
  }

  const sessionState = (req.session as any).oauthState;
  const codeVerifier = (req.session as any).oauthCodeVerifier;

  if (!state || state !== sessionState) {
    res.status(400).json({ error: "State mismatch — possible CSRF" });
    return;
  }

  if (!code || !codeVerifier) {
    res.status(400).json({ error: "Missing code or verifier" });
    return;
  }

  try {
    // Exchange code for tokens
    const tokenRes = await fetch(QF_TOKEN_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: "Basic " + Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64"),
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: REDIRECT_URI,
        code_verifier: codeVerifier,
      }).toString(),
    });

    if (!tokenRes.ok) {
      const body = await tokenRes.text();
      logger.error({ status: tokenRes.status, body }, "Token exchange failed");
      res.redirect("/?auth_error=token_exchange_failed");
      return;
    }

    const tokens = await tokenRes.json();

    // Fetch user info
    const userRes = await fetch(QF_USERINFO_URL, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    const userInfo = userRes.ok ? await userRes.json() : {};

    // Store in session
    (req.session as any).qfAccessToken = tokens.access_token;
    (req.session as any).qfRefreshToken = tokens.refresh_token;
    (req.session as any).qfUser = {
      sub: userInfo.sub,
      name: userInfo.name,
      email: userInfo.email,
      picture: userInfo.picture,
    };

    // Clean up PKCE session values
    delete (req.session as any).oauthCodeVerifier;
    delete (req.session as any).oauthState;

    // Explicitly save session before redirecting — express-session may not
    // flush writes in time when a redirect immediately follows.
    req.session.save((saveErr) => {
      if (saveErr) {
        logger.error({ saveErr }, "Session save failed after OAuth2 callback");
        res.redirect("/?auth_error=session_save_failed");
        return;
      }
      res.redirect("/?auth_success=1");
    });
  } catch (err) {
    logger.error({ err }, "OAuth2 callback error");
    res.redirect("/?auth_error=unexpected");
  }
});

/** Return current logged-in user (or null) */
router.get("/auth/me", (req, res): void => {
  const user = (req.session as any).qfUser ?? null;
  const hasCredentials = !!CLIENT_ID;
  res.json({ user, hasCredentials });
});

/** Logout — destroy session */
router.post("/auth/logout", (req, res): void => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});

export default router;
