"use client";

import { dateLabel, type GuestSettings } from "@/lib/wedding-shared";
import { useWeddingLanguage } from "./wedding-guest-ui";
import { WelcomeHero } from "./welcome-hero";
import "./journey.css";

// The public home page. RSVPs happen on each guest's personal link, so this page shares the details instead.
export default function HomePage({ config }: { config: GuestSettings }) {
  const { zh, toggle } = useWeddingLanguage();
  const t = (en: string, cn: string) => zh ? cn : en;
  const place = [config.venue, config.location].filter(Boolean).join(", ");
  const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;

  return <main className="journey-root home-root">
    <div className="journey-top-tools">
      <button className="journey-language" type="button" onClick={toggle} aria-label={t("Switch to Chinese", "切换到英文")}>{zh ? "EN" : "中文"}</button>
    </div>
    <WelcomeHero zh={zh} config={config}>
      <div className="game-title-actions home-cta">
        <a className="home-more" href="#details">{t("Wedding details", "婚礼信息")} <span aria-hidden="true">↓</span></a>
      </div>
    </WelcomeHero>

    <section id="details" className="home-details" aria-labelledby="details-title">
      <h2 id="details-title" className="home-title">{t("The details", "婚礼信息")}</h2>
      <p className="home-rsvp">{t("Please RSVP with the personal link we sent you.", "请用我们发给你的专属链接回复出席。")}<br />
        <small>{t("Can’t find it? Ask Maggie or Mayne.", "找不到链接？请联系 Maggie 或 Mayne。")}</small></p>
      <div className="home-grid">
        <article className="home-card">
          <span className="home-icon" aria-hidden="true">📍</span>
          <h3>{t("When & where", "时间和地点")}</h3>
          <p className="home-strong">{dateLabel(config.date, zh)}</p>
          <p>{config.venue}{config.location && <><br />{config.location}</>}</p>
          <p><a href={map} target="_blank" rel="noopener noreferrer">{t("Open in Maps", "在地图中打开")} ↗</a></p>
          <p className="home-tip">{t("Coming from out of town? We recommend arriving at least a day early.", "从外地过来的话，建议至少提前一天到。")}</p>
        </article>
        {config.schedule && <article className="home-card">
          <span className="home-icon" aria-hidden="true">🕰️</span>
          <h3>{t("Schedule", "日程")}</h3>
          <p className="home-pre">{config.schedule}</p>
        </article>}
        {config.attire && <article className="home-card">
          <span className="home-icon" aria-hidden="true">👗</span>
          <h3>{t("What to wear", "着装")}</h3>
          <p className="home-pre">{config.attire}</p>
        </article>}
        {config.parking && <article className="home-card">
          <span className="home-icon" aria-hidden="true">🚗</span>
          <h3>{t("Getting there & parking", "交通和停车")}</h3>
          <p className="home-pre">{config.parking}</p>
        </article>}
        <article className="home-card">
          <span className="home-icon" aria-hidden="true">💌</span>
          <h3>RSVP</h3>
          <p>{config.deadline
            ? t(`Please reply by ${dateLabel(config.deadline, false)}, using the personal link we sent you.`, `请在 ${dateLabel(config.deadline, true)} 前，用我们发给你的专属链接回复。`)
            : t("Please reply using the personal link we sent you.", "请用我们发给你的专属链接回复。")}</p>
        </article>
        <article className="home-card">
          <span className="home-icon" aria-hidden="true">🎁</span>
          <h3>{t("Gift registry", "礼物清单")}</h3>
          <p>{t("Celebrating with you is the best gift.", "能和你一起庆祝，就是最好的礼物。")}</p>
          <p><a href="/registry">{t("See our registry", "查看礼物清单")} →</a></p>
        </article>
      </div>
      <p className="home-sign">{t("With love,", "爱你们的")}<br /><span>Maggie &amp; Mayne</span></p>
    </section>
  </main>;
}
