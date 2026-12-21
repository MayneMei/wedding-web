const partners = [
  ["Dear Community", "https://www.dearcommunity.org/", "Supporting local Asian communities and small businesses.", "支持本地亚裔社区和小商家。"],
  ["Itty Bitty Orphan Kitty Rescue", "https://www.ibokrescue.org/", "Caring for abandoned and orphaned kittens.", "照顾被遗弃或失去妈妈的幼猫。"],
  ["Bay Area Cats", "https://bayareacats.org/", "Improving the lives of local community cats.", "改善湾区社区猫的生活。"],
  ["Next Door Solutions", "https://www.nextdoorsolutions.org/", "Supporting survivors of domestic violence in rebuilding safe and independent lives.", "帮助家暴幸存者重建安全、独立的生活。"],
];

// The wedding fund: in the journey it is the Los Angeles card itself (with the RSVP note), and /fund shows it on its own.
export function WeddingFund({ zh, note, onNote }: { zh: boolean; note?: string; onNote?: (value: string) => void }) {
  const t = (en: string, cn: string) => zh ? cn : en;
  return <section className="fund-letter" aria-labelledby="fund-title">
    <header>
      <div className="fund-cats" aria-hidden="true">
        <img src="/pixel-walk/toothless.png" alt="" />
        <svg width="21" height="18" viewBox="0 0 14 12" fill="currentColor"><path d="M2 0h4v2h2V0h4v2h2v4h-2v2h-2v2H8v2H6v-2H4V8H2V6H0V2h2Z"/></svg>
        <img src="/pixel-walk/coalball.png" alt="" />
      </div>
      <h3 id="fund-title">{t("Our Wedding Fund", "我们的新婚基金")}</h3>
    </header>
    <p>{t("Celebrating this special day with our favorite people means the world to us. In lieu of traditional gifts, we’ve created a wedding fund to celebrate the beginning of our married life together.", "能和最亲爱的你们一起庆祝这一天，对我们来说意义非凡。我们准备了一份新婚基金，代替传统的实物礼物，迎接两个人的新生活。")}</p>
    <p>{t("If you’re wondering how much to give, $50–$150 per person is a suggested range, simply as a reference rather than an expectation. Any amount that feels comfortable to you is warmly appreciated.", "如果你想有个参考，每人 50–150 美元就好。这只是参考，完全随心。无论多少，我们都很感谢你的心意。")}</p>
    <div className="fund-payment">
      <a className="fund-venmo-link" href="https://venmo.com/u/Enpei-Mei" target="_blank" rel="noopener noreferrer">{t("Open Venmo", "打开 Venmo")}</a>
      <div className="fund-venmo-handle">@Enpei-Mei</div>
      <details className="fund-qr">
        <summary>{t("Show Venmo QR code", "查看 Venmo 收款二维码")}</summary>
        <img src="/wedding-venmo-qr.png" width={590} height={590} alt={t("Venmo QR code for Enpei Mei (@Enpei-Mei)", "Enpei Mei（@Enpei-Mei）的 Venmo 收款二维码")} />
      </details>
    </div>
    <h4>{t("Giving Back", "回馈社区")}</h4>
    <p>{t("As we build our life together in the Bay Area, we hope to give back to the community we call home. In honor of our marriage, we will donate ", "湾区是我们一起安家的地方。为了纪念我们的婚礼，也为了回馈这里的社区，我们会将收到的礼金总额的 ")}<strong>10%</strong>{t(" of all monetary wedding gifts we receive to the following local nonprofits.", " 捐给以下本地公益组织。")}</p>
    <ul>{partners.map(([name, url, en, cn]) =>
      <li key={url}><a href={url} target="_blank" rel="noopener noreferrer">{name} <span aria-hidden="true">↗</span></a>
        <div>{t(en, cn)}</div></li>)}</ul>
    <p>{t("If you have another nonprofit in mind, please leave us a message. We’ll be happy to donate on your behalf.", "如果你有其他想支持的公益组织，欢迎留言告诉我们。我们很乐意以你的名义捐赠。")}</p>
    {onNote && <label>{t("Your note to us (optional)", "给我们的留言（选填）")}
      <small>{t("The same note as in Europe. Saved when you send your RSVP.", "和欧洲站是同一条留言，提交 RSVP 时一起保存。")}</small>
      <textarea rows={3} maxLength={800} value={note ?? ""} onChange={e => onNote(e.target.value)} />
    </label>}
    <footer>{t("Thank you for being part of our story and sharing in this new chapter of our lives.", "谢谢你成为我们故事的一部分，和我们一起翻开人生的新篇章。")}
      <div>Maggie &amp; Mayne</div>
    </footer>
  </section>;
}
