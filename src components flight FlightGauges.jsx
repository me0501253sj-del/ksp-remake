// Top-center flight gauges: ASL/AGL altimeter toggle, exponential vertical-speed
// tape, and a G-force meter. Sits above the navball as a compact HUD cluster.
import { Mountain } from "lucide-react";

function fmtAlt(alt) {
  const a = Math.max(0, alt);
  if (a < 1000) return `${a.toFixed(0)} m`;
  return `${(a / 1000).toFixed(2)} km`;
}

export default function FlightGauges({ hud, altMode, setAltMode, gforce }) {
  const agl = hud.h < 10000 ? hud.h : null;
  const shown = altMode === "agl" && agl != null ? agl : hud.h;
  const label = altMode === "agl" && agl != null ? "AGL" : "ASL";

  // exponential vertical-speed tape (compresses near the extremes)
  const vs = hud.vspeed || 0;
  const vNorm = Math.max(-1, Math.min(1, vs / 200)); // ±200 m/s full scale
  const yOff = -vNorm * 42;
  const vColor = vs > 5 ? "#8fe36b" : vs < -5 ? "#fc8181" : "#8fa5a0";

  const g = gforce || 0;
  const gColor = g > 4 ? "#fc8181" : g > 2 ? "#f6e05e" : "#8fe36b";

  return (
    <div className="flex items-stretch gap-2">
      {/* altimeter with ASL/AGL toggle */}
      <div className="flex flex-col items-center rounded-sm border border-[#2c3d38]/80 bg-[#070d10]/85 px-2.5 py-1.5 backdrop-blur">
        <button
          type="button"
          onClick={() => setAltMode((m) => (m === "asl" ? "agl" : "asl"))}
          className="flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.18em] text-[#5f7a76] hover:text-[#a7f08a]"
          title="Toggle Sea Level / Terrain Radar altitude"
        >
          <Mountain className="h-3 w-3" /> {label}
        </button>
        <p className="font-heading text-[20px] font-semibold leading-tight tabular-nums text-[#e7f1ec]">
          {fmtAlt(shown)}
        </p>
        <div className="flex gap-1">
          <button type="button" onClick={() => setAltMode("asl")} className={`rounded-sm px-1 font-mono text-[7px] uppercase ${altMode === "asl" ? "bg-[#8fe36b]/15 text-[#a7f08a]" : "text-[#4d6360]"}`}>ASL</button>
          <button type="button" onClick={() => setAltMode("agl")} className={`rounded-sm px-1 font-mono text-[7px] uppercase ${altMode === "agl" ? "bg-[#8fe36b]/15 text-[#a7f08a]" : "text-[#4d6360]"}`}>AGL</button>
        </div>
      </div>

      {/* vertical speed tape */}
      <div className="relative flex w-[34px] flex-col items-center rounded-sm border border-[#2c3d38]/80 bg-[#070d10]/85 py-1 backdrop-blur">
        <span className="font-mono text-[7px] uppercase tracking-[0.12em] text-[#5f7a76]">V/S</span>
        <div className="relative my-1 h-[96px] w-3 overflow-hidden rounded-sm bg-[#101a1d]">
          <div className="absolute left-0 top-1/2 h-px w-full bg-[#3f5652]" />
          {[0.33, 0.66].map((t) => (
            <div key={t} className="absolute left-0 h-px w-full bg-[#24322f]" style={{ top: `${t * 100}%` }} />
          ))}
          <div className="absolute left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-sm" style={{ top: `${50 + yOff / 96 * 100}%`, backgroundColor: vColor }} />
        </div>
        <span className="font-mono text-[8px] tabular-nums" style={{ color: vColor }}>
          {vs >= 0 ? "+" : ""}
          {vs.toFixed(0)}
        </span>
      </div>

      {/* G-force meter */}
      <div className="flex flex-col items-center rounded-sm border border-[#2c3d38]/80 bg-[#070d10]/85 px-2 py-1 backdrop-blur">
        <span className="font-mono text-[7px] uppercase tracking-[0.12em] text-[#5f7a76]">G</span>
        <p className="font-heading text-[18px] font-semibold leading-tight tabular-nums" style={{ color: gColor }}>
          {g.toFixed(1)}
        </p>
        <div className="mt-0.5 h-1 w-10 overflow-hidden rounded-full bg-[#101a1d]">
          <div className="h-full" style={{ width: `${Math.min(100, (g / 6) * 100)}%`, backgroundColor: gColor }} />
        </div>
      </div>
    </div>
  );
}
