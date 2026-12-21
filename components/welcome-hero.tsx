"use client";

import type { ReactNode } from "react";
import { dateLabel, type GuestSettings } from "@/lib/wedding-shared";
import { useCopy } from "./copy-context";

/**
 * The full-screen illustration with the couple's names and date drawn into it.
 * `children` sit in the bottom band where the poster's lettering used to be (button, notices).
 */
export function WelcomeHero({ zh, config, children }: { zh: boolean; config: GuestSettings; children?: ReactNode }) {
  const t = (en: string, cn: string) => zh ? cn : en;
  const c = useCopy(zh);
  return <section className="journey-welcome">
    <picture>
      <source media="(min-aspect-ratio: 1/1)" srcSet="/home-art-wide.webp" width={2244} height={1402} />
      <img className="welcome-art" src="/home-art-tall.webp" width={1122} height={1402} fetchPriority="high"
        alt={t("Illustration of Maggie and Mayne holding bento boxes under fireworks, with their two cats", "Maggie 和 Mayne 在烟花下捧着便当的插画，旁边是两只猫")} />
    </picture>
    {/* Text sits where the original poster had its hand lettering, on a box that tracks the artwork. */}
    <div className="welcome-stage">
      <header className="welcome-note">
        <p className="welcome-kicker">{c("home.kicker")}</p>
        <h1 tabIndex={-1} className="welcome-names">Maggie <span>&amp;</span> Mayne</h1>
        <svg className="welcome-swash" viewBox="0 0 300 24" aria-hidden="true">
          <path d="M6 15 C 60 4, 120 22, 170 12 S 260 6, 294 13" />
        </svg>
      </header>
      <div className="welcome-when">
        <p className={zh ? "welcome-day is-zh" : "welcome-day"}>{zh ? dateLabel(config.date, true).replace(/日(?=星期)/, "日 · ") : dateLabel(config.date, false)}</p>
        <p className="welcome-venue">{config.venue}</p>
        {config.deadline && <p className="welcome-deadline"><time dateTime={config.deadline}>{c("welcome.rsvpBy", { date: dateLabel(config.deadline, zh, true) })}</time></p>}
      </div>
      {children}
    </div>
    <svg className="welcome-filters" aria-hidden="true" focusable="false">
      <filter id="crayon" x="-10%" y="-25%" width="120%" height="150%">
        <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="warp" />
        <feDisplacementMap in="SourceGraphic" in2="warp" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="rough" />
        <feTurbulence type="fractalNoise" baseFrequency="1.7" numOctaves="1" seed="9" result="grain" />
        <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -6 4.4" result="tooth" />
        <feComposite in="rough" in2="tooth" operator="in" />
      </filter>
    </svg>
  </section>;
}
