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
    /** Resend key (a secret) and sender for RSVP confirmation emails; without them none are sent. */
    RESEND_API_KEY?: string;
    EMAIL_FROM?: string;
    BUCKET?: R2Bucket;
  }
}
