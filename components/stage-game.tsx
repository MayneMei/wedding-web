"use client";

import { useEffect, useRef, useState } from "react";
import { pointOnRoute, toWorld, type Vec } from "./game-levels";
import type { World } from "./world3d";

export type StopInfo = { key: string; title: string; x: number; y: number };
type Props = {
  stage: number;
  paused: boolean;
  zh: boolean;
  catImg: string;
  stops: StopInfo[];
  onArrive: () => void;
};
type Phase = "ready" | "walking" | "arrived";

const SPEED = 13; // world units (≈ map percent) per second along the trail

// One leg of the walk: tap the button and the cat follows the dotted trail to the next stop, which then opens.
export function StageGame({ stage, paused, zh, catImg, stops, onArrive }: Props) {
  const t = (en: string, cn: string) => zh ? cn : en;
  const canvas = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const world = useRef<World | null>(null);
  const labelEls = useRef<(HTMLDivElement | null)[]>([]);
  const [phase, setPhase] = useState<Phase>("ready");
  const phaseRef = useRef<Phase>("ready");
  const [noWebGL, setNoWebGL] = useState(false);
  const [ready, setReady] = useState(false);
  const arrive = useRef(onArrive);
  useEffect(() => { arrive.current = onArrive; });

  // Build the 3D diorama once per stage. three.js is loaded lazily so the title screen stays light.
  useEffect(() => {
    let cancelled = false;
    let observer: ResizeObserver | undefined;
    const start = toWorld(pointOnRoute(stage, 0)), goal = toWorld(pointOnRoute(stage, 1));
    import("./world3d").then(({ createWorld }) => {
      if (cancelled || !canvas.current) return;
      try {
        world.current = createWorld(canvas.current, {
          stage, stops, hearts: [], bonus: goal, powers: [], hazards: [],
          item: goal, itemIcon: "", goal, start, catImg,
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

  // Render loop: the cat waits at the start until the button is pressed, then walks the trail.
  useEffect(() => {
    const w = world.current;
    if (paused || !w) return;
    const overlay = layer.current!;
    // The leg's trail, measured so the cat walks at an even pace.
    const pts = Array.from({ length: 121 }, (_, i) => toWorld(pointOnRoute(stage, i / 120)));
    const lengths = [0];
    for (let i = 1; i < pts.length; i++) lengths.push(lengths[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    const total = lengths[lengths.length - 1];
    let walked = phaseRef.current === "ready" ? 0 : total;
    let face = 1, frame = 0, last = 0;
    w.reset();
    w.hideBonus();

    function at(distance: number): Vec {
      const i = lengths.findIndex((l) => l >= distance);
      if (i <= 0) return pts[Math.max(0, i)];
      const f = (distance - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
      return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f, z: pts[i - 1].z + (pts[i].z - pts[i - 1].z) * f };
    }
    function burst(pos: Vec, symbol: string, y = 1.5) {
      const p = w!.project(pos, y);
      for (let i = 0; i < 8; i++) {
        const el = document.createElement("span");
        const angle = (Math.PI * 2 * i) / 8 + Math.random() * .5;
        el.className = "game-spark";
        el.textContent = symbol;
        el.style.left = p.x + "px";
        el.style.top = p.y + "px";
        el.style.setProperty("--dx", Math.cos(angle) * (38 + Math.random() * 28) + "px");
        el.style.setProperty("--dy", Math.sin(angle) * (38 + Math.random() * 28) + "px");
        el.addEventListener("animationend", () => el.remove());
        overlay.appendChild(el);
      }
    }

    function tick(now: number) {
      const dt = Math.min((now - (last || now)) / 1000, .1);
      last = now;
      let walking = false;
      if (phaseRef.current === "walking") {
        const before = at(walked);
        walked = Math.min(total, walked + SPEED * dt);
        const after = at(walked);
        if (Math.abs(after.x - before.x) > .001) face = after.x < before.x ? -1 : 1;
        walking = true;
        if (walked >= total) {
          phaseRef.current = "arrived";
          setPhase("arrived");
          burst(after, "🎉", 4);
          burst(after, "♥", 2);
          // A moment to enjoy arriving, then open the stop.
          window.setTimeout(() => arrive.current(), 1100);
        }
      }
      w!.frame({
        dt,
        camera: "follow",
        cat: { pos: at(walked), face, walking, hurt: false, shield: false, fast: false, carrying: false },
        hazards: [],
        shots: [],
        itemVisible: false,
      });
      if (process.env.NODE_ENV !== "production") {
        // Test hook for automated play-throughs in development builds only.
        (window as unknown as { __stageTargets?: unknown }).__stageTargets = { phase: phaseRef.current, walked, total };
      }
      stops.forEach((stop, i) => {
        const el = labelEls.current[i];
        if (!el) return;
        const p = w!.project(toWorld(stop), 0);
        el.style.transform = `translate(${p.x}px, ${p.y}px)`;
        el.style.visibility = p.visible ? "" : "hidden";
      });
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // `stops` is fixed for this stage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused, stage, ready]);

  function go() {
    if (phaseRef.current !== "ready") return;
    phaseRef.current = "walking";
    setPhase("walking");
  }

  const next = stops[stage];
  return <>
    <canvas ref={canvas} className="game-canvas3d" aria-label={t("3D map of our story, with the trail from stop to stop.", "我们故事的 3D 地图，路线连着每一站。")} />
    <div className="game-layer" ref={layer} aria-hidden="true">
      {stops.map((stop, i) => <div key={stop.key} className="game-label" ref={(el) => { labelEls.current[i] = el; }}
        data-state={i < stage ? "done" : i === stage ? "current" : "next"}>
        <span className="journey-stop-name">{i < stage ? "✓ " : ""}{stop.title}</span>
      </div>)}
    </div>
    {noWebGL && <p className="game-nowebgl" role="alert">{t("Your browser can’t show the 3D map. Try another browser, or ask Maggie & Mayne for help with your RSVP.", "你的浏览器无法显示 3D 地图。请换一个浏览器试试，或直接联系 Maggie 和 Mayne 回复出席。")}</p>}
    {phase === "ready" && !paused && ready && <div className="walk-actions">
      <button type="button" className="walk-next" onClick={go} autoFocus>
        {stage === 0 ? t(`Set off for ${next.title}`, `出发去${next.title}`) : t(`On to ${next.title}`, `去下一站：${next.title}`)} <span aria-hidden="true">→</span>
      </button>
    </div>}
  </>;
}
