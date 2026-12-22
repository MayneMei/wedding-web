"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { dateLabel, emptyCompanion, storyText, type GuestSettings, type Invite, type Reply} from "@/lib/wedding-shared";
import { LanguageSwitch, useWeddingLanguage } from "./wedding-guest-ui";
import { CopyProvider } from "./copy-context";
import { copyFor } from "@/lib/copy";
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
    src={`/crayon/${black ? "toothless" : "coalball"}-idle.webp`} />;
}
const demoGuests = [{ name: "Alex", status: "pending", dietary: "" }] as const;
const screens = ["welcome","character","roadmap","next-adventure"] as const;

export default function Wedding({ config, invitation, token, demo = false, invalid = false, closed = false }: {
  config: GuestSettings; invitation?: Invite; token?: string; demo?: boolean; invalid?: boolean; closed?: boolean;
}) {
  const { zh, toggle } = useWeddingLanguage();
  const t = (en: string, cn: string) => zh ? cn : en;
  const c = copyFor(config.copy, zh);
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
  // Where the confirmation email went, if one was sent.
  const [emailed, setEmailed] = useState("");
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
        const payload: Reply = { guests, companion: attends ? companion : emptyCompanion, note, revision, journey: { side, name, contact }, travel: attends ? travel : null, song: attends ? song : "", lang: zh ? "zh" : "en" };
        const response = await fetch("/api/rsvp/" + encodeURIComponent(token ?? ""), {method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)});
        const data = await response.json() as {error?:string; invite?:Invite; emailed?:string|null};
        if (!response.ok) throw new Error(data.error);
        if (data.invite) setRevision(data.invite.revision);
        setEmailed(data.emailed ?? "");
      }
      await foldCard();
      lift.current = await sendOff({ cat: side === "bride" ? "toothless" : "coalball", zh, caption: c("end.flying") });
      setLanded(true);
      finishRun();
    } catch (e) { setError(replyError(e instanceof Error ? e.message : "", zh)); }
    finally { setPending(false); }
  }

  return <CopyProvider copy={config.copy}><main className="journey-root">
    <div className="journey-top-tools">
      {page > 0 && <button className="journey-back" type="button" onClick={previous}>{t("Back", "返回")}</button>}
      <LanguageSwitch zh={zh} toggle={toggle} />
    </div>
    {page === 0 && <WelcomeHero zh={zh} config={config}>
      {invalid && <p className="journey-cover-notice" role="alert">{c("start.invalid")}</p>}
      <div className="game-title-actions">
        <button className="game-start" type="button" aria-label={t("Start the game and open the invitation", "开始游戏，打开请柬")} onClick={startGame}>
          {c("start.button")} <span aria-hidden="true">→</span>
        </button>
      </div>
    </WelcomeHero>}
    {page === 1 && <section className="journey-choose">
      <h1 tabIndex={-1} className={zh ? "is-zh" : undefined}>{c("choose.title")}</h1>
      {!token && !invalid && <small>{c("choose.sample")}</small>}
      <div className="journey-characters">{(["bride","groom"] as const).map((choice) => <button key={choice} onClick={() => {
        if (choice !== side) setStep(0);
        setSide(choice); setPopup(false); go(2);
      }}><CatArt black={choice === "bride"} face/><strong>{choice === "bride" ? t("Toothless", "无牙") : t("Coalball", "煤球")}</strong>
      <span>{choice === "bride" ? c("choose.bride") : c("choose.groom")}</span>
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
          {personal && invitation && <p className="journey-personal">{c("card1.personal", { name: invitation.guests[0]?.name ?? "" })}</p>}
          {!personal && <label>{c("card1.name")}<input autoFocus required maxLength={100} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label>}
          <label>{c("card1.email")}<input autoFocus={personal} required type="email" maxLength={150} autoComplete="email" inputMode="email" value={contact} onChange={e=>setContact(e.target.value)}/></label>
        </>}
        {step === 1 && <>
          <fieldset className="journey-group">
            <legend>{c("party.legend")}</legend>
            {names.map((guest,i)=><label key={i}>{guestName(i)} · {c("party.question")}<select required value={guests[i].status === "pending" ? "" : guests[i].status} onChange={e=>setGuests(guests.map((g,j)=>j===i?{...g,status:e.target.value as "yes"|"no"}:g))}><option value="">{t("Please choose", "请选择")}</option><option value="yes">{c("party.yes")}</option><option value="no">{c("party.no")}</option></select></label>)}
            {attends && <>
              <label>{c("plusone.question")}<select required aria-describedby="plus-one-hint" value={companion.status==="pending"?"":companion.status} onChange={e=>setCompanion({...companion,status:e.target.value as "yes"|"no"})}><option value="">{t("Please choose","请选择")}</option><option value="yes">{c("plusone.yes")}</option><option value="no">{c("plusone.no")}</option></select></label>
              <p className="journey-hint" id="plus-one-hint">{c("plusone.hint")}</p>
              {companion.status==="yes"&&<label>{c("plusone.name")}<input required maxLength={100} value={companion.name} onChange={e=>setCompanion({...companion,name:e.target.value})}/></label>}
            </>}
          </fieldset>
          {attends && <fieldset className="journey-group">
            <legend>{c("meals.legend")}</legend>
            <p className="journey-hint">{c("meals.question")}</p>
            {guests.map((guest, i) => guest.status === "yes" && <label key={i}>{guestName(i)}<input maxLength={350} placeholder={c("meals.example")} value={guest.dietary} onChange={e=>setGuests(guests.map((g,j)=>j===i?{...g,dietary:e.target.value}:g))}/></label>)}
            {companion.status === "yes" && <label>{companion.name || c("plusone.fallback")}<input maxLength={350} placeholder={c("meals.example")} value={companion.dietary} onChange={e=>setCompanion({...companion,dietary:e.target.value})}/></label>}
          </fieldset>}
          {attends && <fieldset className="journey-group">
            <legend>{c("travel.legend")}</legend>
            <ul className="journey-facts">
              <li>{c("travel.drive")}</li>
              <li>{c("travel.early", { date: dayBefore })}</li>
            </ul>
            <label>{c("travel.question")}<input type="date" value={travel.arrival} max={config.date || undefined} onChange={e=>setTravel({...travel,arrival:e.target.value})}/></label>
          </fieldset>}
        </>}
        {step === 2 && <>
          <p className="headshot-intro">{c("photo.intro")}</p>
          {!attends ? <p>{c("photo.skip")}</p> : <div className="headshot-list">
            {guests.map((guest, i) => guest.status === "yes" && <HeadshotUpload key={i} slot={String(i)} zh={zh} token={token} demo={demo} closed={closed}
              name={guestName(i)} uploaded={Boolean(invitation?.photos?.includes(String(i)))} />)}
            {companion.status === "yes" && <HeadshotUpload slot="companion" zh={zh} token={token} demo={demo} closed={closed}
              name={companion.name || c("plusone.fallback")} uploaded={Boolean(invitation?.photos?.includes("companion"))} />}
          </div>}
          <p className="headshot-note">{c("photo.note")}</p>
        </>}
        {step === 3 && <>
          {attends && <label className="journey-song">{c("song.question")}<input maxLength={200} placeholder={c("song.example")} value={song} onChange={e=>setSong(e.target.value)}/></label>}
          <label>{c("note.question")}<textarea maxLength={800} value={note} onChange={e=>setNote(e.target.value)}/></label>
        </>}
        {step === 4 && <WeddingFund zh={zh} note={note} onNote={setNote} />}
        {step === 5 && <dl className="journey-review">
          <div><dt>{c("review.contact")}</dt><dd>{[name, contact].filter(Boolean).join(" · ")}</dd></div>
          <div><dt>{c("review.attendance")}</dt><dd>{names.map((guest,i)=> <span key={i}>{guestName(i)} — {guests[i].status==="yes"?c("review.attending"):c("review.notAttending")}</span>)}{attends && companion.status === "yes" && <span>{companion.name}</span>}</dd></div>
          {attends && song && <div><dt>{c("review.song")}</dt><dd>{song}</dd></div>}
          {attends && travel.arrival && <div><dt>{c("review.arriving")}</dt><dd>{dateLabel(travel.arrival, zh)}</dd></div>}
        </dl>}
        {error && <p role="alert">{error}</p>}
        <div className="journey-dialog-actions">
          <button type="button" className="journey-back" disabled={pending} onClick={previous}>{t("Back", "返回")}</button>
          <button className="journey-button" disabled={pending}>{pending?t("Saving…","保存中…"):step===stops.length-1&&canSubmit?c("review.submit"):t("Continue","下一步")}</button>
        </div>
      </form></dialog>}
    </section>}
    {page === 3 && <section className="journey-end" data-arrive={landed || undefined} onAnimationEnd={(e) => { if (e.target === e.currentTarget.lastElementChild) setLanded(false); }}>
      <div className="journey-end-cats"><CatArt black mine={side === "bride"}/><CatArt black={false} mine={side === "groom"}/></div><h1 tabIndex={-1} className={zh ? "is-zh" : undefined}>{attends ? c("end.titleYes") : c("end.titleNo")}</h1>
      <p>{c("end.thanks")}<br/>{attends ? c("end.yes") : c("end.no")}</p>
      <p role="status">{demo?t("This was a sample invitation, so nothing was sent.","这是试玩版，不会提交任何内容。"):closed?c("end.closed"):token?c("end.saved"):t("To RSVP for real, use the personal link we sent you.","如需正式回复，请使用我们发给你的专属链接。")}{emailed && !closed && <><br/>{c("end.emailed", { email: emailed })}</>}</p>
      <div className="game-end-actions">
        {/* Plain links: this page keeps its screen in the hash, and a client-side hop to "/#…" could stall on it. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="journey-button" href="/#details">{c("home.more")}</a>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="journey-button game-secondary" href="/#album">{c("end.album")}</a>
      </div>
      {token && !closed && <button className="journey-link" onClick={() => { setStep(0); go(2); }}>{c("end.edit")}</button>}
    </section>}
  </main></CopyProvider>;
}
