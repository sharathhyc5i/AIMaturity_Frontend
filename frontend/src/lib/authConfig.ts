import { LogLevel, type Configuration } from "@azure/msal-browser";

export const msalConfig: Configuration = {
  auth: {
    clientId: "2ecae5c0-4c14-4d29-9bfe-ec882f46b06a",
    authority: `https://login.microsoftonline.com/${import.meta.env.VITE_AZURE_TENANT_ID || "common"}`,
    redirectUri:
      import.meta.env.VITE_AZURE_REDIRECT_URI || window.location.origin,
  },
  cache: {
    cacheLocation: "sessionStorage",
  },
  system: {
    loggerOptions: {
      loggerCallback: (level, message, containsPii) => {
        if (containsPii) return;
        switch (level) {
          case LogLevel.Error:
            console.error(message);
            return;
          case LogLevel.Info:
            console.info(message);
            return;
          case LogLevel.Verbose:
            console.debug(message);
            return;
          case LogLevel.Warning:
            console.warn(message);
            return;
          default:
            return;
        }
      },
    },
  },
};

export const loginRequest = {
  scopes: ["User.Read"],
};

/** Anyone whose SSO email ends in one of these domains may use the app. Keep in step with ALWAYS_ALLOWED_DOMAINS in backend/app/config.py. */
export const ALLOWED_DOMAINS: string[] = ["microsoft.com"];

/** People outside those domains who may also use the app. Keep in step with DEFAULT_ALLOWED_EMAILS in backend/app/config.py. */
export const ALLOWED_EMAILS: string[] = [
  "danielw@synaxiscorp.com",
  "tanyak@synaxiscorp.com",
];

/** Any @microsoft.com account, plus the listed people (and the admins below). */
export const DEFAULT_ALLOWED_RULES: string[] = [
  ...ALLOWED_DOMAINS.map((d) => `@${d}`),
  ...ALLOWED_EMAILS,
];

export const isAllowedDomain = (email: string): boolean => {
  const domain = (email || "").toLowerCase().trim().split("@")[1] || "";
  return ALLOWED_DOMAINS.some((d) => d.toLowerCase() === domain);
};

export const ADMIN_EMAILS: string[] = [
  "sharath.hy@course5i.com",
  "sharath.hy@c5i.ai",
];

export const isAdminEmail = (email: string): boolean =>
  ADMIN_EMAILS.map((e) => e.toLowerCase().trim()).includes(
    (email || "").toLowerCase().trim(),
  );

export const isEmailAllowedByPatterns = (
  email: string,
  rules: string[],
): boolean => {
  if (!email) return false;
  const targetEmail = email.toLowerCase().trim();

  if (ADMIN_EMAILS.map((e) => e.toLowerCase().trim()).includes(targetEmail)) return true;
  if (isAllowedDomain(targetEmail)) return true;
  if (ALLOWED_EMAILS.map((e) => e.toLowerCase().trim()).includes(targetEmail)) return true;

  const domain = targetEmail.split("@")[1] || "";

  return rules.some((rule) => {
    let pattern = (rule || "").toLowerCase().trim();
    if (!pattern) return false;
    if (pattern === targetEmail) return true;
    if (pattern.startsWith("@")) pattern = pattern.substring(1);
    if (pattern === domain) return true;
    try {
      const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&");
      return new RegExp("^" + escaped.replace(/\*/g, ".*") + "$").test(targetEmail);
    } catch {
      return false;
    }
  });
};
