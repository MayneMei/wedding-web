"use client";

import { dateLabel, type GuestSettings } from "@/lib/wedding-shared";
import { LanguageSwitch, useWeddingLanguage } from "./wedding-guest-ui";
import { WelcomeHero } from "./welcome-hero";
import { Album } from "./album";
import "./album.css";
import "./journey.css";

// The public home page. RSVPs happen on each guest's personal link, so this page shares the details instead.
export default function HomePage({ config }: { config: GuestSettings }) {
  const { zh, toggle } = useWeddingLanguage();
  const t = (en: string, cn: string) => zh ? cn : en;
  const place = [config.venue, config.location].filter(Boolean).join(", ");
  const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;

  return <main className="journey-root home-root">
    <div className="journey-top-tools">
      <LanguageSwitch zh={zh} toggle={toggle} />
    </div>
    <WelcomeHero zh={zh} config={config}>
      <div className="game-title-actions home-cta">
        <a className="home-more" href="#details">{t("Wedding details", "婚礼信息")} <span aria-hidden="true">↓</span></a>
      </div>
    </WelcomeHero>

    <section id="details" className="home-details" aria-labelledby="details-title">
      <h2 id="details-title" className="home-title">{t("The details", "婚礼信息")}</h2>
      <p className="home-rsvp">{t("Please RSVP using the personal link we sent you.", "能不能来，请用我们发给你的专属链接告诉我们。")}<br />
        <small>{t("Can’t find it? Just ask Maggie or Mayne.", "找不到链接的话，直接问 Maggie 或 Mayne 就好。")}</small></p>
      <div className="home-grid">
        <article className="home-card">
          <h3>{t("When & where", "时间地点")}</h3>
          <p className="home-strong">{dateLabel(config.date, zh)}</p>
          <p>{config.venue}{config.location && <><br />{config.location}</>}</p>
          <p><a href={map} target="_blank" rel="noopener noreferrer">{t("Open in Maps", "打开地图")} ↗</a></p>
          <p className="home-tip">{t("Traveling in? Try to get here at least a day early.", "从外地来的话，最好提前一天到。")}</p>
        </article>
        {config.schedule && <article className="home-card">
          <h3>{t("Schedule", "流程")}</h3>
          <p className="home-pre">{config.schedule}</p>
        </article>}
        {config.attire && <article className="home-card">
          <h3>{t("What to wear", "着装")}</h3>
          <p className="home-pre">{config.attire}</p>
        </article>}
        {config.parking && <article className="home-card">
          <h3>{t("Getting there & parking", "交通与停车")}</h3>
          <p className="home-pre">{config.parking}</p>
        </article>}
        <article className="home-card">
          <h3>RSVP</h3>
          <p>{config.deadline
            ? t(`Please reply by ${dateLabel(config.deadline, false)} with the personal link we sent you.`, `请在 ${dateLabel(config.deadline, true)} 之前，通过专属链接告诉我们能不能来。`)
            : t("Please reply with the personal link we sent you.", "请通过专属链接告诉我们能不能来。")}</p>
        </article>
        <article className="home-card">
          <h3>{t("Wedding fund", "新婚基金")}</h3>
          <p>{t("Having you there is the best gift. If you’d like to give something more, we’ve set up a wedding fund.", "你能来，就是最好的礼物。如果还想表达心意，可以看看我们的新婚基金。")}</p>
          <p><a href="/fund">{t("See the wedding fund", "去看看")} →</a></p>
        </article>
      </div>
    </section>

    <section id="album" className="home-details home-album" aria-labelledby="album-title">
      <h2 id="album-title" className="home-title">{t("Album", "相册")}</h2>
      <p className="home-rsvp">{t("Our wedding photos will land here after the big day. Took some of your own? Add them, so everyone gets to see the day through your eyes too.", "婚礼结束后，照片会陆续放到这里。你手机里也有好照片的话，欢迎传上来，让大家从你的角度再看一次那天。")}</p>
      <Album zh={zh} />
      <p className="home-sign">{t("With love,", "爱你们的")}<br /><span>Maggie &amp; Mayne</span></p>
    </section>
  </main>;
}
