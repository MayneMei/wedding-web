"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { dateLabel, emptyCompanion, storyText, type GuestSettings, type Invite, type Reply} from "@/lib/wedding-shared";
import { LanguageSwitch, useWeddingLanguage } from "./wedding-guest-ui";
import { replyError } from "./reply-form";
import { HeadshotUpload } from "./headshot-upload";
import { WelcomeHero } from "./welcome-hero";
import "./journey.css";
import "./game.css";
import { WeddingFund } from "./wedding-fund";
import "./wedding-fund.css";
import { StageGame } from "./stage-game";
import { closeCard, openCard } from "./stop-transition";
import { sendOff, warmSendOff } from "./send-off";
import { INVITE_KEY } from "./album";

const stops = [
  { key:"ann-arbor", title:"Ann Arbor", zh:"安娜堡", x:11, y:67.5 },
  { key:"china", title:"Guangzhou & Xiamen", zh:"广州与厦门", x:27, y:43.5 },
  { key:"japan", title:"Japan", zh:"日本", x:41, y:71 },
  { key:"europe", title:"Europe", zh:"欧洲", x:56, y:43 },
  { key:"hollywood", title:"Los Angeles", zh:"洛杉矶", x:73.5, y:69.4 },
  { key:"bay-area", title:"Bay Area", zh:"湾区", x:88.7, y:44.9 },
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
  // The album on the home page knows this guest from now on, so they can add photos there.
  useEffect(() => {
    if (!token || invalid) return;
    try { localStorage.setItem(INVITE_KEY, token); } catch { /* the album then only browses */ }
  }, [token, invalid]);
  useEffect(() => {
    const reset = () => { setPage(0); setPopup(false); };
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
  }, [popup, step]);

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
      setError(personal ? t("Please enter your email.", "请填写邮箱。") : t("Please enter your name and email.", "请填写姓名和邮箱。"));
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
      lift.current = await sendOff({ cat: side === "bride" ? "toothless" : "coalball", zh, caption: t("Your RSVP is on its way!", "回复已送出！") });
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
      {invalid && <p className="journey-cover-notice" role="alert">{t("This link doesn’t work anymore. Ask Maggie or Mayne to send you a new one.", "此链接已失效，请联系 Maggie 或 Mayne 获取新链接。")}</p>}
      <div className="game-title-actions">
        <button className="game-start" type="button" aria-label={t("Start the game and open the invitation", "开始游戏，打开请柬")} onClick={startGame}>
          {t("Start the journey", "出发吧")} <span aria-hidden="true">→</span>
        </button>
      </div>
    </WelcomeHero>}
    {page === 1 && <section className="journey-choose">
      <h1 tabIndex={-1} className={zh ? "is-zh" : undefined}>{t("Pick a cat to walk with", "选一只猫，陪你一路走")}</h1>
      {!token && !invalid && <small>{t("Sample journey · Make up any details to try it out.", "试玩版 · 可填写任意信息体验。")}</small>}
      <div className="journey-characters">{(["bride","groom"] as const).map((choice) => <button key={choice} onClick={() => {
        if (choice !== side) setStep(0);
        setSide(choice); setPopup(false); go(2);
      }}><CatArt black={choice === "bride"} face/><strong>{choice === "bride" ? t("Toothless", "无牙") : t("Coalball", "煤球")}</strong>
      <span>{choice === "bride" ? t("Bride’s side", "女方亲友") : t("Groom’s side", "男方亲友")}</span>
      </button>)}</div>
    </section>}
    {page === 2 && <section className="journey-map">
      <StageGame paused={popup} stage={step} zh={zh}
        stops={stops.map((place) => ({ key: place.key, title: t(place.title, place.zh), x: place.x, y: place.y }))}
        catImg={side==="bride"?"/journey-toothless-walk.webp":"/journey-coltball-walk.webp"} onArrive={arrived} />
      {popup && <dialog ref={dialog} onCancel={(event) => { event.preventDefault(); if (event.target === event.currentTarget) previous(); }} className="journey-dialog" aria-labelledby="stop-title"><form onSubmit={continueTrip}>
        <img className="journey-dialog-sticker" src={`/waypoint-${stop.key}.webp`} alt="" />
        <h2 id="stop-title" tabIndex={-1}>{t(stop.title,stop.zh)}</h2><p>{storyText(config, stop.key, zh)}</p>
        {step === 0 && <>
          {personal && invitation && <p className="journey-personal">{t(`Hi ${invitation.guests[0]?.name}! We made this invitation just for you. Let’s RSVP as we go.`, `${invitation.guests[0]?.name}，你好！这份请柬专为你准备，让我们一边走，一边完成回复。`)}</p>}
          {!personal && <label>{t("Your name", "你的姓名")}<input autoFocus required maxLength={100} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label>}
          <label>{t("Email", "邮箱")}<input autoFocus={personal} required type="email" maxLength={150} autoComplete="email" inputMode="email" value={contact} onChange={e=>setContact(e.target.value)}/></label>
        </>}
        {step === 1 && <>
          <fieldset className="journey-group">
            <legend>{t("Your party", "出席人员")}</legend>
            {names.map((guest,i)=><label key={i}>{guestName(i)} · {t("Will you be there?", "能否出席？")}<select required value={guests[i].status === "pending" ? "" : guests[i].status} onChange={e=>setGuests(guests.map((g,j)=>j===i?{...g,status:e.target.value as "yes"|"no"}:g))}><option value="">{t("Please choose", "请选择")}</option><option value="yes">{t("Joyfully attending","欣然出席")}</option><option value="no">{t("Sadly, can’t make it","遗憾无法出席")}</option></select></label>)}
            {attends && <>
              <label>{t("Bringing a plus-one?", "是否携带一位同伴（+1）？")}<select required aria-describedby="plus-one-hint" value={companion.status==="pending"?"":companion.status} onChange={e=>setCompanion({...companion,status:e.target.value as "yes"|"no"})}><option value="">{t("Please choose","请选择")}</option><option value="yes">{t("Yes","携带")}</option><option value="no">{t("No","不携带")}</option></select></label>
              <p className="journey-hint" id="plus-one-hint">{t("Not sure yet? Say yes for now. Catering is booked by headcount, so we can always drop a seat later, but we can’t add one.", "如果尚未确定，请先选择“携带”。餐食按人数预订，之后可以减少，但无法再增加。")}</p>
              {companion.status==="yes"&&<label>{t("Your plus-one’s name","同伴姓名")}<input required maxLength={100} value={companion.name} onChange={e=>setCompanion({...companion,name:e.target.value})}/></label>}
            </>}
          </fieldset>
          {attends && <fieldset className="journey-group">
            <legend>{t("Meals", "用餐")}</legend>
            <p className="journey-hint">{t("Anything you can’t eat, or any allergies? (optional)", "是否有饮食忌口或过敏？（选填）")}</p>
            {guests.map((guest, i) => guest.status === "yes" && <label key={i}>{guestName(i)}<input maxLength={350} placeholder={t("e.g. vegetarian, nut allergy", "例如：素食、坚果过敏")} value={guest.dietary} onChange={e=>setGuests(guests.map((g,j)=>j===i?{...g,dietary:e.target.value}:g))}/></label>)}
            {companion.status === "yes" && <label>{companion.name || t("Your plus-one", "你的同伴")}<input maxLength={350} placeholder={t("e.g. vegetarian, nut allergy", "例如：素食、坚果过敏")} value={companion.dietary} onChange={e=>setCompanion({...companion,dietary:e.target.value})}/></label>}
          </fieldset>}
          {attends && <fieldset className="journey-group">
            <legend>{t("Getting there", "交通")}</legend>
            <ul className="journey-facts">
              <li>{t("Napa is about a 1.5-hour drive from SFO and 2 hours from SJC.", "从旧金山机场（SFO）开车到纳帕大约 1.5 小时，从圣何塞机场（SJC）大约 2 小时。")}</li>
              <li>{t(`We’d suggest getting in at least a day early, by ${dayBefore}.`, `建议至少提前一天抵达，即 ${dayBefore} 或更早。`)}</li>
            </ul>
            <label>{t("When are you getting in?", "预计哪天抵达？")}<input type="date" value={travel.arrival} max={config.date || undefined} onChange={e=>setTravel({...travel,arrival:e.target.value})}/></label>
          </fieldset>}
        </>}
        {step === 2 && <>
          <p className="headshot-intro">{t("A little surprise: we’re making something one-of-a-kind for every guest. Send us a clear photo of your face, looking at the camera, so we can make yours.", "一个小惊喜：我们为每位来宾准备了一份独一无二的礼物。请上传一张清晰的正脸照，以便我们为你定制。")}</p>
          {!attends ? <p>{t("Since you can’t make it, you can skip this one.", "无法出席的话，无需上传照片，直接继续即可。")}</p> : <div className="headshot-list">
            {guests.map((guest, i) => guest.status === "yes" && <HeadshotUpload key={i} slot={String(i)} zh={zh} token={token} demo={demo} closed={closed}
              name={guestName(i)} uploaded={Boolean(invitation?.photos?.includes(String(i)))} />)}
            {companion.status === "yes" && <HeadshotUpload slot="companion" zh={zh} token={token} demo={demo} closed={closed}
              name={companion.name || t("Your plus-one", "你的同伴")} uploaded={Boolean(invitation?.photos?.includes("companion"))} />}
          </div>}
          <p className="headshot-note">{t("Optional, and only Maggie & Mayne will see it.", "选填。照片仅 Maggie 和 Mayne 可见。")}</p>
        </>}
        {step === 3 && <>
          {attends && <label className="journey-song">{t("A song you want to hear at our afterparty (please dance!)", "afterparty 上想听哪首歌？（届时一起跳舞吧！）")}<input maxLength={200} placeholder={t("Song and artist", "歌名和歌手")} value={song} onChange={e=>setSong(e.target.value)}/></label>}
          <label>{t("A note for Maggie & Mayne (optional)","想对 Maggie 和 Mayne 说的话（选填）")}<textarea maxLength={800} value={note} onChange={e=>setNote(e.target.value)}/></label>
        </>}
        {step === 4 && <WeddingFund zh={zh} note={note} onNote={setNote} />}
        {step === 5 && <dl className="journey-review">
          <div><dt>{t("Name & contact", "姓名和邮箱")}</dt><dd>{[name, contact].filter(Boolean).join(" · ")}</dd></div>
          <div><dt>{t("Attendance", "出席情况")}</dt><dd>{names.map((guest,i)=> <span key={i}>{guestName(i)} — {guests[i].status==="yes"?t("Attending","出席"):t("Can’t make it","无法出席")}</span>)}{attends && companion.status === "yes" && <span>{companion.name}</span>}</dd></div>
          {attends && song && <div><dt>{t("Afterparty song", "afterparty 点歌")}</dt><dd>{song}</dd></div>}
          {attends && travel.arrival && <div><dt>{t("Arriving", "到达日期")}</dt><dd>{dateLabel(travel.arrival, zh)}</dd></div>}
        </dl>}
        {error && <p role="alert">{error}</p>}
        <div className="journey-dialog-actions">
          <button type="button" className="journey-back" disabled={pending} onClick={previous}>{t("Back", "返回")}</button>
          <button className="journey-button" disabled={pending}>{pending?t("Saving…","保存中…"):step===stops.length-1&&canSubmit?t("Finish & RSVP","提交回复"):t("Continue","下一步")}</button>
        </div>
      </form></dialog>}
    </section>}
    {page === 3 && <section className="journey-end" data-arrive={landed || undefined} onAnimationEnd={(e) => { if (e.target === e.currentTarget.lastElementChild) setLanded(false); }}>
      <div className="journey-end-cats"><CatArt black mine={side === "bride"}/><CatArt black={false} mine={side === "groom"}/></div><h1 tabIndex={-1} className={zh ? "is-zh" : undefined}>{attends ? t("See you in April!","四月见！") : t("Thank you!","谢谢你！")}</h1>
      <p>{t("Thank you for walking through our story with us.","感谢你陪我们走过这段故事。")}<br/>{attends ? t("We can’t wait to celebrate with you.","期待与你在婚礼上相聚。") : t("We’ll miss you. Love, Maggie & Mayne.","我们会想念你的。Maggie 和 Mayne 敬上")}</p>
      <p role="status">{demo?t("This was a sample invitation, so nothing was sent.","这是试玩版，不会提交任何内容。"):closed?t("RSVPs are closed.","回复已经截止了。"):token?t("Got it! Your RSVP is saved.","你的回复已保存。"):t("To RSVP for real, use the personal link we sent you.","如需正式回复，请使用我们发给你的专属链接。")}</p>
      <div className="game-end-actions">
        {/* Plain links: this page keeps its screen in the hash, and a client-side hop to "/#…" could stall on it. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="journey-button" href="/#details">{t("Wedding details","婚礼信息")}</a>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="journey-button game-secondary" href="/#album">{t("Photo album","相册")}</a>
      </div>
      {token && !closed && <button className="journey-link" onClick={() => { setStep(0); go(2); }}>{t("Edit your RSVP","修改回复")}</button>}
    </section>}
  </main>;
}
