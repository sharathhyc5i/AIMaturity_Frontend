import { resetIntro } from "./intro";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { API_BASE, apiUrl } from "./apiBase";
import { DEFAULT_ALLOWED_RULES, isEmailAllowedByPatterns } from "./authConfig";

/**
 * Who is signed in. There is no sign-in page; the API says which mode it runs in
 * (GET /api/auth/config) and the role (admin or user) always comes from /api/auth/me:
 *  - "local":     no sign-in. The API treats every request as LOCAL_USER_EMAIL.
 *  - "microsoft": Microsoft SSO through Azure App Service Authentication. The user's
 *                 email and name come from /.auth/me; if nobody is signed in the app
 *                 goes straight to Microsoft. The session is a cookie, so API calls
 *                 need no extra header.
 *  - "dev":       "Authorization: Dev <email>" from session storage (tests only).
 */
export interface AuthConfig {
  mode: "local" | "microsoft" | "dev";
  me_url: string;
  login_url: string;
  logout_url: string;
  ready: boolean;
  allowed_domains: string[];
}
export interface Me {
  email: string;
  name: string;
  role: "admin" | "user";
}
type Status =
  | "loading"
  | "redirecting"
  | "signedOut"
  | "signedIn"
  | "denied"
  | "error";

const DEV_KEY = "retail-ai:dev-email";
let config: AuthConfig | null = null;
let devEmail: string | null = null;
/** The Microsoft user from /.auth/me: the header shows this name and email. */
let ssoUser: { email: string; name: string } | null = null;

function readDev(): string | null {
  try {
    return sessionStorage.getItem(DEV_KEY);
  } catch {
    return null;
  }
}
function writeDev(v: string | null) {
  try {
    if (v) sessionStorage.setItem(DEV_KEY, v);
    else sessionStorage.removeItem(DEV_KEY);
  } catch {
    /* storage blocked */
  }
}

/** Extra headers for API calls. With Microsoft SSO the App Service cookie does the work. */
export async function authHeader(): Promise<Record<string, string>> {
  if (config?.mode === "dev") {
    const email = devEmail ?? readDev();
    return email ? { Authorization: `Dev ${email}` } : {};
  }
  return {};
}

/** Read the signed-in Microsoft user from App Service (/.auth/me). */
async function readAuthMe(
  url: string,
): Promise<{ email: string; name: string } | null> {
  const res = await fetch(apiUrl(url), {
    credentials: "include",
    headers: { Accept: "application/json" },
  });
  if (res.status === 401 || res.status === 404) return null;
  if (!res.ok) throw new Error(`/.auth/me answered ${res.status}`);
  const body = (await res.json()) as {
    user_id?: string;
    user_claims?: { typ: string; val: string }[];
  }[];
  const p = body?.[0];
  if (!p) return null;
  const claim = (...typs: string[]) =>
    typs
      .map((t) => p.user_claims?.find((c) => c.typ === t)?.val)
      .find(Boolean) ?? "";
  const email =
    claim(
      "preferred_username",
      "email",
      "upn",
      "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress",
    ) ||
    p.user_id ||
    "";
  const name = claim(
    "name",
    "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name",
    "name_claim",
    "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/givenname",
  );
  return { email: email.toLowerCase().trim(), name: name.trim() };
}

/** App Service sign-in in front of the whole API (unauthenticated requests get 401). */
const MICROSOFT_CONFIG: AuthConfig = {
  mode: "microsoft",
  me_url: "/.auth/me",
  login_url: "/.auth/login/aad",
  logout_url: "/.auth/logout",
  ready: true,
  allowed_domains: [],
};

// Remember when we last sent the browser to Microsoft, so a sign-in that does not stick
// (e.g. the browser blocks the API's cookie) shows an error instead of looping forever
const SSO_KEY = "retail-ai:sso-redirect-at";
function markRedirect(at: number | null) {
  try {
    if (at) sessionStorage.setItem(SSO_KEY, String(at));
    else sessionStorage.removeItem(SSO_KEY);
  } catch {
    /* storage blocked */
  }
}
function justRedirected(): boolean {
  try {
    const at = Number(sessionStorage.getItem(SSO_KEY) || 0);
    return at > 0 && Date.now() - at < 2 * 60 * 1000;
  } catch {
    return false;
  }
}
const SIGN_IN_DID_NOT_STICK =
  "You signed in with Microsoft, but the browser did not keep the sign-in for the API. " +
  "Allow third-party cookies for azurewebsites.net (or use the same site for the app and the API), then try again";

/**
 * Where Microsoft sign-in should come back to, as a path on the API's site. When the app and the
 * API are on different sites, App Service will not send people to the app's address directly
 * (it stops on its "/.auth/login/done" page), so sign-in returns to the API's /api/auth/return,
 * which forwards to the app.
 */
function afterSignIn(appUrl: string): string {
  return API_BASE ? `/api/auth/return?to=${encodeURIComponent(appUrl)}` : appUrl;
}

function toMicrosoft() {
  if (!config) return;
  markRedirect(Date.now());
  // Come back to this page afterwards
  const back =
    (API_BASE ? window.location.origin : "") +
    window.location.pathname +
    window.location.search;
  window.location.assign(
    `${apiUrl(config.login_url)}?post_login_redirect_uri=${encodeURIComponent(afterSignIn(back))}`,
  );
}

