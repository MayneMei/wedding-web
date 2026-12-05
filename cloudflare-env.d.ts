declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    WEDDING_OWNER_EMAIL?: string;
    /** "cloudflare-access" when self-hosted behind Cloudflare Access; unset on ChatGPT Sites. */
    AUTH_MODE?: string;
    /** e.g. "yourteam.cloudflareaccess.com" */
    CF_ACCESS_TEAM_DOMAIN?: string;
    /** The Access application's AUD tag. */
    CF_ACCESS_AUD?: string;
    BUCKET?: R2Bucket;
  }
}
