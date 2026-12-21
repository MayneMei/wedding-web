"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { dateLabel, emptyCompanion, type GuestSettings, type Invite, type Reply } from "@/lib/wedding-shared";
import { LanguageSwitch, useWeddingLanguage } from "./wedding-guest-ui";
import { replyError } from "./reply-form";
import { HeadshotUpload } from "./headshot-upload";
import { WelcomeHero } from "./welcome-hero";
import "./journey.css";
import "./game.css";
import { WeddingFund } from "./wedding-fund";
import "./wedding-fund.css";
import Link from "next/link";
import { StageGame } from "./stage-game";
import { closeCard, openCard } from "./stop-transition";
import { sendOff, warmSendOff } from "./send-off";

const stops = [
  { key:"ann-arbor", title:"Ann Arbor", zh:"安娜堡", story:"Where we met and got together.", storyZh:"我们相遇、走到一起的地方。", x:11, y:67.5 },
  { key:"china", title:"Guangzhou & Xiamen", zh:"广州与厦门", story:"Our first trip together, from Guangzhou dim sum and lemon tea to Gulangyu.", storyZh:"第一次一起旅行，从广州的肠粉、点心和柠檬茶，到厦门的鼓浪屿。", x:27, y:43.5 },
  { key:"japan", title:"Japan", zh:"日本", story:"Our first trip abroad together, and Maggie’s graduation trip, with yakiniku and sushi.", storyZh:"我们第一次一起出国旅行，也是 Maggie 的毕业旅行。一起吃烤肉和寿司。", x:41, y:71 },
  { key:"europe", title:"Europe", zh:"欧洲", story:"Where Maggie studied abroad, and where our long distance began: we had been together for just a month. On Mayne’s graduation trip, we visited the places Maggie had shown him over video calls, from Barcelona to Geneva and Paris, with croissants along the way.", storyZh:"Maggie 交换留学的地方，也是我们异地恋开始的地方：那时我们才在一起一个月。Mayne 毕业旅行的时候，我们把 Maggie 在视频里给他看过的地方又走了一遍，从巴塞罗那到日内瓦，再到巴黎。走累了就停下来吃个可颂。", x:56, y:43 },
  { key:"hollywood", title:"Los Angeles", zh:"洛杉矶", story:"Maggie moved to Los Angeles first to do her master’s at USC, while Mayne was interning in the Bay Area.", storyZh:"Maggie 先到洛杉矶，在 USC 读硕士。那时 Mayne 在湾区实习。", x:73.5, y:69.4 },
  { key:"bay-area", title:"Bay Area", zh:"湾区", story:"Across the Golden Gate, where we call home now.", storyZh:"沿着金门大桥，来到我们现在生活的湾区。", x:88.7, y:44.9 },
] as const;


function CatArt({ black, mine }: { black: boolean; face?: boolean; mine?: boolean }) {
  return <img className="journey-cat-art" alt="" draggable={false} data-mine={mine || undefined}
    src={`/pixel-walk/${black ? "toothless" : "coalball"}.png`} />;
}
const demoGuests = [{ name: "Alex", status: "pending", dietary: "" }] as const;
const screens = ["welcome","character","roadmap","next-adventure"] as const;

