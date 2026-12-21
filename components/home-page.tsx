"use client";

import { dateLabel, type GuestSettings } from "@/lib/wedding-shared";
import { LanguageSwitch, useWeddingLanguage } from "./wedding-guest-ui";
import { CopyProvider } from "./copy-context";
import { copyFor } from "@/lib/copy";
import { WelcomeHero } from "./welcome-hero";
import { Album } from "./album";
import "./album.css";
import "./journey.css";

// The public home page. RSVPs happen on each guest's personal link, so this page shares the details instead.
export default function HomePage({ config }: { config: GuestSettings }) {
  const { zh, toggle } = useWeddingLanguage();
  const c = copyFor(config.copy, zh);
  const place = [config.venue, config.location].filter(Boolean).join(", ");
  const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;

  return <CopyProvider copy={config.copy}><main className="journey-root home-root">
    <div className="journey-top-tools">
      <LanguageSwitch zh={zh} toggle={toggle} />
    </div>
    <WelcomeHero zh={zh} config={config}>
      <div className="game-title-actions home-cta">
        <a className="home-more" href="#details">{c("home.more")} <span aria-hidden="true">↓</span></a>
      </div>
    </WelcomeHero>

    <section id="details" className="home-details" aria-labelledby="details-title">
      <h2 id="details-title" className="home-title">{c("home.detailsTitle")}</h2>
      <p className="home-rsvp">{c("home.rsvp")}<br />
        <small>{c("home.rsvpHelp")}</small></p>
      <div className="home-grid">
        <article className="home-card">
          <h3>{c("home.whenTitle")}</h3>
          <p className="home-strong">{dateLabel(config.date, zh)}</p>
          <p>{config.venue}{config.location && <><br />{config.location}</>}</p>
          <p><a href={map} target="_blank" rel="noopener noreferrer">{c("home.maps")} ↗</a></p>
          <p className="home-tip">{c("home.tip")}</p>
        </article>
        {config.schedule && <article className="home-card">
          <h3>{c("home.scheduleTitle")}</h3>
          <p className="home-pre">{config.schedule}</p>
        </article>}
        {config.attire && <article className="home-card">
          <h3>{c("home.attireTitle")}</h3>
          <p className="home-pre">{config.attire}</p>
        </article>}
        {config.parking && <article className="home-card">
          <h3>{c("home.parkingTitle")}</h3>
          <p className="home-pre">{config.parking}</p>
        </article>}
        <article className="home-card">
          <h3>RSVP</h3>
          <p>{config.deadline
            ? c("home.rsvpBy", { date: dateLabel(config.deadline, zh) })
            : c("home.rsvpOpen")}</p>
        </article>
        <article className="home-card">
          <h3>{c("home.fundTitle")}</h3>
          <p>{c("home.fund")}</p>
          <p><a href="/fund">{c("home.fundLink")} →</a></p>
        </article>
      </div>
    </section>

    <section id="album" className="home-details home-album" aria-labelledby="album-title">
      <h2 id="album-title" className="home-title">{c("home.albumTitle")}</h2>
      <p className="home-rsvp">{c("home.album")}</p>
      <Album zh={zh} />
      <p className="home-sign">{c("home.sign")}<br /><span>Maggie &amp; Mayne</span></p>
    </section>
  </main></CopyProvider>;
}
