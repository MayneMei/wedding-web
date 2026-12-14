"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";

export type StopInfo = { key: string; title: string; x: number; y: number };
type Props = {
  stage: number; paused: boolean; zh: boolean;
  catImg: string; stops: StopInfo[]; onArrive: () => void;
};
/** x is a percentage of the map's width, y a percentage of its height. */
type Point = readonly [number, number];
type Phase = "ready" | "walking" | "reacting" | "settled";
type Size = { W: number; H: number; vw: number; vh: number };

// The terrain is 237×415 pixel art; everything below is placed on that picture.
const MAP_RATIO = 415 / 237;
const CAT_WIDTH = 11; // % of the map width; the cat sprite is square

// Every landmark sits in its own clearing. The cat always stops on the path that
// leads into the clearing, beside the landmark, so the two never cover each other.
const LANDMARKS = [
  { x: 25.5, y: 81.5, w: 22, ratio: 465 / 474 },
  { x: 72.5, y: 64, w: 22, ratio: 470 / 430 },
  { x: 23.5, y: 51.5, w: 23, ratio: 1342 / 1061 },
  { x: 71, y: 38.8, w: 23, ratio: 500 / 432 },
  { x: 26.5, y: 22.6, w: 21.5, ratio: 611 / 640 },
  { x: 72.5, y: 10.3, w: 24, ratio: 640 / 443 },
] as const;

// Walking routes follow the middle of the sandy path, from the last stop to the next.
const LEGS: Point[][] = [
  [[44, 99.2], [43.4, 96.6], [42.5, 93.5]],
  [[42.5, 93.5], [41.6, 88], [40.6, 82.5], [39.2, 77.6], [41.6, 74], [46, 72.4], [50.5, 71.5], [54, 70.9]],
  [[54, 70.9], [55.4, 67], [56.3, 63.2], [52.6, 60.8], [47.9, 59.8], [44.5, 59.1], [41.5, 58.6]],
  [[41.5, 58.6], [41.6, 54.5], [40.6, 50], [38.6, 46.2], [40.5, 43.6], [44, 42.4], [48.3, 41.6], [53, 41.2]],
  [[53, 41.2], [53.8, 37.5], [55, 34], [55.4, 31.5], [51.5, 30], [47.7, 29], [43.5, 28.2]],
  [[43.5, 28.2], [42.9, 24.5], [42, 20.5], [39.6, 16.6], [40.9, 13.7], [45, 12.9], [51.5, 12.5]],
];
const landing = (stage: number) => LEGS[stage][LEGS[stage].length - 1];
const reactions = ["maple", "tea", "sushi", "croissant", "sunshine", "reunion"] as const;

const WALK_SPEED = 12; // map-width percent per second
const STRIDE = 1.75; // distance per sprite frame, so paws don't slide
const DUST_EVERY = 3.4;

