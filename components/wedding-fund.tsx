import { Rich, useCopy } from "./copy-context";

const partners = [
  ["Dear Community", "https://www.dearcommunity.org/", "fund.partner1"],
  ["Itty Bitty Orphan Kitty Rescue", "https://www.ibokrescue.org/", "fund.partner2"],
  ["Bay Area Cats", "https://bayareacats.org/", "fund.partner3"],
  ["Next Door Solutions", "https://www.nextdoorsolutions.org/", "fund.partner4"],
] as const;

// The wedding fund: in the journey it is the Los Angeles card itself (with the RSVP note), and /fund shows it on its own.
export function WeddingFund({ zh, note, onNote }: { zh: boolean; note?: string; onNote?: (value: string) => void }) {
  const t = (en: string, cn: string) => zh ? cn : en;
  const c = useCopy(zh);
  return <section className="fund-letter" aria-labelledby="fund-title">
    <header>
      <div className="fund-cats" aria-hidden="true">
        <img src="/journey-toothless-walk.webp" alt="" />
        <svg width="21" height="18" viewBox="0 0 14 12" fill="currentColor"><path d="M2 0h4v2h2V0h4v2h2v4h-2v2h-2v2H8v2H6v-2H4V8H2V6H0V2h2Z"/></svg>
        <img src="/journey-coltball-walk.webp" alt="" />
      </div>
      <h3 id="fund-title">{c("fund.title")}</h3>
    </header>
    <p>{c("fund.intro")}</p>
    <div className="fund-payment">
      <a className="fund-venmo-link" href="https://venmo.com/u/Enpei-Mei" target="_blank" rel="noopener noreferrer">{t("Open Venmo", "打开 Venmo")}</a>
      <div className="fund-venmo-handle">@Enpei-Mei</div>
      <details className="fund-qr">
        <summary>{t("Show Venmo QR code", "显示 Venmo 二维码")}</summary>
        <img src="/wedding-venmo-qr.png" width={590} height={590} alt={t("Venmo QR code for Enpei Mei (@Enpei-Mei)", "Enpei Mei（@Enpei-Mei）的 Venmo 收款二维码")} />
      </details>
      <div className="fund-or"><span>{t("or Zelle", "或使用 Zelle")}</span></div>
      <p className="fund-zelle">{c("fund.zelle")}</p>
      <details className="fund-qr">
        <summary>{t("Show Zelle QR code", "显示 Zelle 二维码")}</summary>
        <img src="/wedding-zelle-qr.png" width={696} height={696} alt={t("Zelle QR code for Enpei Mei", "Enpei Mei 的 Zelle 收款二维码")} />
      </details>
    </div>
    <h4>{c("fund.givingTitle")}</h4>
    <p><Rich text={c("fund.giving")} /></p>
    <ul>{partners.map(([name, url, key]) =>
      <li key={url}><a href={url} target="_blank" rel="noopener noreferrer">{name} <span aria-hidden="true">↗</span></a>
        <div>{c(key)}</div></li>)}</ul>
    <p>{c("fund.other")}</p>
    {onNote && <label>{c("fund.noteLabel")}
      <small>{c("fund.noteHint")}</small>
      <textarea rows={3} maxLength={800} value={note ?? ""} onChange={e => onNote(e.target.value)} />
    </label>}
    <footer>{c("fund.thanks")}
      <div>Maggie &amp; Mayne</div>
    </footer>
  </section>;
}
