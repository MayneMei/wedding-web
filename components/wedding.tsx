"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { dateLabel, emptyCompanion, type GuestSettings, type Invite, type Reply } from "@/lib/wedding-shared";
import { useWeddingLanguage } from "./wedding-guest-ui";
import { replyError } from "./reply-form";
import { HeadshotUpload } from "./headshot-upload";
import { WelcomeHero } from "./welcome-hero";
import "./journey.css";
import "./story.css";

const stops = [
  { key:"ann-arbor", title:"Ann Arbor", zh:"安娜堡", story:"Where we met and got together.", storyZh:"我们相遇、走到一起的地方。", x:11, y:67.5 },
  { key:"china", title:"Guangzhou & Xiamen", zh:"广州与厦门", story:"Our first trip together, from Guangzhou dim sum and lemon tea to Gulangyu.", storyZh:"第一次一起旅行，从广州的肠粉、点心和柠檬茶，到厦门的鼓浪屿。", x:27, y:43.5 },
  { key:"japan", title:"Japan", zh:"日本", story:"Our first trip abroad together, with yakiniku and sushi.", storyZh:"我们第一次一起出国旅行，一起吃烤肉和寿司。", x:41, y:71 },
  { key:"europe", title:"Europe", zh:"欧洲", story:"From Barcelona to the Swiss Alps and Paris, with croissants along the way.", storyZh:"从巴塞罗那到瑞士雪山，再到巴黎。走累了就停下来吃个可颂。", x:56, y:43 },
  { key:"hollywood", title:"Los Angeles", zh:"洛杉矶", story:"Maggie moved to Los Angeles first to do her master’s at USC, while Mayne was interning in the Bay Area.", storyZh:"Maggie 先到洛杉矶，在 USC 读硕士。那时 Mayne 在湾区实习。", x:73.5, y:69.4 },
  { key:"bay-area", title:"Bay Area", zh:"湾区", story:"Across the Golden Gate, where we call home now.", storyZh:"沿着金门大桥，来到我们现在生活的湾区。", x:88.7, y:44.9 },
] as const;


