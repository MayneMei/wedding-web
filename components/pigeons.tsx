import type { CSSProperties } from "react";

/** Two pigeons strolling on the meadow below Europe: a few steps, a peck, and back again.
 *  Drawn like the landmark stickers; all the moving is CSS (game.css, "Pigeons"). */
const INK = "#33415c";
const birds = [
  { x: 63, y: 56.2, body: "#a9b4c9", shade: "#8b97b0", wing: "#c6cedd", bar: "#59657f", neck: "#7fa99a", go: 2.7, time: 17, delay: 0 },
  { x: 69.4, y: 51.4, body: "#fdf3e0", shade: "#e6d5b7", wing: "#fffaf0", bar: "#d9c39d", neck: "#f3dfc0", go: -1.6, time: 14, delay: -5 },
];
const leg = (x: number) => <path d={`M${x} 66V83M${x - 4} 85L${x} 82L${x + 9} 85`} stroke="#e0785a" strokeWidth="4.5" />;

export function Pigeons() {
  return <>{birds.map((b, i) => <span key={i} className="map-pigeon" aria-hidden="true"
    style={{ left: b.x + "%", top: b.y + "%", zIndex: 10 + Math.round(b.y * 2), "--go": b.go * 100 + "%", "--face": Math.sign(b.go), "--time": b.time + "s", "--late": b.delay + "s" } as CSSProperties}>
    <svg viewBox="-2 0 104 92" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="48" cy="85" rx="30" ry="5" fill="#6f7f4a" opacity=".32" />
      <g className="pigeon-stand">{leg(44)}{leg(55)}</g>
      <g className="pigeon-step"><g className="pigeon-leg">{leg(49)}</g><g className="pigeon-leg">{leg(49)}</g></g>
      <g className="pigeon-body">
        <path d="M26 47L3 60Q1 67 8 68L34 67Z" fill={b.shade} stroke={INK} strokeWidth="6" />
        <path d="M21 50C29 34 52 29 66 36C79 43 79 61 65 69C48 77 27 71 21 50Z" fill={b.body} stroke={INK} strokeWidth="6" />
        <path d="M33 66C44 72 58 71 66 65C74 60 76 52 73 45C72 58 52 66 33 66Z" fill={b.shade} />
        <g className="pigeon-head">
          <path d="M86 18L99 25L86 29Z" fill="#6b7890" stroke={INK} strokeWidth="5" />
          <path d="M54 42C59 33 59 23 65 16C73 7 89 11 89 24C89 34 80 39 78 52C72 60 58 56 54 42Z" fill={b.body} />
          <path d="M57 38C64 41 74 42 81 37C78 43 78 47 78 52C72 60 58 56 54 42Z" fill={b.neck} />
          <path d="M54 39C59 32 59 23 65 16C73 7 89 11 89 24C89 34 79 39 76.5 56" stroke={INK} strokeWidth="6" />
          <circle cx="77" cy="21" r="4.6" fill="#ee8a3c" /><circle cx="77.6" cy="21" r="2.6" fill="#232a42" />
        </g>
        <path d="M20 57C30 41 50 39 62 47C58 60 42 65 20 57Z" fill={b.wing} stroke={INK} strokeWidth="4.5" />
        <path d="M37 46L33 58M46 45L43 59" stroke={b.bar} strokeWidth="4" />
      </g>
    </svg>
  </span>)}</>;
}
