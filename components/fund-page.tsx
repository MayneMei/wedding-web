"use client";

import Link from "next/link";
import { LanguageSwitch, useWeddingLanguage } from "./wedding-guest-ui";
import { WeddingFund } from "./wedding-fund";
import { CopyProvider } from "./copy-context";
import type { WeddingSettings } from "@/db/schema";
import "./journey.css";
import "./wedding-fund.css";

// The wedding fund on a page of its own, for the home page and the invitation email to link to.
export default function FundPage({ copy }: { copy?: WeddingSettings["copy"] }) {
  const { zh, toggle } = useWeddingLanguage();
  return <CopyProvider copy={copy}><main className="journey-root fund-page">
    <div className="journey-top-tools">
      <Link className="journey-back" href="/">{zh ? "‹ 婚礼首页" : "‹ Wedding home"}</Link>
      <LanguageSwitch zh={zh} toggle={toggle} />
    </div>
    <div className="fund-sheet"><WeddingFund zh={zh} /></div>
  </main></CopyProvider>;
}
