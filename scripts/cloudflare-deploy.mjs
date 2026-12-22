#!/usr/bin/env node
// Self-host the wedding site on your own Cloudflare account.
//
//   npm run cf:deploy            build, apply database migrations, deploy
//   npm run cf:deploy -- --dry-run   build and check the bundle without touching Cloudflare
//
// Settings come from cloudflare.config.json (copy cloudflare.config.example.json), or from CF_* build variables
// when Cloudflare Workers Builds deploys from GitHub. See docs/cloudflare-hosting.md.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const dryRun = process.argv.includes("--dry-run");
const skipBuild = process.argv.includes("--skip-build");
const configPath = resolve(root, "cloudflare.config.json");

// Settings come from cloudflare.config.json locally, or from build variables when Cloudflare builds from GitHub.
const fromEnv = {
  workerName: process.env.CF_WORKER_NAME,
  databaseName: process.env.CF_D1_NAME,
  databaseId: process.env.CF_D1_ID,
  ownerEmail: process.env.WEDDING_OWNER_EMAIL,
  accessTeamDomain: process.env.CF_ACCESS_TEAM_DOMAIN,
  accessAud: process.env.CF_ACCESS_AUD,
  customDomain: process.env.CF_CUSTOM_DOMAIN,
};
if (!existsSync(configPath) && !fromEnv.workerName) {
  console.error("Missing cloudflare.config.json (or CF_* build variables). Copy cloudflare.config.example.json and fill it in (see docs/cloudflare-hosting.md).");
  process.exit(1);
}
const config = existsSync(configPath) ? JSON.parse(readFileSync(configPath, "utf8")) : fromEnv;
// A custom domain is required: Cloudflare Access can only guard /admin on a domain in your Cloudflare account.
const required = ["workerName", "databaseName", "databaseId", "ownerEmail", "accessTeamDomain", "accessAud", "customDomain"];
const missing = required.filter((key) => typeof config[key] !== "string" || !config[key].trim() || config[key].includes("REPLACE"));
if (missing.length && !dryRun) {
  console.error(`Fill in these fields in cloudflare.config.json: ${missing.join(", ")}`);
  process.exit(1);
}
if (config.accessTeamDomain && !/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(config.accessTeamDomain.trim())) {
  console.error('accessTeamDomain should look like "yourteam.cloudflareaccess.com".');
  process.exit(1);
}

const run = (cmd, args) => execFileSync(cmd, args, { cwd: root, stdio: "inherit", env: { ...process.env, WRANGLER_SEND_METRICS: "false" } });

if (!skipBuild) run("npm", ["run", "build"]);

const wranglerPath = resolve(root, "dist/server/wrangler.json");
const wrangler = JSON.parse(readFileSync(wranglerPath, "utf8"));
wrangler.name = config.workerName.trim();
wrangler.topLevelName = wrangler.name;
wrangler.d1_databases = [{
  binding: "DB",
  database_name: config.databaseName.trim(),
  database_id: config.databaseId.trim(),
  migrations_dir: "../../drizzle",
}];
wrangler.vars = {
  ...wrangler.vars,
  AUTH_MODE: "cloudflare-access",
  WEDDING_OWNER_EMAIL: config.ownerEmail.trim(),
  CF_ACCESS_TEAM_DOMAIN: config.accessTeamDomain.trim(),
  CF_ACCESS_AUD: config.accessAud.trim(),
};
if (config.customDomain?.trim() && !config.customDomain.includes("REPLACE")) {
  wrangler.routes = [{ pattern: config.customDomain.trim(), custom_domain: true }];
  // Sender of the RSVP confirmation emails; they only go out once the RESEND_API_KEY secret is set on the Worker.
  wrangler.vars.EMAIL_FROM = `Maggie & Mayne <rsvp@${config.customDomain.trim()}>`;
  // Serve the site only on your domain, so there is one address and /admin is always behind Access.
  wrangler.workers_dev = false;
  wrangler.preview_urls = false;
}
writeFileSync(wranglerPath, JSON.stringify(wrangler, null, 2));
console.log(`\nPrepared ${wranglerPath} for worker "${wrangler.name}".`);

const wranglerBin = resolve(root, "node_modules/wrangler/bin/wrangler.js");
if (dryRun) {
  run("node", [wranglerBin, "deploy", "--dry-run", "--config", wranglerPath]);
  console.log("\nDry run finished. Nothing was changed on Cloudflare.");
} else {
  run("node", [wranglerBin, "d1", "migrations", "apply", wrangler.d1_databases[0].database_name, "--remote", "--config", wranglerPath]);
  run("node", [wranglerBin, "deploy", "--config", wranglerPath]);
  console.log("\nDeployed. Remember: /admin must be protected by your Cloudflare Access application.");
}