// Arc-length helpers work in units where the map is 100 wide and 175 tall.
const unit = ([x, y]: Point): Point => [x, y * MAP_RATIO];
function smoothRoute(points: Point[]): Point[] {
  const result: Point[] = [points[0]];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[Math.max(0, i - 1)], b = points[i], c = points[i + 1], d = points[Math.min(points.length - 1, i + 2)];
    for (let j = 1; j <= 20; j++) {
      const t = j / 20, tt = t * t, ttt = tt * t;
      const v = (k: 0 | 1) => .5 * ((2 * b[k]) + (-a[k] + c[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * tt + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * ttt);
      result.push([v(0), v(1)]);
    }
  }
  return result;
}
type Route = { points: Point[]; lengths: number[]; total: number };
function makeRoute(points: Point[]): Route {
  const smooth = smoothRoute(points);
  const lengths = smooth.slice(1).map((p, i) => { const a = unit(smooth[i]), b = unit(p); return Math.hypot(b[0] - a[0], b[1] - a[1]); });
  return { points: smooth, lengths, total: lengths.reduce((s, n) => s + n, 0) };
}
function pointAt({ points, lengths }: Route, distance: number): Point {
  for (let i = 0; i < lengths.length; i++) {
    if (distance <= lengths[i]) {
      const f = lengths[i] ? distance / lengths[i] : 0;
      return [points[i][0] + (points[i + 1][0] - points[i][0]) * f, points[i][1] + (points[i + 1][1] - points[i][1]) * f];
    }
    distance -= lengths[i];
  }
  return points[points.length - 1];
}
// Gentle start and stop, steady walk in between.
function walkEase(p: number) {
  const r = .16, k = 1 / (1 - r);
  if (p < r) return p * p / (2 * r) * k;
  if (p > 1 - r) return 1 - (1 - p) * (1 - p) / (2 * r) * k;
  return (p - r / 2) * k;
}
const easeInOut = (t: number) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Large enough to feel like a world the camera travels through, never so large the art gets blurry.
function measure(vw: number, vh: number): Size {
  const W = Math.round(Math.min(vw * 1.6, Math.max(vw, vh * 1.3 / MAP_RATIO), 640));
  return { W, H: Math.round(W * MAP_RATIO), vw, vh };
}

function preload(urls: string[]) {
  return Promise.all(urls.map((src) => new Promise<void>((resolve) => {
    const img = new Image();
    img.src = src;
    img.decode().then(() => resolve(), () => resolve());
  })));
}

// Little world animations are anchored to the illustration, not to the screen or the cat.
function LandmarkReaction({kind}:{kind:string}) {
  if(kind==="ann-arbor") return <svg className="landmark-fx maple-fx" viewBox="0 0 100 100" aria-hidden="true">
    {[0,1,2].map((i)=><g className="maple-fall" key={i} style={{"--i":i} as CSSProperties}><path d="M0 -7 L2 -3 L6 -5 L4 -1 L8 0 L5 3 L2 3 L1 6 L-1 3 L-5 3 L-8 0 L-4 -1 L-6 -5 L-2 -3 Z" fill={i===1?"#e5b34a":"#c86b36"} stroke="#875336" strokeWidth="1"/><path d="M0 0 L-1 8" stroke="#875336" strokeWidth=".9"/></g>)}
  </svg>;
  if(kind==="china"||kind==="japan") return <svg className={"landmark-fx steam-fx "+kind+"-fx"} viewBox="0 0 100 100" aria-hidden="true">
    {[0,1,2].map(i=><path key={i} className="steam-wisp" style={{"--i":i} as CSSProperties} d={kind==="china"?`M${65+i*9} 58 q-7 -7 0 -13 t0 -12`:`M${32+i*15} 39 q-7 -8 0 -16 t0 -16`} fill="none" stroke="#fff5d9" strokeWidth={kind==="china"?3:3.3} strokeLinecap="round"/>)}
    {kind==="japan"&&[0,1,2].map(i=><rect key={i} className="grill-ember" x={36+i*13} y={38-i*2} width="2.7" height="3.4" rx=".5" fill="#f3c16b" style={{"--i":i} as CSSProperties}/>)}
  </svg>;
  if(kind==="europe") return <svg className="landmark-fx europe-fx" viewBox="0 0 100 100" aria-hidden="true">
    {[[21,14],[17,37],[25,57],[70,22],[83,25]].map(([x,y],i)=><path key={i} className="tower-star" style={{"--i":i} as CSSProperties} transform={`translate(${x} ${y})`} d="M0 -5 L1.3 -1.3 L5 0 L1.3 1.3 L0 5 L-1.3 1.3 L-5 0 L-1.3 -1.3Z" fill={i%2?"#fff6d7":"#efbe61"}/>)}
  </svg>;
  if(kind==="hollywood") return <svg className="landmark-fx breeze-fx" viewBox="0 0 100 100" aria-hidden="true">
    {[0,1,2].map(i=><path key={i} className="palm-breeze" style={{"--i":i} as CSSProperties} d={`M${12+i*8} ${20+i*9} q9 -5 17 0 t18 -1`} fill="none" stroke="#fff4cd" strokeWidth="2.6" strokeLinecap="round"/>)}
  </svg>;
  return <svg className="landmark-fx bay-fx" viewBox="0 0 100 100" aria-hidden="true">
    {[0,1].map(i=><path key={i} className="bay-ripple" style={{"--i":i} as CSSProperties} d={`M${12+i*14} ${82+i*6} q8 -3 16 0 t16 0 t16 0`} fill="none" stroke="#f7f4dd" strokeWidth="2.4" strokeLinecap="round"/>)}
    <g className="bay-gull" stroke="#fff9e6" strokeWidth="2.4" fill="none" strokeLinecap="round"><path d="M15 34 q4 -6 8 0 q4 -6 8 0"/><path d="M32 24 q3 -4 6 0 q3 -4 6 0"/></g>
  </svg>;
}

export function StageGame({ stage, paused, zh, catImg, stops, onArrive }: Props) {
  const t = (en: string, cn: string) => zh ? cn : en;
  const cat = catImg.includes("toothless") ? "toothless" : "coalball";
  const stopKeys = stops.map((s) => s.key).join(",");
  const [size, setSize] = useState<Size | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [phase, setPhaseState] = useState<Phase>("ready");
  const [shownStage, setShownStage] = useState(stage);

  const viewport = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const catEl = useRef<HTMLButtonElement>(null);
  const callback = useRef(onArrive);
  useEffect(() => { callback.current = onArrive; }, [onArrive]);

  // Everything that moves every frame lives here, outside React, so a walk never re-renders the page.
  const sim = useRef({
    phase: "ready" as Phase,
    stage,
    paused,
    pos: (stage === 0 ? LEGS[0][0] : landing(stage - 1)) as Point,
    facing: 1,
    frame: "1",
    size: null as Size | null,
    walk: null as null | { route: Route; elapsed: number; duration: number; travelled: number; lastDust: number; done: () => void },
    cam: { x: 0, y: 0, ready: false },
    intro: null as null | { elapsed: number; duration: number; from: { x: number; y: number } },
    timers: [] as number[],
  });
  const setPhase = (next: Phase) => { sim.current.phase = next; setPhaseState(next); };

  // Size the world from the screen.
  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const update = () => {
      if (!el.clientWidth || !el.clientHeight) return;
      setSize((old) => old && old.vw === el.clientWidth && old.vh === el.clientHeight ? old : measure(el.clientWidth, el.clientHeight));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Decode every picture before the first frame, so nothing pops in or flickers mid-walk.
  useEffect(() => {
    let live = true;
    const urls = ["/pixel-walk/terrain.png", ...stopKeys.split(",").map((key) => "/waypoint-" + key + ".webp"),
      ...[0, 1, 2, 3].map((i) => `/pixel-walk/${cat}-walk-${i}.png`), ...reactions.map((_, i) => `/pixel-walk/${cat}-reaction-${i}.png`)];
    const fallback = window.setTimeout(() => live && setLoaded(true), 3500);
    preload(urls).then(() => { if (live) setLoaded(true); });
    return () => { live = false; clearTimeout(fallback); };
  }, [cat, stopKeys]);

  // Write the cat's spot to the DOM directly.
  const placeCat = () => {
    const s = sim.current, el = catEl.current;
    if (!el || !s.size) return;
    const [x, y] = s.pos;
    el.style.transform = `translate3d(${(x / 100 * s.size.W).toFixed(2)}px, ${(y / 100 * s.size.H).toFixed(2)}px, 0)`;
    el.style.zIndex = String(10 + Math.round(y * 2));
    el.style.setProperty("--face", String(s.facing));
    el.dataset.frame = s.frame;
  };

  const cameraTarget = () => {
    const s = sim.current, sz = s.size!;
    const [cx, cy] = s.pos;
    const catX = cx / 100 * sz.W, catY = cy / 100 * sz.H - CAT_WIDTH / 200 * sz.W;
    let fx = catX, fy = catY, anchor = .5;
    if (s.walk) {
      // Look a little ahead along the road, keeping the cat in the lower part of the frame.
      const ahead = pointAt(s.walk.route, Math.min(s.walk.route.total, s.walk.travelled + 16));
      fx = catX + (ahead[0] / 100 * sz.W - catX) * .7;
      fy = catY + (ahead[1] / 100 * sz.H - catY) * .7;
      anchor = .52;
    } else {
      const lm = LANDMARKS[s.stage];
      fx = (catX + lm.x / 100 * sz.W) / 2;
      fy = (catY + lm.y / 100 * sz.H) / 2;
      anchor = s.paused ? .46 : .5;
    }
    // Whatever the framing, the cat itself always stays fully in shot (short landscape screens too).
    const half = CAT_WIDTH / 200 * sz.W, feet = cy / 100 * sz.H;
    const keep = (v: number, lo: number, hi: number) => lo > hi ? lo : Math.max(lo, Math.min(hi, v));
    const x = keep(fx - sz.vw / 2, catX + half + 16 - sz.vw, catX - half - 16);
    const y = keep(fy - sz.vh * anchor, feet + Math.min(28, sz.vh * .05) - sz.vh, feet - 2 * half - Math.min(70, sz.vh * .12));
    return clampCam(x, y, sz);
  };
  const clampCam = (x: number, y: number, sz: Size) => ({
    x: sz.W <= sz.vw ? (sz.W - sz.vw) / 2 : Math.max(0, Math.min(sz.W - sz.vw, x)),
    y: sz.H <= sz.vh ? (sz.H - sz.vh) / 2 : Math.max(0, Math.min(sz.H - sz.vh, y)),
  });

  const dust = (p: Point) => {
    const host = world.current, sz = sim.current.size;
    if (!host || !sz || reducedMotion()) return;
    const puff = document.createElement("i");
    puff.className = "pixel-dust";
    puff.style.transform = `translate3d(${p[0] / 100 * sz.W}px, ${p[1] / 100 * sz.H}px, 0)`;
    puff.addEventListener("animationend", () => puff.remove(), { once: true });
    host.appendChild(puff);
  };

  const startWalk = (points: Point[], done: () => void) => {
    const route = makeRoute(points);
    const s = sim.current;
    s.pos = route.points[0];
    const duration = reducedMotion() ? .35 : Math.max(1.2, route.total / WALK_SPEED);
    s.walk = { route, elapsed: 0, duration, travelled: 0, lastDust: 0, done };
    setPhase("walking");
  };

  const arrive = (target: number) => {
    const s = sim.current;
    s.walk = null;
    s.pos = landing(target);
    s.facing = LANDMARKS[target].x < s.pos[0] ? -1 : 1;
    s.frame = "r";
    placeCat();
    setPhase("reacting");
    s.timers.push(window.setTimeout(() => {
      s.frame = "1";
      placeCat();
      setPhase("settled");
      callback.current();
    }, reducedMotion() ? 150 : 1500));
  };

  const settleAt = (target: number) => {
    const s = sim.current;
    s.walk = null;
    s.pos = landing(target);
    s.frame = "1";
    s.facing = LANDMARKS[target].x < s.pos[0] ? -1 : 1;
    placeCat();
    setPhase("settled");
  };

  const walkToStage = (target: number) => startWalk(LEGS[target], () => arrive(target));

  // One loop drives the walk and the camera, with real elapsed time so a slow frame never makes the cat jump.
  useEffect(() => {
    let raf = 0, last = 0;
    const tick = (now: number) => {
      const dt = last ? Math.min(.1, (now - last) / 1000) : 0;
      last = now;
      const s = sim.current, sz = s.size, w = s.walk;
      if (w && !s.paused) {
        w.elapsed += dt;
        const p = Math.min(1, w.elapsed / w.duration);
        const travelled = w.route.total * (reducedMotion() ? p : walkEase(p));
        const next = pointAt(w.route, travelled);
        const dx = next[0] - s.pos[0];
        if (Math.abs(dx) > .02) s.facing = dx < 0 ? -1 : 1;
        s.pos = next;
        w.travelled = travelled;
        s.frame = String(Math.floor(travelled / STRIDE) % 4);
        if (travelled - w.lastDust > DUST_EVERY && p < .96) { w.lastDust = travelled; dust(next); }
        placeCat();
        if (p >= 1) w.done();
      }
      if (sz && world.current) {
        const target = cameraTarget();
        const cam = s.cam;
        if (!cam.ready) { Object.assign(cam, target, { ready: true }); }
        else if (s.intro) {
          const intro = s.intro;
          intro.elapsed += dt;
          const k = easeInOut(Math.max(0, Math.min(1, intro.elapsed / intro.duration)));
          cam.x = intro.from.x + (target.x - intro.from.x) * k;
          cam.y = intro.from.y + (target.y - intro.from.y) * k;
          if (intro.elapsed >= intro.duration || s.walk) s.intro = null;
        } else {
          // Critically damped follow: the camera eases like a dolly, never snaps.
          const stiffness = s.walk ? 3.2 : 2.1;
          const f = 1 - Math.exp(-dt * stiffness);
          cam.x += (target.x - cam.x) * f;
          cam.y += (target.y - cam.y) * f;
        }
        world.current.style.transform = `translate3d(${(-cam.x).toFixed(2)}px, ${(-cam.y).toFixed(2)}px, 0)`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // The loop reads everything through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => { sim.current.timers.forEach(clearTimeout); }, []);

  useLayoutEffect(() => {
    sim.current.size = size;
    if (size && sim.current.cam.ready) Object.assign(sim.current.cam, clampCam(sim.current.cam.x, sim.current.cam.y, size));
    placeCat();
  }, [size]);

  // Opening shot: start on the whole road, then glide down to the cat.
  useEffect(() => {
    if (!loaded || !size) return;
    const s = sim.current;
    if (s.stage === 0 && s.phase === "ready" && !reducedMotion() && size.H > size.vh) {
      const from = clampCam((size.W - size.vw) / 2, 0, size);
      Object.assign(s.cam, from, { ready: true });
      s.intro = { elapsed: -.5, duration: 2.8, from };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  // The card is open while paused; once it closes on a new stop, carry straight on walking.
  useEffect(() => {
    const s = sim.current;
    s.paused = paused;
    const prev = s.stage;
    if (stage === prev) return;
    s.stage = stage;
    setShownStage(stage);
    s.timers.forEach(clearTimeout);
    s.timers = [];
    s.walk = null;
    if (stage === prev + 1 && s.phase === "settled") {
      s.frame = "1";
      setPhase("ready");
      s.timers.push(window.setTimeout(() => walkToStage(stage), reducedMotion() ? 0 : 380));
    } else if (stage === prev - 1 && s.phase === "settled") {
      // Going back: walk the same road in reverse to the previous stop.
      startWalk([...LEGS[prev]].reverse(), () => settleAt(stage));
    } else if (stage < prev) {
      settleAt(stage);
    } else {
      s.pos = stage === 0 ? LEGS[0][0] : landing(stage - 1);
      s.frame = "1";
      placeCat();
      setPhase("ready");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);
  useEffect(() => { sim.current.paused = paused; }, [paused]);

  const active = loaded && !paused && (phase === "ready" || phase === "settled");
  const tap = () => {
    if (!active) return;
    const s = sim.current;
    s.intro = null;
    if (s.phase === "ready") walkToStage(s.stage);
    else callback.current();
  };

  const st = shownStage;
  const styleVars = size ? { width: size.W + "px", height: size.H + "px" } : undefined;
  return <div className="pixel-walk" data-loaded={loaded} data-focus={paused}>
    <div className="pixel-sky" aria-hidden="true" />
    <div className="pixel-map-viewport" ref={viewport}>
      <div className="pixel-tilt">
        <div className="pixel-map-scene" ref={world} style={styleVars} aria-label={t("Countryside wedding journey. Tap the glowing landmark to walk there.", "婚礼旅程地图，点击发光的地标前往下一站。")}>
          <img className="pixel-terrain" src="/pixel-walk/terrain.png" alt="" draggable={false} />
          {[[13, 17], [83, 33], [43, 54], [17, 75], [84, 91], [56, 12]].map(([x, y], i) => <i key={i} className="pixel-pollen" style={{ left: x + "%", top: y + "%", "--delay": -i * 1.7 + "s" } as CSSProperties} />)}
          {stops.map((stop, index) => {
            const lm = LANDMARKS[index];
            const current = index === st;
            const reacting = current && phase === "reacting";
            return <button type="button" className="pixel-landmark" data-state={current ? "current" : index < st ? "done" : "next"} data-ready={current && active} data-effect={reacting ? stop.key : undefined} key={stop.key}
              aria-label={phase === "settled" && current ? t("Open " + stop.title, "查看" + stop.title) : t("Walk to " + stop.title, "前往" + stop.title)} aria-current={current ? "step" : undefined}
              disabled={!current || !active} onClick={tap}
              style={{ left: lm.x + "%", top: lm.y + "%", width: lm.w + "%", aspectRatio: String(lm.ratio), zIndex: 10 + Math.round((lm.y + lm.w / lm.ratio / MAP_RATIO / 2) * 2), "--rise": Math.abs(index - st) } as CSSProperties}>
              {current && active && <span className="pixel-ground-glow" aria-hidden="true" />}
              <img src={"/waypoint-" + stop.key + ".webp"} alt="" draggable={false} />
              {current && active && <span className="pixel-destination-glint" aria-hidden="true" />}
              {reacting && <LandmarkReaction kind={stop.key} />}
            </button>;
          })}
          <button type="button" ref={catEl} className="pixel-cat" data-walking={phase === "walking"} data-frame="1" data-reaction={phase === "reacting" ? reactions[st] : undefined}
            aria-label={t("Walk with " + (cat === "toothless" ? "Toothless" : "Coalball"), "和" + (cat === "toothless" ? "无牙" : "煤球") + "一起出发")} disabled={!active} onClick={tap}
            style={{ width: CAT_WIDTH + "%" }}>
            <span className="pixel-cat-shadow" aria-hidden="true" />
            <span className="pixel-cat-body" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => <img key={i} data-f={i} src={`/pixel-walk/${cat}-walk-${i}.png`} alt="" draggable={false} />)}
              <img data-f="r" src={`/pixel-walk/${cat}-reaction-${st}.png`} alt="" draggable={false} />
            </span>
            {phase === "reacting" && <span className="pixel-arrival" aria-hidden="true"><i /><i /><i /><i /></span>}
          </button>
        </div>
      </div>
      <div className="pixel-haze" aria-hidden="true" />
    </div>
    {active && phase === "ready" && st === 0 && <p className="pixel-hint" aria-hidden="true">{t("Tap the glowing stop to start walking", "点一下发光的地点，出发吧")}</p>}
    {active && phase === "settled" && <p className="pixel-hint" aria-hidden="true">{t("Tap " + stops[st].title + " to open it again", "点" + stops[st].title + "再看一次")}</p>}
    <span role="status" className="pixel-sr-only">{phase === "walking" ? t("Walking to " + stops[st].title, "正在前往" + stops[st].title) : phase === "reacting" || phase === "settled" ? t("Arrived at " + stops[st].title, "到达" + stops[st].title) : t("Next: " + stops[st].title, "下一站：" + stops[st].title)}</span>
  </div>;
}
