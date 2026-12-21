"use client";

import Link from "next/link";
import { LanguageSwitch, useWeddingLanguage } from "./wedding-guest-ui";
import { WeddingFund } from "./wedding-fund";
import "./journey.css";
import "./wedding-fund.css";

// The wedding fund on a page of its own, for the home page and the invitation email to link to.
export default function FundPage() {
  const { zh, toggle } = useWeddingLanguage();
  return <main className="journey-root fund-page">
    <div className="journey-top-tools">
      <Link className="journey-back" href="/">{zh ? "‹ 婚礼首页" : "‹ Wedding home"}</Link>
      <LanguageSwitch zh={zh} toggle={toggle} />
    </div>
    <div className="fund-sheet"><WeddingFund zh={zh} /></div>
  </main>;
}
