// Verifies a Cloudflare Access JWT (RS256) without dependencies, using WebCrypto.
// Kept free of framework imports so it can be unit-tested in plain Node.

export type Jwk = JsonWebKey & { kid?: string };
export type AccessClaims = { email?: string; aud?: string | string[]; iss?: string; exp?: number; nbf?: number };

function base64UrlDecode(part: string) {
  const base64 = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=");
  const binary = atob(base64);
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

/**
 * Returns the token's email if it is a valid Access token for `aud` issued by `https://<teamDomain>`,
 * otherwise null. `keys` are the team's signing keys (from /cdn-cgi/access/certs).
 */
export async function verifyAccessJwt(token: string, keys: Jwk[], teamDomain: string, aud: string, now = Date.now() / 1000) {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[0]))) as { alg?: string; kid?: string };
    if (header.alg !== "RS256") return null;
    const jwk = keys.find((key) => key.kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey("jwk", { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, base64UrlDecode(parts[2]), signed);
    if (!valid) return null;
    const claims = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[1]))) as AccessClaims;
    const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (!audiences.includes(aud)) return null;
    if (claims.iss !== `https://${teamDomain}`) return null;
    if (typeof claims.exp !== "number" || claims.exp < now) return null;
    if (typeof claims.nbf === "number" && claims.nbf > now + 60) return null;
    return typeof claims.email === "string" && claims.email ? claims.email : null;
  } catch {
    return null;
  }
}
