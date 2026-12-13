"use client";

import { useEffect, useRef, useState } from "react";
import { pointOnRoute } from "./game-levels";
import { createPixelMap, type MapPos, type PixelMap } from "./pixel-map";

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

const SPEED = 13; // map percent per second along the trail

// One leg of the walk: tap the button and the cat follows the trail from the previous stop to the next one.
export function StageGame({ stage, paused, zh, catImg, stops, onArrive }: Props) {
  const t = (en: string, cn: string) => zh ? cn : en;
  const canvas = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const labelEls = useRef<(HTMLDivElement | null)[]>([]);
  const map = useRef<PixelMap | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const phaseRef = useRef<Phase>("ready");
  const arrive = useRef(onArrive);
  useEffect(() => { arrive.current = onArrive; });

  useEffect(() => {
    const el = canvas.current!;
    const m = createPixelMap(el, { stops, catImg });
    map.current = m;
    const observer = new ResizeObserver(() => m.resize());
    observer.observe(el);
    // The leg's trail, measured once so the cat walks at an even pace.
    const pts = Array.from({ length: 121 }, (_, i) => pointOnRoute(stage, i / 120));
    const lengths = [0];
    for (let i = 1; i < pts.length; i++) lengths.push(lengths[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, (pts[i].y - pts[i - 1].y) * .75));
    const total = lengths[lengths.length - 1];
    let walked = 0, face = 1, last = 0, frame = 0;

    function at(distance: number): MapPos {
      const i = lengths.findIndex((l) => l >= distance);
      if (i <= 0) return pts[Math.max(0, i)];
      const f = (distance - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
      return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f };
    }
    function burst(pos: MapPos, symbol: string) {
      const overlay = layer.current;
      if (!overlay) return;
      const p = m.project(pos, 12);
      for (let i = 0; i < 10; i++) {
        const s = document.createElement("span");
        const a = (Math.PI * 2 * i) / 10 + Math.random() * .4;
        s.className = "game-spark";
        s.textContent = symbol;
        s.style.left = p.x + "px";
        s.style.top = p.y + "px";
        s.style.setProperty("--dx", Math.cos(a) * (40 + Math.random() * 30) + "px");
        s.style.setProperty("--dy", Math.sin(a) * (40 + Math.random() * 30) + "px");
        s.addEventListener("animationend", () => s.remove());
        overlay.appendChild(s);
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
          burst(after, "♥");
          burst(after, "✦");
          window.setTimeout(() => arrive.current(), 900);
        }
      }
      m.frame({ dt, cat: at(walked), face, walking });
      stops.forEach((stop, i) => {
        const label = labelEls.current[i];
        if (!label) return;
        const p = m.project(stop, 0);
        label.style.transform = `translate(${p.x}px, ${p.y}px)`;
      });
      if (process.env.NODE_ENV !== "production") {
        (window as unknown as { __stageTargets?: unknown }).__stageTargets = { phase: phaseRef.current, walked, total };
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); map.current = null; };
    // The leg and stops are fixed for the lifetime of this component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function go() {
    if (phaseRef.current !== "ready") return;
    phaseRef.current = "walking";
    setPhase("walking");
  }

  const next = stops[stage];
  return <>
    <canvas ref={canvas} className="pixel-canvas" aria-label={t("A pixel-art map of our story, with the trail from stop to stop.", "我们故事的像素地图，路线连着每一站。")} />
    <div className="game-layer" ref={layer} aria-hidden="true">
      {stops.map((stop, i) => <div key={stop.key} className="pixel-label" ref={(el) => { labelEls.current[i] = el; }}
        data-state={i < stage ? "done" : i === stage ? "current" : "next"}>
        <span>{i < stage ? "✓ " : ""}{stop.title}</span>
      </div>)}
    </div>
    {phase === "ready" && !paused && <div className="walk-actions">
      <button type="button" className="walk-next" onClick={go} autoFocus>
        {stage === 0 ? t(`Set off for ${next.title}`, `出发去${next.title}`) : t(`On to ${next.title}`, `去下一站：${next.title}`)} <span aria-hidden="true">→</span>
      </button>
    </div>}
  </>;
}
