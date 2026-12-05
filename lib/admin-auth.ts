import { env } from "cloudflare:workers";
import { headers } from "next/headers";
import { chatGPTSignInPath, chatGPTSignOutPath, getChatGPTUser } from "@/app/chatgpt-auth";
import { verifyAccessJwt, type Jwk } from "./access-jwt";

// Two ways to run the site:
// - On ChatGPT Sites (default): the host signs people in with ChatGPT and passes their email in headers.
// - Self-hosted on Cloudflare (AUTH_MODE=cloudflare-access): Cloudflare Access guards /admin and /api/admin and
//   passes a signed JWT. In this mode the ChatGPT headers are ignored, because anyone could forge them.
export const accessMode = () => env.AUTH_MODE === "cloudflare-access";

let certs: { keys: Jwk[]; at: number; team: string } | undefined;
async function accessKeys(team: string, refresh = false) {
  if (!refresh && certs && certs.team === team && Date.now() - certs.at < 3_600_000) return certs.keys;
  try {
    const res = await fetch(`https://${team}/cdn-cgi/access/certs`);
    if (!res.ok) return certs?.keys ?? [];
    const body = await res.json() as { keys?: Jwk[] };
    certs = { keys: body.keys ?? [], at: Date.now(), team };
    return certs.keys;
  } catch {
    // Can't reach Access right now: treat as signed out rather than failing the page.
    return certs?.keys ?? [];
  }
}

async function accessEmail() {
  const team = env.CF_ACCESS_TEAM_DOMAIN?.trim();
  const aud = env.CF_ACCESS_AUD?.trim();
  if (!team || !aud) return null;
  const all = await headers();
  const cookie = all.get("cookie")?.match(/(?:^|;\s*)CF_Authorization=([^;]+)/)?.[1];
  const token = all.get("cf-access-jwt-assertion") ?? cookie;
  if (!token) return null;
  // Retry once with fresh keys in case Access rotated them.
  return await verifyAccessJwt(token, await accessKeys(team), team, aud)
    ?? await verifyAccessJwt(token, await accessKeys(team, true), team, aud);
}

/** The signed-in admin's email, or null. */
export async function signedInEmail() {
  if (accessMode()) return await accessEmail();
  return (await getChatGPTUser())?.email ?? null;
}

export function signInPath(returnTo: string) {
  // Access intercepts protected paths itself, so just send people there.
  return accessMode() ? returnTo : chatGPTSignInPath(returnTo);
}

export function signOutPath(returnTo: string) {
  return accessMode() ? "/cdn-cgi/access/logout" : chatGPTSignOutPath(returnTo);
}
