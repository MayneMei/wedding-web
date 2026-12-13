"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { sfx } from "./game-audio";
import {
  DEPTH, MAX_COMBO, POINTS, cats, clampY, keepsakes, pointOnRoute, stageDefs, toWorld,
  type CatId, type Point, type StageResult, type Vec,
} from "./game-levels";
import type { World } from "./world3d";

export type StopInfo = { key: string; title: string; x: number; y: number };
type Props = {
  stage: number;
  paused: boolean;
  zh: boolean;
  cat: CatId;
  catImg: string;
  stops: StopInfo[];
  stars: (number | undefined)[];
  start: Point;
  onClear: (result: StageResult) => void;
};
type Phase = "intro" | "count" | "play" | "clear";

const directions: { [key: string]: Vec } = {
  ArrowUp: { x: 0, z: -1 }, w: { x: 0, z: -1 }, ArrowDown: { x: 0, z: 1 }, s: { x: 0, z: 1 },
  ArrowLeft: { x: -1, z: 0 }, a: { x: -1, z: 0 }, ArrowRight: { x: 1, z: 0 }, d: { x: 1, z: 0 },
};
const BOUNDS = { minX: 1, maxX: 99, minZ: 15 * DEPTH, maxZ: 88 * DEPTH };
const fmt = (n: number) => n.toLocaleString("en-US");
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.z - b.z);