function CatArt({ black, face = false }: { black: boolean; face?: boolean }) {
  return <img className="journey-cat-art" alt="" draggable={false}
    src={`/journey-${black ? "toothless" : "coltball"}-${face ? "portrait" : "walk"}.webp`} />;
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
  const card = useRef<HTMLFormElement>(null);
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
  const names = invitation?.guests ?? demoGuests;
  // The first guest is whoever is filling this in: show the name they gave (from their link, or typed).
  // The day before the wedding, for the "arrive a day early" tip.
  const dayBefore = config.date ? dateLabel(new Date(Date.parse(`${config.date}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10), zh) : "";
  const guestName = (i: number) => i === 0 && name.trim() ? name.trim() : names[i]?.name ?? "";
  const canSubmit = Boolean(demo || token) && !closed && !invalid;
  const attends = guests.some(({status}) => status === "yes");
  const stop = stops[step];

  function start() { go(1); }

  function finishRun() { go(3); }
  useEffect(() => {
    const reset = () => { setPage(0); };
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
    window.addEventListener("popstate", reset);
    return () => window.removeEventListener("popstate", reset);
  }, []);

  useEffect(() => {
    document.querySelector<HTMLElement>(".journey-root h1")?.focus({ preventScroll: true });
  }, [page]);

  // Each new page of the storybook starts at the top, with focus on its title.
  useEffect(() => {
    if (page !== 2) return;
    window.scrollTo({ top: 0 });
    card.current?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
  }, [page, step]);

  function go(next: number) {
    setPage(next);
    window.history.replaceState(null, "", next === 0 ? window.location.pathname : "#" + screens[next]);
    window.scrollTo(0, 0);
  }

  function previous() {
    if (pending) return;
    setError("");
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
    if (step < stops.length - 1) { setStep(step + 1); return; }
    if (!canSubmit) { finishRun(); return; }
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
      finishRun();
    } catch (e) { setError(replyError(e instanceof Error ? e.message : "", zh)); }
    finally { setPending(false); }
  }

  const sceneKey = `${page}-${step}`;
  return <main className="journey-root">
    <div className="journey-top-tools">
      {page > 0 && <button className="journey-back" type="button" onClick={previous}>{t("Back", "返回")}</button>}
      <button className="journey-language" type="button" onClick={toggle} aria-label={t("Switch to Chinese", "切换到英文")}>{zh ? "EN" : "中文"}</button>
    </div>
    {page === 0 && <WelcomeHero zh={zh} config={config}>
      {invalid && <p className="journey-cover-notice" role="alert">{t("This invitation link is unavailable. Ask Maggie or Mayne for a new link.", "这个邀请链接不可用，请联系 Maggie 或 Mayne。")}</p>}
      <div className="game-title-actions">
        <button className="game-start" type="button" aria-label={t("Open the invitation", "打开请柬")} onClick={start}>
          {t("Open the invitation", "打开请柬")} <span aria-hidden="true">→</span>
        </button>
      </div>
    </WelcomeHero>}
    {page === 1 && <section className="journey-choose story-choose">
      <h1 tabIndex={-1}>{t("Which side are you on?", "你是哪一边的宾客？")}</h1>
      <p className="story-choose-note">{t("Pick a cat to walk you through our story.", "选一只猫，陪你走一遍我们的故事。")}</p>
      {!token && !invalid && <small>{t("Sample invitation · Nothing you enter here is sent.", "示例邀请 · 这里填的内容不会发送。")}</small>}
      <div className="journey-characters">{(["bride","groom"] as const).map((choice) => <button key={choice} className={side === choice ? "is-picked" : ""} onClick={() => {
        if (choice !== side) setStep(0);
        setSide(choice); go(2);
      }}><CatArt black={choice === "bride"} face/><strong>{choice === "bride" ? t("Toothless", "无牙") : t("Coalball", "煤球")}</strong>
      <span>{choice === "bride" ? t("Bride’s side", "新娘这边") : t("Groom’s side", "新郎这边")}</span>
      </button>)}</div>
    </section>}
    {page === 2 && <section className="story" aria-labelledby="stop-title">
      <ol className="story-dots" aria-label={t(`Stop ${step + 1} of ${stops.length}`, `第 ${step + 1} 站，共 ${stops.length} 站`)}>
        {stops.map((place, i) => <li key={place.key} className={i < step ? "is-done" : i === step ? "is-here" : ""} />)}
      </ol>
      {/* The picture half: the stop's hand-drawn sticker paints itself in while the two cats walk over to it. */}
      <div className="story-scene" key={sceneKey} aria-hidden="true">
        <img className="story-sticker" src={`/waypoint-${stop.key}.webp`} alt="" />
        <span className="story-spark s1">✦</span><span className="story-spark s2">✧</span><span className="story-spark s3">✦</span>
        <svg className="story-path" viewBox="0 0 400 60" preserveAspectRatio="none">
          <path d="M-10 38 C 60 10, 120 58, 200 34 S 330 14, 410 30" />
        </svg>
        <div className={side === "bride" ? "story-cats" : "story-cats is-groom"}>
          <img className="story-cat lead" src={side === "bride" ? "/journey-toothless-walk.webp" : "/journey-coltball-walk.webp"} alt="" />
          <img className="story-cat follow" src={side === "bride" ? "/journey-coltball-walk.webp" : "/journey-toothless-walk.webp"} alt="" />
        </div>
      </div>
      <form className="journey-dialog story-card" ref={card} onSubmit={continueTrip} key={`card-${sceneKey}`}>
        <p className="journey-kicker">{t("Stop", "第")} {step+1} {t("of", "站，共")} {stops.length} {zh ? "站" : ""}</p>
        <h2 id="stop-title" tabIndex={-1}>{t(stop.title,stop.zh)}</h2>
        <p className="story-text">{t(stop.story,stop.storyZh)}</p>
        {step === 0 && <>
          {personal && invitation && <p className="journey-personal">{t(`Hi ${invitation.guests[0]?.name}! This invitation was made just for you. Let’s RSVP along the way.`, `${invitation.guests[0]?.name}，你好！这份邀请是专门为你准备的，我们边走边回复出席吧。`)}</p>}
          {!personal && <label>{t("Your name", "你的姓名")}<input autoFocus required maxLength={100} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label>}
          <label>{t("Email", "邮箱")}<input autoFocus={personal} required type="email" maxLength={150} autoComplete="email" inputMode="email" value={contact} onChange={e=>setContact(e.target.value)}/></label>
        </>}
        {step === 1 && <>
          {names.map((guest,i)=><label key={i}>{guestName(i)} · {t("Will you attend?", "是否出席？")}<select required value={guests[i].status === "pending" ? "" : guests[i].status} onChange={e=>setGuests(guests.map((g,j)=>j===i?{...g,status:e.target.value as "yes"|"no"}:g))}><option value="">{t("Please choose", "请选择")}</option><option value="yes">{t("Joyfully attending","会出席")}</option><option value="no">{t("Unable to attend","无法出席")}</option></select></label>)}
          {attends && <><label>{t("Will you bring a plus-one?", "会带一位同行宾客（+1）吗？")}<select required value={companion.status==="pending"?"":companion.status} onChange={e=>setCompanion({...companion,status:e.target.value as "yes"|"no"})}><option value="">{t("Please choose","请选择")}</option><option value="yes">{t("Yes","会")}</option><option value="no">{t("No","不会")}</option></select></label>{companion.status==="yes"&&<label>{t("Plus-one name","同行宾客姓名")}<input required maxLength={100} value={companion.name} onChange={e=>setCompanion({...companion,name:e.target.value})}/></label>}</>}
          {attends && <div className="journey-dietary">
            <p>{t("🍜 Any dietary restrictions or allergies? (optional)", "🍜 有饮食限制或过敏吗？（选填）")}</p>
            {guests.map((guest, i) => guest.status === "yes" && <label key={i}>{guestName(i)}<input maxLength={350} placeholder={t("e.g. vegetarian, nut allergy", "例如：素食、坚果过敏")} value={guest.dietary} onChange={e=>setGuests(guests.map((g,j)=>j===i?{...g,dietary:e.target.value}:g))}/></label>)}
            {companion.status === "yes" && <label>{companion.name || t("Your plus-one", "同行宾客")}<input maxLength={350} placeholder={t("e.g. vegetarian, nut allergy", "例如：素食、坚果过敏")} value={companion.dietary} onChange={e=>setCompanion({...companion,dietary:e.target.value})}/></label>}
          </div>}
        </>}
        {step === 2 && <>
          <p className="headshot-intro">{t("📸 A little surprise: we’re making a one-of-a-kind gift for every guest at the wedding. Upload a clear, front-facing photo of yourself so we can make yours.", "📸 小惊喜：我们会在婚礼上为每位宾客准备一份专属礼物。上传一张你本人清晰的正脸照，我们就能为你定制。")}</p>
          {!attends ? <p>{t("Since you can’t make it, no photo needed. Just continue.", "既然无法出席，就不用上传照片啦，直接继续吧。")}</p> : <div className="headshot-list">
            {guests.map((guest, i) => guest.status === "yes" && <HeadshotUpload key={i} slot={String(i)} zh={zh} token={token} demo={demo} closed={closed}
              name={guestName(i)} uploaded={Boolean(invitation?.photos?.includes(String(i)))} />)}
            {companion.status === "yes" && <HeadshotUpload slot="companion" zh={zh} token={token} demo={demo} closed={closed}
              name={companion.name || t("Your plus-one", "同行宾客")} uploaded={Boolean(invitation?.photos?.includes("companion"))} />}
          </div>}
          <p className="headshot-note">{t("Optional. Only Maggie & Mayne can see it.", "选填。照片只有 Maggie 和 Mayne 能看到。")}</p>
        </>}
        {step === 3 && <>
          {attends && <label className="journey-song">{t("🎶 A song you want to hear at our afterparty (please dance!)", "🎶 afterparty 上你想听哪首歌？")}<input maxLength={200} placeholder={t("Song and artist", "歌名和歌手")} value={song} onChange={e=>setSong(e.target.value)}/></label>}
          <label>{t("A note for Maggie & Mayne (optional)","想对 Maggie 和 Mayne 说的话（选填）")}<textarea maxLength={800} value={note} onChange={e=>setNote(e.target.value)}/></label>
        </>}
        {step === 4 && (!attends
          ? <p>{t("Since you can’t make it, no travel details needed. Just continue.", "既然无法出席，就不用填行程啦，直接继续吧。")}</p>
          : <>
            <p className="journey-tip">{t(`✈️ Coming from out of town? We recommend arriving at least a day early, by ${dayBefore}.`, `✈️ 从外地过来吗？建议至少提前一天到，也就是 ${dayBefore} 之前。`)}</p>
            <label>{t("Where are you traveling from?", "你从哪里过来？")}<input maxLength={120} autoComplete="address-level2" placeholder={t("e.g. Ann Arbor, MI or Shanghai", "例如：安娜堡、上海")} value={travel.from} onChange={e=>setTravel({...travel,from:e.target.value})}/></label>
            <label>{t("When do you plan to arrive?", "你打算哪天到？")}<input type="date" value={travel.arrival} max={config.date || undefined} onChange={e=>setTravel({...travel,arrival:e.target.value})}/></label>
          </>)}
        {step === 5 && <dl className="journey-review">
          <div><dt>{t("Name & contact", "姓名与联系方式")}</dt><dd>{[name, contact].filter(Boolean).join(" · ")}</dd></div>
          <div><dt>{t("Attendance", "出席")}</dt><dd>{names.map((guest,i)=> <span key={i}>{guestName(i)} — {guests[i].status==="yes"?t("Attending","出席"):t("Unable to attend","无法出席")}</span>)}{attends && companion.status === "yes" && <span>{companion.name}</span>}</dd></div>
          {attends && song && <div><dt>{t("Afterparty song", "afterparty 歌曲")}</dt><dd>{song}</dd></div>}
          {attends && (travel.from || travel.arrival) && <div><dt>{t("Travel", "行程")}</dt><dd>{[travel.from, travel.arrival && dateLabel(travel.arrival, zh)].filter(Boolean).join(" · ")}</dd></div>}
        </dl>}
        {error && <p role="alert" className="story-error">{error}</p>}
        <div className="journey-dialog-actions">
          <button type="button" className="journey-back" disabled={pending} onClick={previous}>{t("Back", "返回")}</button>
          <button className="journey-button" disabled={pending}>{pending ? t("Saving…","保存中…") : step === stops.length - 1 && canSubmit ? t("Finish & RSVP","完成并提交 RSVP") : t("Next page","下一页")} →</button>
        </div>
      </form>
    </section>}
    {page === 3 && <section className="journey-end story-end">
      <div className="story-confetti" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <span key={i} style={{ "--i": i } as React.CSSProperties}>{i % 3 ? "♥" : "✦"}</span>)}</div>
      <div className="journey-end-cats story-end-cats"><CatArt black/><CatArt black={false}/></div>
      <h1 tabIndex={-1}>{attends ? t("See you in April!", "四月见！") : t("Thank you!", "谢谢你！")}</h1>
      <p>{t("Thank you for walking through our story with us.", "谢谢你陪我们走过这段故事。")}<br/>{attends ? t("We can’t wait to celebrate with you.", "等不及和你一起庆祝啦。") : t("We’ll miss you. Sending love from Maggie & Mayne.", "会想你的。Maggie 和 Mayne 送上祝福。")}</p>
      <p role="status" className="story-status">{demo?t("This was a sample invitation. Nothing was sent.","这是示例邀请，没有发送任何内容。"):closed?t("RSVP is closed.","RSVP 已截止。"):token?t("Your RSVP has been saved.","你的 RSVP 已保存。"):t("Use your personal invitation link to send your RSVP.","请用专属邀请链接提交 RSVP。")}</p>
      <div className="story-end-actions">
        <Link className="journey-button" href="/registry">{t("Gift registry","礼物清单")}</Link>
        <Link className="journey-button story-secondary" href="/#details">{t("Wedding details","婚礼信息")}</Link>
      </div>
      {token && !closed && <button className="journey-link" onClick={() => { setStep(0); go(2); }}>{t("Edit your RSVP","修改 RSVP")}</button>}
    </section>}
  </main>;
}
