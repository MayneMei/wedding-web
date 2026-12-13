"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { sfx } from "./game-audio";
import { DEPTH, cats, toWorld, type CatId, type Point, type Vec } from "./game-levels";
import type { World } from "./world3d";

export type StopInfo = { key: string; title: string; x: number; y: number };
type Props = {
  stage: number;
  paused: boolean;
  zh: boolean;
  cat: CatId;
  catImg: string;
  stops: StopInfo[];
  start: Point;
  onArrive: () => void;
};
type Phase = "intro" | "play" | "arrived";

const directions: { [key: string]: Vec } = {
  ArrowUp: { x: 0, z: -1 }, w: { x: 0, z: -1 }, ArrowDown: { x: 0, z: 1 }, s: { x: 0, z: 1 },
  ArrowLeft: { x: -1, z: 0 }, a: { x: -1, z: 0 }, ArrowRight: { x: 1, z: 0 }, d: { x: 1, z: 0 },
};
const BOUNDS = { minX: 1, maxX: 99, minZ: 15 * DEPTH, maxZ: 88 * DEPTH };
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.z - b.z);

// One stage of the walk: guide the cat from the previous stop to the next one. Reaching the flag opens that stop.
export function StageGame({ stage, paused, zh, cat, catImg, stops, start, onArrive }: Props) {
  const t = (en: string, cn: string) => zh ? cn : en;
  const stats = cats[cat];
  const goalStop = stops[stage];
  const title = goalStop.title;

  const { x: sx, y: sy } = start;
  const layout = useMemo(() => ({
    start: toWorld({ x: sx, y: sy }),
    goal: toWorld({ x: goalStop.x, y: goalStop.y }),
  }), [sx, sy, goalStop.x, goalStop.y]);

  const canvas = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const world = useRef<World | null>(null);
  const labelEls = useRef<(HTMLDivElement | null)[]>([]);
  const stickEl = useRef<HTMLDivElement>(null);
  const knobEl = useRef<HTMLSpanElement>(null);
  const keys = useRef(new Set<string>());
  const target = useRef<Vec | null>(null);
  const stick = useRef<Vec | null>(null);
  const dragging = useRef(false);
  const [touch] = useState(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches);

  const [phase, setPhase] = useState<Phase>(stage === 0 ? "intro" : "play");
  const phaseRef = useRef(phase);
  const [noWebGL, setNoWebGL] = useState(false);
  const [ready, setReady] = useState(false);
  const arrive = useRef(onArrive);
  const say = useRef(t);
  useEffect(() => {
    phaseRef.current = phase;
    arrive.current = onArrive;
    say.current = t;
  });

  // Build the 3D diorama once per stage. three.js is loaded lazily so the title screen stays light.
  useEffect(() => {
    let cancelled = false;
    let observer: ResizeObserver | undefined;
    import("./world3d").then(({ createWorld }) => {
      if (cancelled || !canvas.current) return;
      try {
        world.current = createWorld(canvas.current, {
          stage, stops, hearts: [], bonus: layout.goal, powers: [], hazards: [],
          item: layout.goal, itemIcon: "", goal: layout.goal, start: layout.start, catImg,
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

  // Main game loop.
  useEffect(() => {
    const w = world.current;
    if (paused || !w) return;
    const overlay = layer.current!;
    const held = keys.current;
    const s = { p: { ...layout.start }, done: false, face: 1, walking: false };
    w.reset();
    w.hideBonus();
    target.current = null;

    let frame = 0, last = 0;

    function place(el: HTMLElement, pos: Vec, y: number) {
      const at = w!.project(pos, y);
      el.style.left = at.x + "px";
      el.style.top = at.y + "px";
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
    function key(e: KeyboardEvent, down: boolean) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (!directions[k] || phaseRef.current !== "play") return;
      e.preventDefault();
      if (down) { held.add(k); target.current = null; } else held.delete(k);
    }
    const press = (e: KeyboardEvent) => key(e, true), release = (e: KeyboardEvent) => key(e, false);
    const blur = () => { held.clear(); target.current = null; stick.current = null; };

    function reach() {
      s.done = true;
      burst(layout.goal, "🎉", 4);
      burst(layout.goal, "♥", 2);
      sfx.clear();
      phaseRef.current = "arrived";
      setPhase("arrived");
      // A moment to enjoy arriving, then open the stop.
      window.setTimeout(() => arrive.current(), 1100);
    }

    function tick(now: number) {
      const dt = Math.min((now - (last || now)) / 1000, .1);
      last = now;
      const p = s.p;
      s.walking = false;
      if (phaseRef.current === "play" && !s.done) {
        let dx = 0, dz = 0;
        held.forEach((k) => { dx += directions[k].x; dz += directions[k].z; });
        let step = stats.speed * dt;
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
        if (len && step > 0) {
          p.x = Math.min(BOUNDS.maxX, Math.max(BOUNDS.minX, p.x + dx / len * step));
          p.z = Math.min(BOUNDS.maxZ, Math.max(BOUNDS.minZ, p.z + dz / len * step));
          if (Math.abs(dx) > .01) s.face = dx < 0 ? -1 : 1;
          s.walking = true;
        }
        if (dist(layout.goal, p) < 3) reach();
      }

      const view = w!.frame({
        dt,
        camera: phaseRef.current === "intro" ? "overview" : "follow",
        cat: { pos: p, face: s.face, walking: s.walking, hurt: false, shield: false, fast: false, carrying: false },
        hazards: [],
        shots: [],
        itemVisible: false,
      });
      if (view.scattered) sfx.coo();
      if (process.env.NODE_ENV !== "production") {
        // Test hook for automated play-throughs in development builds only.
        (window as unknown as { __stageTargets?: unknown }).__stageTargets = {
          item: null,
          goal: w!.project(layout.goal, 0),
          hearts: [],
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
  }, [paused, layout, stage, ready]);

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

  const objective = t(`Walk to ${title} ⚑`, `走到${title} ⚑`);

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
      </div>)}
    </div>
    {noWebGL && <p className="game-nowebgl" role="alert">{t("Your browser can’t show the 3D map. Try another browser, or ask Maggie & Mayne for help with your RSVP.", "你的浏览器无法显示 3D 地图。请换一个浏览器试试，或直接联系 Maggie 和 Mayne 回复出席。")}</p>}

    <div className="game-topbar" role="status">
      <span className="game-stage"><i>{t("Stage", "关卡")} </i>{stage + 1}/6 · <b>{title}</b></span>
    </div>
    <div className="journey-map-footer game-hud" role="status">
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
          <li><b>⚑</b>{t("Follow the dotted trail to the flag at each stop of our story.", "沿着虚线走到每一站的旗子。")}</li>
        </ul>
        <button type="button" className="journey-button game-go" autoFocus onClick={() => { sfx.start(); phaseRef.current = "play"; setPhase("play"); }}>{t("Let’s go!", "出发！")} ▶</button>
      </div>
    </div>}

  </>;
}