export function StageGame({ stage, paused, zh, cat, catImg, stops, stars, start, onClear }: Props) {
  const t = (en: string, cn: string) => zh ? cn : en;
  const def = stageDefs[stage];
  const stats = cats[cat];
  const [icon, keepsakeEn, keepsakeZh] = keepsakes[stage];
  const goalStop = stops[stage];
  const title = goalStop.title;

  const { x: sx, y: sy } = start;
  const layout = useMemo(() => {
    const start = { x: sx, y: sy };
    const goal = { x: goalStop.x, y: goalStop.y };
    const offset = (t: number, off: number) => { const p = pointOnRoute(stage, t); return toWorld({ x: p.x, y: clampY(p.y + off) }); };
    return {
      start: toWorld(start),
      goal: toWorld(goal),
      hearts: Array.from({ length: def.hearts }, (_, k) => toWorld(pointOnRoute(stage, .12 + .76 * (k + .5) / def.hearts))),
      item: toWorld({ x: (start.x + goal.x) / 2, y: Math.min(79, (start.y + goal.y) / 2 + (stage % 2 ? 9 : -10)) }),
      bonus: offset(def.bonus.t, def.bonus.off),
      powers: def.powers.map((power) => ({ kind: power.kind, pos: offset(power.t, power.off) })),
    };
  }, [def, stage, sx, sy, goalStop.x, goalStop.y]);

  const canvas = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const world = useRef<World | null>(null);
  const labelEls = useRef<(HTMLDivElement | null)[]>([]);
  const scoreEl = useRef<HTMLElement>(null);
  const comboEl = useRef<HTMLElement>(null);
  const stickEl = useRef<HTMLDivElement>(null);
  const knobEl = useRef<HTMLSpanElement>(null);
  const keys = useRef(new Set<string>());
  const target = useRef<Vec | null>(null);
  const stick = useRef<Vec | null>(null);
  const dragging = useRef(false);
  const [touch] = useState(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches);

  const [phase, setPhase] = useState<Phase>(stage === 0 ? "intro" : "count");
  const phaseRef = useRef(phase);
  const [attempt, setAttempt] = useState(0);
  const [count, setCount] = useState(3);
  const [carrying, setCarrying] = useState(false);
  const [hint, setHint] = useState(false);
  const [result, setResult] = useState<StageResult | null>(null);
  const [noWebGL, setNoWebGL] = useState(false);
  const [ready, setReady] = useState(false);
  const clear = useRef(onClear);
  const say = useRef(t);
  useEffect(() => {
    phaseRef.current = phase;
    clear.current = onClear;
    say.current = t;
  });

  function begin() {
    setCount(3);
    setPhase("count");
  }
  function retry() {
    sfx.select();
    setResult(null);
    setCarrying(false); setHint(false);
    setAttempt((a) => a + 1);
    begin();
  }

  // Build the 3D diorama once per stage. three.js is loaded lazily so the title screen stays light.
  useEffect(() => {
    let cancelled = false;
    let observer: ResizeObserver | undefined;
    import("./world3d").then(({ createWorld }) => {
      if (cancelled || !canvas.current) return;
      try {
        world.current = createWorld(canvas.current, {
          stage, stops, hearts: layout.hearts, bonus: layout.bonus, powers: layout.powers,
          hazards: [],
          item: layout.item, itemIcon: icon, goal: layout.goal, start: layout.start, catImg,
        });
      } catch {
        setNoWebGL(true);
        return;
      }
      const el = canvas.current;
      observer = new ResizeObserver(() => world.current?.resize());
      observer.observe(el);
      setReady(true);
    }).catch(() => { if (!cancelled) setNoWebGL(true); });
    return () => { cancelled = true; observer?.disconnect(); world.current?.dispose(); world.current = null; };
    // The stage's layout is fixed for the lifetime of this component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 3‑2‑1‑GO countdown.
  useEffect(() => {
    if (phase !== "count" || paused) return;
    sfx.count();
    let n = 3;
    const timer = window.setInterval(() => {
      n -= 1;
      setCount(n);
      sfx.count(n === 0);
      if (n < 0) { window.clearInterval(timer); phaseRef.current = "play"; setPhase("play"); }
    }, 600);
    return () => window.clearInterval(timer);
  }, [phase, paused, attempt]);

  // Main game loop.
  useEffect(() => {
    const w = world.current;
    if (paused || !w) return;
    const overlay = layer.current!;
    const held = keys.current;
    const s = {
      p: { ...layout.start }, got: false, done: false, dir: { x: 1, z: 0 }, face: 1,
      hearts: layout.hearts.map(() => false), powers: layout.powers.map(() => false), bonus: false,
      score: 0, combo: 0, comboTimer: 0, bestCombo: 0, speedT: 0, hinted: false, walking: false,
    };
    w.reset();
    if (scoreEl.current) scoreEl.current.textContent = "0";
    target.current = null;

    let frame = 0, last = 0;

    function place(el: HTMLElement, pos: Vec, y: number) {
      const at = w!.project(pos, y);
      el.style.left = at.x + "px";
      el.style.top = at.y + "px";
    }
    function pop(pos: Vec, text: string, kind = "", y = 4) {
      const el = document.createElement("span");
      el.className = "game-pop " + kind;
      el.textContent = text;
      place(el, pos, y);
      el.addEventListener("animationend", () => el.remove());
      overlay.appendChild(el);
    }
    function burst(pos: Vec, symbol: string, y = 1.5) {
      for (let i = 0; i < 8; i++) {
        const el = document.createElement("span");
        const angle = (Math.PI * 2 * i) / 8 + Math.random() * .5;
        el.className = "game-spark";
        el.textContent = symbol;
        place(el, pos, y);
        el.style.setProperty("--dx", Math.cos(angle) * (38 + Math.random() * 28) + "px");
        el.style.setProperty("--dy", Math.sin(angle) * (38 + Math.random() * 28) + "px");
        el.addEventListener("animationend", () => el.remove());
        overlay.appendChild(el);
      }
    }
    function addScore(points: number) {
      s.score += points;
      if (scoreEl.current) {
        scoreEl.current.textContent = fmt(s.score);
        scoreEl.current.classList.remove("is-bump");
        void scoreEl.current.offsetWidth;
        scoreEl.current.classList.add("is-bump");
      }
    }
    function showCombo() {
      if (!comboEl.current) return;
      comboEl.current.textContent = s.combo > 1 ? `×${s.combo} COMBO` : "";
      comboEl.current.dataset.level = String(s.combo);
    }
    function key(e: KeyboardEvent, down: boolean) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (!directions[k] || phaseRef.current !== "play") return;
      e.preventDefault();
      if (down) { held.add(k); target.current = null; } else held.delete(k);
    }
    const press = (e: KeyboardEvent) => key(e, true), release = (e: KeyboardEvent) => key(e, false);
    const blur = () => { held.clear(); target.current = null; stick.current = null; };

    function finish() {
      s.done = true;
      const hearts = s.hearts.filter(Boolean).length;
      const r: StageResult = {
        score: s.score,
        stars: 1 + (hearts === layout.hearts.length ? 1 : 0) + (s.bonus ? 1 : 0),
        hearts, totalHearts: layout.hearts.length, bonus: s.bonus, bestCombo: s.bestCombo,
      };
      burst(layout.goal, "🎉", 4);
      sfx.clear();
      setResult(r);
      phaseRef.current = "clear";
      setPhase("clear");
    }

    function tick(now: number) {
      const dt = Math.min((now - (last || now)) / 1000, .1);
      last = now;
      const p = s.p;
      const playing = phaseRef.current === "play" && !s.done;
      const bait = layout.item;

      s.walking = false;
      if (playing) {
        s.speedT = Math.max(0, s.speedT - dt);
        s.comboTimer = Math.max(0, s.comboTimer - dt);
        if (s.comboTimer === 0 && s.combo) { s.combo = 0; showCombo(); }

        let dx = 0, dz = 0;
        held.forEach((k) => { dx += directions[k].x; dz += directions[k].z; });
        let step = stats.speed * (s.speedT > 0 ? 1.45 : 1) * dt;
        if (target.current) {
          dx = target.current.x - p.x;
          dz = target.current.z - p.z;
          step = Math.min(step, Math.hypot(dx, dz));
          if (step < .01) target.current = null;
        }
        if (stick.current) {
          const m = Math.hypot(stick.current.x, stick.current.z);
          dx = stick.current.x; dz = stick.current.z;
          step *= Math.max(.45, Math.min(1, m));
          target.current = null;
        }
        const len = Math.hypot(dx, dz);
        if (len) s.dir = { x: dx / len, z: dz / len };
        if (len && step > 0) {
          p.x = Math.min(BOUNDS.maxX, Math.max(BOUNDS.minX, p.x + dx / len * step));
          p.z = Math.min(BOUNDS.maxZ, Math.max(BOUNDS.minZ, p.z + dz / len * step));
          if (Math.abs(dx) > .01) s.face = dx < 0 ? -1 : 1;
          s.walking = true;
        }

        const near = (q: Vec, r: number) => dist(q, p) < r;
        layout.hearts.forEach((heart, i) => {
          if (s.hearts[i] || !near(heart, stats.magnet)) return;
          s.hearts[i] = true;
          w!.hideHeart(i);
          s.combo = Math.min(MAX_COMBO, s.combo + 1);
          s.bestCombo = Math.max(s.bestCombo, s.combo);
          s.comboTimer = 2.2;
          addScore(POINTS.heart * s.combo);
          pop(heart, `+${POINTS.heart * s.combo}${s.combo > 1 ? " ×" + s.combo : ""}`);
          burst(heart, "♥");
          sfx.heart(s.combo);
          showCombo();
        });
        layout.powers.forEach((power, i) => {
          if (s.powers[i] || !near(power.pos, stats.magnet + .6)) return;
          s.powers[i] = true;
          w!.hidePower(i);
          s.speedT = 5;
          addScore(POINTS.power);
          pop(power.pos, say.current("Speed up!", "加速！"), "is-power");
          sfx.power();
        });
        if (!s.bonus && near(layout.bonus, stats.magnet + .6)) {
          s.bonus = true;
          w!.hideBonus();
          addScore(POINTS.bonus);
          pop(layout.bonus, `★ +${POINTS.bonus}`, "is-gold");
          burst(layout.bonus, "✦", 2);
          sfx.star();
        }
        if (!s.got && near(bait, 3.4)) {
          s.got = true;
          setCarrying(true); setHint(false);
          addScore(POINTS.keepsake);
          pop(bait, `${icon} +${POINTS.keepsake}`, "is-gold");
          sfx.keepsake();
        }
        if (!s.done && near(layout.goal, 3)) {
          if (s.got) finish();
          else if (!s.hinted) { s.hinted = true; setHint(true); }
        } else s.hinted = false;
      }

      const view = w!.frame({
        dt,
        camera: phaseRef.current === "intro" ? "overview" : "follow",
        cat: { pos: p, face: s.face, walking: s.walking, hurt: false, shield: false, fast: s.speedT > 0, carrying: s.got },
        hazards: [],
        shots: [],
        itemVisible: !s.got,
      });
      if (view.scattered) sfx.coo();
      if (process.env.NODE_ENV !== "production") {
        // Test hook for automated play-throughs in development builds only.
        (window as unknown as { __stageTargets?: unknown }).__stageTargets = {
          item: s.got ? null : w!.project(layout.item, 0),
          goal: w!.project(layout.goal, 0),
          hearts: layout.hearts.filter((_, i) => !s.hearts[i]).map((h) => w!.project(h, 0)),
          hazards: [],
          cat: w!.project(p, 0),
          phase: phaseRef.current,
        };
      }
      stops.forEach((stop, i) => {
        const el = labelEls.current[i];
        if (!el) return;
        const at = w!.project(toWorld(stop), 0);
        el.style.transform = `translate(${at.x}px, ${at.y}px)`;
        el.style.visibility = at.visible ? "" : "hidden";
      });
      frame = requestAnimationFrame(tick);
    }

    window.addEventListener("keydown", press);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", blur);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", press);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", blur);
      blur();
    };
    // `stats`, `icon` and `stops` are fixed for this stage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused, attempt, layout, stage, ready]);

  function aim(e: React.PointerEvent<HTMLCanvasElement>) {
    if (phaseRef.current !== "play" || !world.current) return;
    const at = world.current.pick(e.clientX, e.clientY);
    if (at) target.current = at;
  }

  // Virtual joystick for phones: screen up is "north" on the map, so the stick maps straight onto x/z.
  function steer(e: React.PointerEvent<HTMLDivElement>) {
    const el = stickEl.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const max = r.width * .36;
    const len = Math.hypot(dx, dy);
    const m = Math.min(1, len / max);
    const nx = len ? dx / len : 0, ny = len ? dy / len : 0;
    stick.current = m < .15 ? null : { x: nx * m, z: ny * m };
    if (knobEl.current) knobEl.current.style.transform = `translate(${nx * Math.min(len, max)}px, ${ny * Math.min(len, max)}px)`;
  }
  function release() {
    stick.current = null;
    if (knobEl.current) knobEl.current.style.transform = "";
  }

  const objective = carrying
    ? t("Deliver it to " + title + " ⚑", "送到" + title + " ⚑")
    : hint ? t(`First grab the ${keepsakeEn} ${icon}`, `先去拿${keepsakeZh} ${icon}`)
        : t(`Find the ${keepsakeEn} ${icon}`, `寻找${keepsakeZh} ${icon}`);

  return <>
    <canvas ref={canvas} className="game-canvas3d"
      aria-label={t("3D map of our story. Move with WASD or the arrow keys, or press and drag on the map.", "3D 故事地图。用 WASD 或方向键移动，也可以在地图上按住拖动。")}
      onPointerDown={(e) => { dragging.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); aim(e); }}
      onPointerMove={(e) => { if (dragging.current) aim(e); }}
      onPointerUp={() => { dragging.current = false; }}
      onPointerCancel={() => { dragging.current = false; }} />
    <div className="game-layer" ref={layer} aria-hidden="true">
      {stops.map((stop, i) => <div key={stop.key} className="game-label" ref={(el) => { labelEls.current[i] = el; }}
        data-state={i < stage ? "done" : i === stage ? "current" : "next"}>
        <span className="journey-stop-name">{i < stage ? "✓ " : `${i + 1} · `}{stop.title}</span>
        {stars[i] !== undefined && <span className="game-pin-stars">{"★".repeat(stars[i]!)}{"☆".repeat(3 - stars[i]!)}</span>}
      </div>)}
    </div>
    {noWebGL && <p className="game-nowebgl" role="alert">{t("Your browser can’t show the 3D map. Try another browser, or ask Maggie & Mayne for help with your RSVP.", "你的浏览器无法显示 3D 地图。请换一个浏览器试试，或直接联系 Maggie 和 Mayne 回复出席。")}</p>}

    <div className="game-topbar" role="status">
      <span className="game-stage"><i>{t("Stage", "关卡")} </i>{stage + 1}/6 · <b>{title}</b></span>
      <span className="game-score"><small>{t("Score", "分数")}</small><b ref={scoreEl}>0</b></span>
      <span className="game-combo" ref={comboEl} aria-hidden="true" />
    </div>
    <div className="journey-map-footer game-hud" role="status">
      <div className="passport">{keepsakes.map(([symbol, name], i) => <span key={name} className={i < stage || (i === stage && carrying) ? "stamped" : ""}>{i <= stage ? symbol : "·"}</span>)}</div>
      <strong>{objective}</strong>
    </div>
    <div className="game-stick" ref={stickEl} aria-hidden="true"
      onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); steer(e); }}
      onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture?.(e.pointerId)) steer(e); }}
      onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
      <span className="game-stick-knob" ref={knobEl} />
    </div>
    {phase === "intro" && !paused && <div className="game-overlay">
      <div className="game-card">
        <p className="game-card-kicker">{t("How to play", "玩法说明")}</p>
        <h2>{t("Ready, kitty?", "准备好了吗？")}</h2>
        <ul className="game-howto">
          <li><b>🕹️</b>{touch ? t("Walk with the joystick in the bottom-left, or touch and drag on the map.", "用左下角的摇杆走路，也可以在地图上按住拖动。")
            : t("Walk with WASD / arrow keys, or press and drag on the map.", "用 WASD / 方向键走路，或在地图上按住拖动。")}</li>
          <li><b>{icon}</b>{t("Pick up the keepsake and bring it to the ⚑ flag to reach the next stop.", "拿到纪念物，送到 ⚑ 旗标就能去下一站。")}</li>
          <li><b>♥</b>{t("Collect hearts along the trail. Grab a few in a row for a combo.", "沿途收集爱心，连续收集有连击加分。")}</li>
          <li><b>⭐</b>{t("Each stop hides a star, and a 🐟 helps you walk faster.", "每一站都藏着一颗星星，吃到 🐟 会走得更快。")}</li>
        </ul>
        <button type="button" className="journey-button game-go" autoFocus onClick={() => { sfx.start(); begin(); }}>{t("Let’s go!", "出发！")} ▶</button>
      </div>
    </div>}

    {phase === "count" && !paused && <div className="game-overlay is-clear-through">
      <div className="game-count">
        <p>{t("Stage", "第")} {stage + 1}{zh ? " 关" : ""} · {title}</p>
        <strong key={count}>{count > 0 ? count : "GO!"}</strong>
      </div>
    </div>}

    {phase === "clear" && result && !paused && <div className="game-overlay">
      <div className="game-card game-card-center game-clear">
        <p className="game-card-kicker">{t("Stage clear!", "过关！")}</p>
        <div className="game-stars" aria-label={t(`${result.stars} of 3 stars`, `${result.stars} / 3 星`)}>
          {[0, 1, 2].map((i) => <span key={i} className={i < result.stars ? "is-on" : ""} style={{ animationDelay: .25 + i * .3 + "s" }}>★</span>)}
        </div>
        <dl className="game-tally">
          <div><dt>♥ {t("Hearts", "爱心")} {result.hearts}/{result.totalHearts}</dt><dd>{result.hearts === result.totalHearts ? "★" : ""}</dd></div>
          <div><dt>⭐ {t("Hidden star", "隐藏星星")}</dt><dd>{result.bonus ? "★" : "—"}</dd></div>
          <div className="game-total"><dt>{t("Stage score", "本关得分")}</dt><dd>{fmt(result.score)}</dd></div>
        </dl>
        <div className="game-card-actions">
          <button type="button" className="journey-link" onClick={retry}>↻ {t("Replay for 3 stars", "重玩冲 3 星")}</button>
          <button type="button" className="journey-button game-go" autoFocus onClick={() => { sfx.select(); clear.current(result); }}>{t("Continue", "继续")} ▶</button>
        </div>
      </div>
    </div>}
  </>;
}
