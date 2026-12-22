import { env } from "cloudflare:workers";
import { z } from "zod";
import type { WeddingSettings } from "@/db/schema";
import { copyFor } from "./copy";
import { dateLabel, emptyCompanion } from "./wedding-shared";
import type { Record as Invitation } from "./wedding-server";

const escape = (value: string) => value.replace(/[&<>"']/g, (symbol) => `&#${symbol.charCodeAt(0)};`);

/** The email a guest gets after sending or changing their RSVP: what we saved, when and where, and how to change it. */
export function confirmationEmail(origin: string, invite: Invitation, config: WeddingSettings, zh: boolean) {
  const c = copyFor(config.copy, zh);
  const colon = zh ? "：" : ": ";
  const attends = invite.guests.some(({ status }) => status === "yes");
  const nameOf = (i: number) => (i === 0 && invite.journey?.name) || invite.guests[i].name;
  const companion = attends && invite.companion.status === "yes" ? invite.companion : null;
  const people = invite.guests.map((guest, i) => ({ ...guest, name: nameOf(i) }));
  const meals = [...people.filter(({ status }) => status === "yes"), ...(companion ? [companion] : [])].filter(({ dietary }) => dietary);

  const rows: [string, string[]][] = [[c("review.attendance"), [
    ...people.map(({ name, status }) => `${name} — ${status === "yes" ? c("review.attending") : c("review.notAttending")}`),
    ...(companion ? [`${companion.name} — ${c("review.attending")}`] : []),
  ]]];
  if (meals.length) rows.push([c("meals.legend"), meals.map(({ name, dietary }) => name + colon + dietary)]);
  if (attends && invite.travel?.arrival) rows.push([c("review.arriving"), [dateLabel(invite.travel.arrival, zh)]]);
  if (attends && invite.song) rows.push([c("review.song"), [invite.song]]);
  if (attends) rows.push([c("home.whenTitle"), [dateLabel(config.date, zh), config.venue, config.location]]);

  const subject = c(attends ? "email.subjectYes" : "email.subjectNo");
  const hello = c("email.hello", { name: nameOf(0) });
  const message = c(attends ? "email.yes" : "email.no");
  const change = c("email.change", { date: dateLabel(config.deadline, zh) });
  const links = [
    { label: c("end.edit"), url: new URL(`/invite/${encodeURIComponent(invite.token)}`, origin).href },
    ...(attends ? [{ label: c("home.more"), url: new URL("/#details", origin).href }] : []),
  ];

  const text = [
    hello, message,
    ...rows.map(([label, lines]) => [label, ...lines.map((line) => `  ${line}`)].join("\n")),
    change, ...links.map(({ label, url }) => `${label}${colon}${url}`),
    `${c("home.sign")}\nMaggie & Mayne`,
  ].join("\n\n");

  const font = "font-family:Georgia,'Songti SC','Noto Serif SC',serif";
  const html = `<!doctype html><html lang="${zh ? "zh-CN" : "en"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;background:#dfe8c4">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#dfe8c4"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fffaf0;border:2px solid #33415c;border-radius:18px"><tr><td style="padding:28px 26px;${font};color:#33415c;font-size:16px;line-height:1.6">
<img src="${escape(new URL("/email-cats.gif", origin).href)}" width="240" alt="" style="display:block;width:240px;height:auto;margin:0 auto 18px">
<p style="margin:0 0 12px">${escape(hello)}</p>
<p style="margin:0 0 20px">${escape(message)}</p>
${rows.map(([label, lines]) => `<div style="border-top:1px solid #e6d5b7;padding:12px 0"><div style="font-size:13px;color:#6b7280">${escape(label)}</div>${lines.map((line) => `<div style="word-break:break-word">${escape(line)}</div>`).join("")}</div>`).join("\n")}
<p style="margin:0;border-top:1px solid #e6d5b7;padding:16px 0">${escape(change)}</p>
<p style="margin:0 0 20px">${links.map(({ label, url }, i) => `<a href="${escape(url)}" style="display:inline-block;margin:0 8px 8px 0;padding:9px 18px;border:2px solid #cc2256;border-radius:999px;text-decoration:none;${i ? "color:#cc2256" : "background:#cc2256;color:#ffffff"}">${escape(label)}</a>`).join("")}</p>
<p style="margin:0">${escape(c("home.sign"))}<br>Maggie &amp; Mayne</p>
</td></tr></table></td></tr></table></body></html>`;
  return { subject, text, html };
}

/** Hands one email to Resend. Returns why it couldn't be sent, or null when Resend took it. Never throws. */
async function send(to: string, email: { subject: string; text: string; html: string }, config: WeddingSettings, once?: string) {
  const key = env.RESEND_API_KEY?.trim(), from = env.EMAIL_FROM?.trim();
  if (!key) return "This site has no RESEND_API_KEY. In Cloudflare, open the site’s Settings → Variables and Secrets (not Build variables), add it as a Secret, and deploy.";
  if (!from) return "This site has no EMAIL_FROM address. It is set when the site is deployed to Cloudflare with its custom domain.";
  try {
    // Replies go to the couple; the sending address has no inbox.
    const replyTo = [env.WEDDING_OWNER_EMAIL, config.partnerEmail].map((address) => address?.trim()).filter(Boolean);
    const sent = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(once ? { "Idempotency-Key": once } : {}) },
      body: JSON.stringify({ from, to: [to], ...(replyTo.length ? { reply_to: replyTo } : {}), ...email }),
      signal: AbortSignal.timeout(6000),
    });
    if (sent.ok) return null;
    const detail = await sent.text();
    let message = detail;
    try { message = (JSON.parse(detail) as { message?: string }).message ?? detail; } catch { /* not JSON */ }
    return `Resend refused it (${sent.status}): ${message.slice(0, 300)}`;
  } catch (error) {
    return `Resend couldn’t be reached: ${error instanceof Error ? error.message : "unknown error"}`;
  }
}

/**
 * Sends a guest's confirmation. Returns the address it went to, or null when it wasn't sent (not set up, see
 * docs/cloudflare-hosting.md; no usable address; or refused). The RSVP is already saved by then either way.
 */
export async function sendConfirmation(origin: string, invite: Invitation, config: WeddingSettings, zh: boolean) {
  const to = z.string().trim().email().safeParse(invite.journey?.contact || invite.email);
  if (!to.success) return null;
  const problem = await send(to.data, confirmationEmail(origin, invite, config, zh), config, `rsvp-${invite.id}-${invite.revision}`);
  if (problem) console.error("RSVP confirmation email not sent:", problem);
  return problem ? null : to.data;
}

/** Sends the signed-in admin a sample confirmation, and says what's wrong when it can't be sent. */
export async function sendTestEmail(origin: string, to: string, config: WeddingSettings) {
  const sample: Invitation = {
    id: "test", token: "test", groupName: "Test", groupKey: "test", email: to, plusOne: false, note: "", song: "Dancing Queen", revision: 1, updatedAt: null, travel: null,
    guests: [{ name: "Test Guest", status: "yes", dietary: "" }], companion: emptyCompanion, journey: { side: "bride", name: "Test Guest", contact: to },
  };
  const email = confirmationEmail(origin, sample, config, false);
  return send(to, { ...email, subject: `[Test] ${email.subject}` }, config);
}
