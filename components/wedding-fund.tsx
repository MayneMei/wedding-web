const partners = [
  ["Dear Community", "https://www.dearcommunity.org/", "Supporting local Asian communities and small businesses.", "支持本地亚裔社区和小商家。"],
  ["Itty Bitty Orphan Kitty Rescue", "https://www.ibokrescue.org/", "Caring for abandoned and orphaned kittens.", "救助被遗弃、没有妈妈的小奶猫。"],
  ["Bay Area Cats", "https://bayareacats.org/", "Improving the lives of local community cats.", "让湾区的社区流浪猫过得好一点。"],
  ["Next Door Solutions", "https://www.nextdoorsolutions.org/", "Supporting survivors of domestic violence in rebuilding safe and independent lives.", "帮助家暴幸存者重新过上安全、独立的生活。"],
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
    <p>{t("Getting to celebrate with our favorite people means the world to us. Instead of traditional gifts, we’ve set up a wedding fund for the start of our married life together.", "能和最爱的你们一起过这一天，对我们来说已经是最好的礼物。如果还想送点什么，就不用费心挑礼物了，我们准备了一份新婚基金，用来开启两个人的新生活。")}</p>
    <div className="fund-payment">
      <a className="fund-venmo-link" href="https://venmo.com/u/Enpei-Mei" target="_blank" rel="noopener noreferrer">{t("Open Venmo", "打开 Venmo")}</a>
      <div className="fund-venmo-handle">@Enpei-Mei</div>
      <details className="fund-qr">
        <summary>{t("Show Venmo QR code", "显示 Venmo 二维码")}</summary>
        <img src="/wedding-venmo-qr.png" width={590} height={590} alt={t("Venmo QR code for Enpei Mei (@Enpei-Mei)", "Enpei Mei（@Enpei-Mei）的 Venmo 收款二维码")} />
      </details>
      <div className="fund-or"><span>{t("or Zelle", "或者用 Zelle")}</span></div>
      <p className="fund-zelle">{t("Scan with your bank’s app to send to Enpei Mei.", "用银行 app 扫码，转给 Enpei Mei。")}</p>
      <details className="fund-qr">
        <summary>{t("Show Zelle QR code", "显示 Zelle 二维码")}</summary>
        <img src="/wedding-zelle-qr.png" width={696} height={696} alt={t("Zelle QR code for Enpei Mei", "Enpei Mei 的 Zelle 收款二维码")} />
      </details>
    </div>
    <h4>{t("Giving Back", "回馈社区")}</h4>
    <p>{t("The Bay Area is home now, and we’d like to give something back. In honor of our wedding, we’ll donate ", "湾区是我们的家，我们也想为这里做点什么。所以我们会把收到的礼金拿出 ")}<strong>10%</strong>{t(" of every monetary gift we receive to these local nonprofits.", "，捐给下面这几家本地公益组织。")}</p>
    <ul>{partners.map(([name, url, en, cn]) =>
      <li key={url}><a href={url} target="_blank" rel="noopener noreferrer">{name} <span aria-hidden="true">↗</span></a>
        <div>{t(en, cn)}</div></li>)}</ul>
    <p>{t("Have another nonprofit you care about? Leave us a note and we’ll gladly donate in your name.", "如果你有别的想支持的公益组织，留言告诉我们，我们以你的名义捐出去。")}</p>
    {onNote && <label>{t("Your note to us (optional)", "给我们留言（选填）")}
      <small>{t("This is the same note as in Europe; it’s saved with your RSVP.", "和欧洲那一站是同一条留言，会跟回复一起保存。")}</small>
      <textarea rows={3} maxLength={800} value={note ?? ""} onChange={e => onNote(e.target.value)} />
    </label>}
    <footer>{t("Thank you for being part of our story, and for joining us as the next chapter begins.", "谢谢你一直在我们的故事里，也谢谢你陪我们走进下一章。")}
      <div>Maggie &amp; Mayne</div>
    </footer>
  </section>;
}