interface AuthState {
  status: Status;
  me: Me | null;
  config: AuthConfig | null;
  error: string | null;
  isAdmin: boolean;
  signIn: () => void;
  signOut: () => Promise<void>;
}
const Ctx = createContext<AuthState | null>(null);

async function fetchMe(): Promise<Me> {
  const res = await fetch(apiUrl("/api/auth/me"), {
    headers: await authHeader(),
    credentials: "include",
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok)
    throw Object.assign(new Error(body?.detail ?? `${res.status}`), {
      status: res.status,
    });
  return body as Me;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cfg, setCfg] = useState<AuthConfig | null>(null);

  const load = useCallback(async () => {
    try {
      const m = await fetchMe();
      // Microsoft sign-in: show the person's own name and email; the role still comes from the API
      setMe(
        ssoUser
          ? {
              ...m,
              email: ssoUser.email || m.email,
              name:
                ssoUser.name || m.name || (ssoUser.email || m.email).split("@")[0],
            }
          : m,
      );
      setError(null);
      markRedirect(null);
      setStatus("signedIn");
    } catch (e) {
      const st = (e as { status?: number }).status;
      setMe(null);
      setError(e instanceof Error ? e.message : String(e));
      setStatus(st === 403 ? "denied" : st === 401 ? "signedOut" : "error");
    }
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        let res: Response;
        try {
          res = await fetch(apiUrl("/api/auth/config"), {
            credentials: "include",
          });
        } catch (err) {
          // On another site, the API's sign-in can answer "go to Microsoft" (a redirect), which
          // the browser blocks inside a fetch. Treat that as "not signed in" and go to Microsoft;
          // if we have only just come back from there, the API is really down: show the error.
          if (!API_BASE || justRedirected()) throw err;
          config = MICROSOFT_CONFIG;
          setCfg(config);
          setStatus("redirecting");
          toMicrosoft();
          return;
        }
        if (!alive) return;
        // 401 here means App Service sign-in guards the whole API and nobody is signed in yet:
        // go straight to Microsoft (no intro, no error screen)
        if (res.status === 401) {
          config = MICROSOFT_CONFIG;
          setCfg(config);
          if (justRedirected()) throw new Error(SIGN_IN_DID_NOT_STICK);
          setStatus("redirecting");
          toMicrosoft();
          return;
        }
        if (!res.ok) throw new Error(`The API answered ${res.status}`);
        config = (await res.json()) as AuthConfig;
        if (!alive) return;
        setCfg(config);
        if (config.mode === "microsoft") {
          if (!config.ready)
            throw new Error(
              "Microsoft sign-in is not switched on for this app yet (App Service Authentication)",
            );
          const who = await readAuthMe(config.me_url);
          if (!alive) return;
          // Nobody signed in (or no email claim): go straight to Microsoft, then come back to this page
          const email = (who?.email ?? "").toLowerCase().trim();
          if (!email) {
            if (justRedirected()) throw new Error(SIGN_IN_DID_NOT_STICK);
            setStatus("redirecting");
            toMicrosoft();
            return;
          }
          // Only the listed people (and admins) get in
          if (!isEmailAllowedByPatterns(email, DEFAULT_ALLOWED_RULES)) {
            setMe(null);
            setError(`ACCESS DENIED: "${email}" is not authorized.`);
            setStatus("denied");
            return;
          }
          ssoUser = { email, name: who?.name ?? "" };
        } else if (config.mode === "dev") {
          devEmail = readDev();
          if (!devEmail) {
            setStatus("signedOut");
            return;
          }
        }
        await load();
      } catch (e) {
        if (!alive) return;
        setError(e instanceof Error ? e.message : String(e));
        setStatus("error");
      }
    })();
    const onExpired = () => {
      // Microsoft session ended: go straight back through Microsoft sign-in
      if (config?.mode === "microsoft") {
        if (justRedirected()) {
          setMe(null);
          setError(SIGN_IN_DID_NOT_STICK);
          setStatus("error");
          return;
        }
        setStatus("redirecting");
        toMicrosoft();
        return;
      }
      setStatus("signedOut");
      setMe(null);
    };
    window.addEventListener("auth:expired", onExpired);
    return () => {
      alive = false;
      window.removeEventListener("auth:expired", onExpired);
    };
  }, [load]);

  const signIn = useCallback(() => {
    if (config?.mode === "microsoft") toMicrosoft();
  }, []);

  // Sign out and start again from the intro screen
  const signOut = useCallback(async () => {
    resetIntro();
    if (config?.mode === "microsoft") {
      // App Service ends the session, then goes straight to Microsoft sign-in (with the account
      // picker), which brings the person back to this app's start page. The logout redirect is a
      // path on the API's own site, which App Service always allows, so nobody lands on the API.
      markRedirect(null);
      const start = `${window.location.origin}/`;
      const signInAgain = `${config.login_url}?prompt=select_account&post_login_redirect_uri=${encodeURIComponent(afterSignIn(start))}`;
      window.location.assign(
        `${apiUrl(config.logout_url)}?post_logout_redirect_uri=${encodeURIComponent(signInAgain)}`,
      );
      return;
    }
    if (config?.mode === "dev") {
      devEmail = null;
      writeDev(null);
    }
    // Local mode has no session to end: reload from the start page (intro, then the app)
    window.location.assign("/");
  }, []);

  return (
    <Ctx.Provider
      value={{
        status,
        me,
        config: cfg,
        error,
        isAdmin: me?.role === "admin",
        signIn,
        signOut,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside AuthProvider");
  return v;
}