export default function Wedding({ config, invitation, token, demo = false, invalid = false, closed = false }: {
  config: GuestSettings; invitation?: Invite; token?: string; demo?: boolean; invalid?: boolean; closed?: boolean;
}) {
  const { zh, toggle } = useWeddingLanguage();
  const t = (en: string, cn: string) => zh ? cn : en;
  const [page, setPage] = useState(0);
  const [side, setSide] = useState<"bride"|"groom">(invitation?.journey?.side ?? "bride");
  const [step, setStep] = useState(0);
  const [popup, setPopup] = useState(false);
  const [fundOpen, setFundOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const closing = useRef(false);
  // A personal link already knows who the guest is, so their name starts filled in.
  const personal = Boolean(token && invitation);
  // Personal links always use the name the couple gave the invitation.
  const [name, setName] = useState(personal ? invitation?.guests[0]?.name ?? "" : invitation?.journey?.name ?? "");
  const [contact, setContact] = useState(invitation?.journey?.contact ?? "");
  const [guests, setGuests] = useState<Reply["guests"]>(() => (invitation?.guests ?? demoGuests).map(({status,dietary}) => ({status,dietary})));
  const [companion, setCompanion] = useState(invitation?.companion ?? emptyCompanion);
  const [note, setNote] = useState(invitation?.note ?? "");
  const [song, setSong] = useState(invitation?.song ?? "");
  const [travel, setTravel] = useState({ from: invitation?.travel?.from ?? "", arrival: invitation?.travel?.arrival ?? "" });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(invitation?.revision ?? 0);
  // Set when the guest got to the last page by sending their RSVP: the cat lands there from the invitation.
  const [landed, setLanded] = useState(false);
  const lift = useRef<(() => void) | null>(null);
  const names = invitation?.guests ?? demoGuests;
  // The first guest is whoever is filling this in: show the name they gave (from their link, or typed).
  // The day before the wedding, for the "arrive a day early" tip.
  const dayBefore = config.date ? dateLabel(new Date(Date.parse(`${config.date}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10), zh) : "";
  const guestName = (i: number) => i === 0 && name.trim() ? name.trim() : names[i]?.name ?? "";
  const canSubmit = Boolean(demo || token) && !closed && !invalid;
  const attends = guests.some(({status}) => status === "yes");
  const stop = stops[step];
  function startGame() {
    go(1);
  }

  function finishRun() {
    setPopup(false); go(3);
  }

  // Reaching a stop opens its page of the invitation.
  function arrived() {
    setPopup(true);
  }
  useEffect(() => {
    const reset = () => { setPage(0); setPopup(false); setFundOpen(false); };
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
    window.addEventListener("popstate", reset);
    return () => window.removeEventListener("popstate", reset);
  }, []);

  useEffect(() => {
    document.querySelector<HTMLElement>(".journey-root h1")?.focus({ preventScroll: true });
    // The finale's layer comes away once the last page is there underneath it.
    if (page === 3 && lift.current) { const off = lift.current; lift.current = null; requestAnimationFrame(off); }
  }, [page]);
  useEffect(() => () => lift.current?.(), []);

  useEffect(() => {
    if (!popup || !dialog.current) return;
    if (!dialog.current.open) {
      dialog.current.showModal();
      openCard(dialog.current);
    }
    if (step === stops.length - 1 && canSubmit) warmSendOff(side === "bride" ? "toothless" : "coalball");
    dialog.current.scrollTop = 0;
    dialog.current.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
  }, [popup, step, fundOpen]);

  // The card folds back into its landmark before the map moves on.
  async function foldCard() {
    if (closing.current) return false;
    closing.current = true;
    try { if (dialog.current?.open) await closeCard(dialog.current); }
    finally { closing.current = false; }
    return true;
  }

  function go(next: number) {
    setPage(next);
    window.history.replaceState(null, "", next === 0 ? window.location.pathname : "#" + screens[next]);
    window.scrollTo(0, 0);
  }

  function previous() {
    if (pending) return;
    setError("");
    if (fundOpen) { setFundOpen(false); return; }
    if (popup) {
      void foldCard().then((done) => { if (done) setPopup(false); });
      return;
    }
    if (page === 3) { go(2); return; }
    if (page === 2 && step > 0) { setStep(step - 1); return; }
    go(Math.max(0, page - 1));
  }

  async function continueTrip(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 0 && (!name.trim() || !contact.trim())) {
      setError(personal ? t("Enter your email.", "请填写邮箱。") : t("Enter your name and email.", "请填写姓名和邮箱。"));
      return;
    }
    setError("");
    if (step < stops.length - 1) {
      if (await foldCard()) { setStep(step + 1); setPopup(false); }
      return;
    }
    if (!canSubmit) { if (await foldCard()) finishRun(); return; }
    if (pending) return;
    setPending(true); setError("");
    try {
      if (!demo) {
        const payload: Reply = { guests, companion: attends ? companion : emptyCompanion, note, revision, journey: { side, name, contact }, travel: attends ? travel : null, song: attends ? song : "" };
        const response = await fetch("/api/rsvp/" + encodeURIComponent(token ?? ""), {method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)});
        const data = await response.json() as {error?:string; invite?:Invite};
        if (!response.ok) throw new Error(data.error);
        if (data.invite) setRevision(data.invite.revision);
      }
      await foldCard();
      lift.current = await sendOff({ cat: side === "bride" ? "toothless" : "coalball", zh, caption: t("Your RSVP is on its way!", "回复已送达！") });
      setLanded(true);
      finishRun();
    } catch (e) { setError(replyError(e instanceof Error ? e.message : "", zh)); }
    finally { setPending(false); }
  }

  return <main className="journey-root">
    <div className="journey-top-tools">
      {page > 0 && <button className="journey-back" type="button" onClick={previous}>{t("Back", "返回")}</button>}
      <LanguageSwitch zh={zh} toggle={toggle} />
    </div>
    {page === 0 && <WelcomeHero zh={zh} config={config}>
      {invalid && <p className="journey-cover-notice" role="alert">{t("This invitation link is unavailable. Ask Maggie or Mayne for a new link.", "这个邀请链接不可用，请联系 Maggie 或 Mayne。")}</p>}
      <div className="game-title-actions">
        <button className="game-start" type="button" aria-label={t("Start the game and open the invitation", "开始游戏，打开请柬")} onClick={startGame}>
          {t("Start the journey", "开始旅程")} <span aria-hidden="true">→</span>
        </button>
      </div>
    </WelcomeHero>}
    {page === 1 && <section className="journey-choose">
      <h1 tabIndex={-1}>{t("Pick a cat to walk with", "选一只猫陪你走")}</h1>
      {!token && !invalid && <small>{t("Sample journey · Use sample details to try it.", "试玩模式 · 可以填示例信息体验。")}</small>}
      <div className="journey-characters">{(["bride","groom"] as const).map((choice) => <button key={choice} onClick={() => {
        if (choice !== side) setStep(0);
        setSide(choice); setPopup(false); go(2);
      }}><CatArt black={choice === "bride"} face/><strong>{choice === "bride" ? t("Toothless", "无牙") : t("Coalball", "煤球")}</strong>
      <span>{choice === "bride" ? t("Bride’s side", "新娘这边") : t("Groom’s side", "新郎这边")}</span>
      </button>)}</div>
    </section>}
    {page === 2 && <section className="journey-map">
      <StageGame paused={popup} stage={step} zh={zh}
        stops={stops.map((place) => ({ key: place.key, title: t(place.title, place.zh), x: place.x, y: place.y }))}
        catImg={side==="bride"?"/journey-toothless-walk.webp":"/journey-coltball-walk.webp"} onArrive={arrived} />
      {popup && <dialog ref={dialog} onCancel={(event) => { event.preventDefault(); if (event.target === event.currentTarget) previous(); }} className="journey-dialog" aria-labelledby="stop-title">
        {step === 4 && fundOpen
          ? <WeddingFund zh={zh} note={note} onNote={setNote} onReturn={previous} />
          : <form onSubmit={continueTrip}>
        <img className="journey-dialog-sticker" src={`/waypoint-${stop.key}.webp`} alt="" />
        <h2 id="stop-title" tabIndex={-1}>{t(stop.title,stop.zh)}</h2><p>{t(stop.story,stop.storyZh)}</p>
        {step === 0 && <>
          {personal && invitation && <p className="journey-personal">{t(`Hi ${invitation.guests[0]?.name}! This invitation was made just for you. Let’s RSVP along the way.`, `${invitation.guests[0]?.name}，你好！这份邀请是专门为你准备的，我们边走边回复出席吧。`)}</p>}
          {!personal && <label>{t("Your name", "你的姓名")}<input autoFocus required maxLength={100} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label>}
          <label>{t("Email", "邮箱")}<input autoFocus={personal} required type="email" maxLength={150} autoComplete="email" inputMode="email" value={contact} onChange={e=>setContact(e.target.value)}/></label>
        </>}
        {step === 1 && <>
          <fieldset className="journey-group">
            <legend>{t("Your party", "出席")}</legend>
            {names.map((guest,i)=><label key={i}>{guestName(i)} · {t("Will you attend?", "是否出席？")}<select required value={guests[i].status === "pending" ? "" : guests[i].status} onChange={e=>setGuests(guests.map((g,j)=>j===i?{...g,status:e.target.value as "yes"|"no"}:g))}><option value="">{t("Please choose", "请选择")}</option><option value="yes">{t("Joyfully attending","会出席")}</option><option value="no">{t("Unable to attend","无法出席")}</option></select></label>)}
            {attends && <>
              <label>{t("Will you bring a plus-one?", "会带一位同行宾客（+1）吗？")}<select required aria-describedby="plus-one-hint" value={companion.status==="pending"?"":companion.status} onChange={e=>setCompanion({...companion,status:e.target.value as "yes"|"no"})}><option value="">{t("Please choose","请选择")}</option><option value="yes">{t("Yes","会")}</option><option value="no">{t("No","不会")}</option></select></label>
              <p className="journey-hint" id="plus-one-hint">{t("Not sure yet? Choose Yes for now. We order the meals by headcount, so we can’t add a seat later, but we can always take one away.", "还没确定的话，可以先选“会”。我们是按人数订餐的，之后不能再加人，但可以减人。")}</p>
              {companion.status==="yes"&&<label>{t("Plus-one name","同行宾客姓名")}<input required maxLength={100} value={companion.name} onChange={e=>setCompanion({...companion,name:e.target.value})}/></label>}
            </>}
          </fieldset>
          {attends && <fieldset className="journey-group">
            <legend>{t("Meals", "饮食")}</legend>
            <p className="journey-hint">{t("Any dietary restrictions or allergies? (optional)", "有饮食限制或过敏吗？（选填）")}</p>
            {guests.map((guest, i) => guest.status === "yes" && <label key={i}>{guestName(i)}<input maxLength={350} placeholder={t("e.g. vegetarian, nut allergy", "例如：素食、坚果过敏")} value={guest.dietary} onChange={e=>setGuests(guests.map((g,j)=>j===i?{...g,dietary:e.target.value}:g))}/></label>)}
            {companion.status === "yes" && <label>{companion.name || t("Your plus-one", "同行宾客")}<input maxLength={350} placeholder={t("e.g. vegetarian, nut allergy", "例如：素食、坚果过敏")} value={companion.dietary} onChange={e=>setCompanion({...companion,dietary:e.target.value})}/></label>}
          </fieldset>}
          {attends && <fieldset className="journey-group">
            <legend>{t("Getting there", "行程")}</legend>
            <ul className="journey-facts">
              <li>{t("Napa is about 1.5 hours from SFO and 2 hours from SJC.", "纳帕离旧金山机场（SFO）约 1.5 小时，离圣何塞机场（SJC）约 2 小时。")}</li>
              <li>{t(`We recommend arriving at least a day early, by ${dayBefore}.`, `建议至少提前一天到，也就是 ${dayBefore} 之前。`)}</li>
            </ul>
            <label>{t("When do you plan to arrive?", "你打算哪天到？")}<input type="date" value={travel.arrival} max={config.date || undefined} onChange={e=>setTravel({...travel,arrival:e.target.value})}/></label>
          </fieldset>}
        </>}
        {step === 2 && <>
          <p className="headshot-intro">{t("A little surprise: we’re making a one-of-a-kind gift for every guest at the wedding. Upload a clear, front-facing photo of yourself so we can make yours.", "小惊喜：我们会在婚礼上为每位宾客准备一份专属礼物。上传一张你本人清晰的正脸照，我们就能为你定制。")}</p>
          {!attends ? <p>{t("Since you can’t make it, no photo needed. Just continue.", "既然无法出席，就不用上传照片啦，直接继续吧。")}</p> : <div className="headshot-list">
            {guests.map((guest, i) => guest.status === "yes" && <HeadshotUpload key={i} slot={String(i)} zh={zh} token={token} demo={demo} closed={closed}
              name={guestName(i)} uploaded={Boolean(invitation?.photos?.includes(String(i)))} />)}
            {companion.status === "yes" && <HeadshotUpload slot="companion" zh={zh} token={token} demo={demo} closed={closed}
              name={companion.name || t("Your plus-one", "同行宾客")} uploaded={Boolean(invitation?.photos?.includes("companion"))} />}
          </div>}
          <p className="headshot-note">{t("Optional. Only Maggie & Mayne can see it.", "选填。照片只有 Maggie 和 Mayne 能看到。")}</p>
        </>}
        {step === 3 && <>
          {attends && <label className="journey-song">{t("A song you want to hear at our afterparty (please dance!)", "afterparty 上你想听哪首歌？")}<input maxLength={200} placeholder={t("Song and artist", "歌名和歌手")} value={song} onChange={e=>setSong(e.target.value)}/></label>}
          <label>{t("A note for Maggie & Mayne (optional)","想对 Maggie 和 Mayne 说的话（选填）")}<textarea maxLength={800} value={note} onChange={e=>setNote(e.target.value)}/></label>
        </>}
        {step === 4 && <>
          <p className="journey-tip">{t("Celebrating with you is the best gift. If you’d like to give something too, our wedding fund and gift registry are here.", "能和你一起庆祝，就是最好的礼物。如果还想送点什么，可以看看我们的新婚基金和礼物清单。")}</p>
          <a className="journey-button game-secondary journey-registry" href="/registry" target="_blank" rel="noreferrer">{t("Open the gift registry", "打开礼物清单")} <span aria-hidden="true">↗</span></a>
        </>}
        {step === 4 && <button type="button" className="fund-link" onClick={() => setFundOpen(true)}>
          <svg width="29" height="22" viewBox="0 0 29 22" fill="none" aria-hidden="true">
            <rect x="1" y="2" width="27" height="19" rx="3" fill="#f3e0d2" stroke="currentColor"/>
            <path d="M2 4L14.5 14 27 4" stroke="currentColor"/>
            <path d="M14.5 17C2 9 12 5 14.5 10 17 5 27 9 14.5 17" fill="var(--pink)"/>
          </svg>
          {t("Our Wedding Fund", "我们的新婚基金")}<span aria-hidden="true">›</span>
        </button>}

        {step === 5 && <dl className="journey-review">
          <div><dt>{t("Name & contact", "姓名与联系方式")}</dt><dd>{[name, contact].filter(Boolean).join(" · ")}</dd></div>
          <div><dt>{t("Attendance", "出席")}</dt><dd>{names.map((guest,i)=> <span key={i}>{guestName(i)} — {guests[i].status==="yes"?t("Attending","出席"):t("Unable to attend","无法出席")}</span>)}{attends && companion.status === "yes" && <span>{companion.name}</span>}</dd></div>
          {attends && song && <div><dt>{t("Afterparty song", "afterparty 歌曲")}</dt><dd>{song}</dd></div>}
          {attends && travel.arrival && <div><dt>{t("Arriving", "到达日期")}</dt><dd>{dateLabel(travel.arrival, zh)}</dd></div>}
        </dl>}
        {error && <p role="alert">{error}</p>}
        <div className="journey-dialog-actions">
          <button type="button" className="journey-back" disabled={pending} onClick={previous}>{t("Back", "返回")}</button>
          <button className="journey-button" disabled={pending}>{pending?t("Saving…","保存中…"):step===stops.length-1&&canSubmit?t("Finish & RSVP","完成并提交 RSVP"):t("Continue","继续")}</button>
        </div>
      </form>}</dialog>}
    </section>}
    {page === 3 && <section className="journey-end" data-arrive={landed || undefined} onAnimationEnd={(e) => { if (e.target === e.currentTarget.lastElementChild) setLanded(false); }}>
      <div className="journey-end-cats"><CatArt black mine={side === "bride"}/><CatArt black={false} mine={side === "groom"}/></div><h1 tabIndex={-1}>{attends ? t("See you in April!","四月见！") : t("Thank you!","谢谢你！")}</h1>
      <p>{t("Thank you for walking through our story with us.","谢谢你陪我们走过这段旅程。")}<br/>{attends ? t("We can’t wait to celebrate with you.","等不及和你一起庆祝啦。") : t("Sending love from Maggie & Mayne.","Maggie 和 Mayne 送上祝福。")}</p>
      <p role="status">{demo?t("This was a sample invitation. Nothing was sent.","这是示例邀请，没有发送任何内容。"):closed?t("RSVP is closed.","RSVP 已截止。"):token?t("Your RSVP has been saved.","你的 RSVP 已保存。"):t("Use your personal invitation link to send your RSVP.","请用专属邀请链接提交 RSVP。")}</p>
      <div className="game-end-actions">
        <Link className="journey-button" href="/registry">{t("Gift registry","礼物清单")}</Link>
        <Link className="journey-button game-secondary" href="/#details">{t("Wedding details","婚礼信息")}</Link>
      </div>
      {token && !closed && <button className="journey-link" onClick={() => { setStep(0); go(2); }}>{t("Edit your RSVP","修改 RSVP")}</button>}
    </section>}
  </main>;
}
