import { Slider } from "@/components/ui/slider";
import { Trash2, Gauge, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { apsides, altitude, period, formatAlt, formatTime } from "@/lib/orbital";

function Stat({ label, value, accent }) {
  return (
    <div className="rounded-sm border border-[#24322f] bg-[#0c1417] px-2 py-1.5">
      <p className="font-mono text-[8px] uppercase tracking-[0.16em] text-[#5f7a76]">{label}</p>
      <p className={`font-heading text-[13px] font-semibold tabular-nums ${accent || "text-[#e7f1ec]"}`}>{value}</p>
    </div>
  );
}

export default function ManeuverEditor({ node, setNode, orbit, post, budget, burnRate = 0, onClear }) {
  if (!node || !post) return null;

  const curAps = apsides(orbit.a, orbit.e);
  const postAps = apsides(post.a, post.e);
  const dv = Math.hypot(node.prograde, node.radial, node.normal || 0);
  const within = dv <= budget;
  const burnTime = burnRate > 0 ? dv / burnRate : Infinity;
  const escape = !isFinite(postAps.apoapsis);
  const apoDelta = escape ? null : altitude(postAps.apoapsis) - altitude(curAps.apoapsis);

  const set = (field, value) => setNode((n) => ({ ...n, [field]: value }));

  return (
    <div className="pointer-events-auto w-[268px] rounded-sm border border-[#2c3d38]/90 bg-[#070d10]/92 p-3 backdrop-blur">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 font-heading text-[10px] font-semibold uppercase tracking-[0.22em] text-[#f6ad55]">
          <Gauge className="h-3.5 w-3.5" /> Maneuver Node
        </span>
        <button
          type="button"
          onClick={onClear}
          className="flex items-center gap-1 rounded-sm border border-[#2c3d38] px-1.5 py-1 font-mono text-[8px] uppercase tracking-[0.12em] text-[#8fa5a0] transition-colors hover:border-[#e8798a]/50 hover:text-[#e8798a]"
          title="Remove node"
        >
          <Trash2 className="h-3 w-3" /> Clear
        </button>
      </div>

      <div className="mt-3 space-y-3">
        <div>
          <div className="flex items-center justify-between">
            <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-[#8fa5a0]">Prograde Δv</span>
            <span className={`font-heading text-[12px] tabular-nums ${node.prograde >= 0 ? "text-[#8fe36b]" : "text-[#63b3ed]"}`}>
              {node.prograde >= 0 ? "+" : ""}
              {Math.round(node.prograde)} m/s
            </span>
          </div>
          <Slider
            value={[node.prograde]}
            min={-3000}
            max={3000}
            step={10}
            onValueChange={([v]) => set("prograde", v)}
            className="mt-1.5"
          />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-[#8fa5a0]">Radial Δv</span>
            <span className={`font-heading text-[12px] tabular-nums ${node.radial >= 0 ? "text-[#f6e05e]" : "text-[#b794f4]"}`}>
              {node.radial >= 0 ? "+" : ""}
              {Math.round(node.radial)} m/s
            </span>
          </div>
          <Slider
            value={[node.radial]}
            min={-1500}
            max={1500}
            step={10}
            onValueChange={([v]) => set("radial", v)}
            className="mt-1.5"
          />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-[#8fa5a0]">Normal Δv</span>
            <span className={`font-heading text-[12px] tabular-nums ${node.normal >= 0 ? "text-[#b794f4]" : "text-[#9ad8f0]"}`}>
              {node.normal >= 0 ? "+" : ""}
              {Math.round(node.normal || 0)} m/s
            </span>
          </div>
          <Slider
            value={[node.normal || 0]}
            min={-1500}
            max={1500}
            step={10}
            onValueChange={([v]) => set("normal", v)}
            className="mt-1.5"
          />
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-1.5">
        <Stat label="Burn Alt" value={formatAlt(post.r)} />
        <Stat
          label="Total Δv"
          value={`${Math.round(dv)} m/s`}
          accent={within ? "text-[#8fe36b]" : "text-[#fc8181]"}
        />
        <Stat label="New Pe" value={escape ? formatAlt(postAps.periapsis) : formatAlt(postAps.periapsis)} accent="text-[#63b3ed]" />
        <Stat
          label="New Ap"
          value={escape ? "ESCAPE" : formatAlt(postAps.apoapsis)}
          accent="text-[#63b3ed]"
        />
      </div>

      <div className="mt-1.5 grid grid-cols-2 gap-1.5">
        <Stat label="Burn Time" value={formatTime(burnTime)} accent="text-[#f6ad55]" />
        <Stat label="Δv Total" value={`${Math.round(dv)} m/s`} accent={within ? "text-[#8fe36b]" : "text-[#fc8181]"} />
      </div>

      <div className="mt-2 rounded-sm border border-[#24322f] bg-[#0c1417] px-2 py-1.5">
        <div className="flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.14em] text-[#5f7a76]">
          <span>Resulting orbit</span>
          <span>{escape ? "Hyperbolic" : `e = ${post.e.toFixed(3)}`}</span>
        </div>
        <p className="mt-0.5 font-mono text-[10px] tabular-nums text-[#b9cbc4]">
          {escape
            ? "Trajectory leaves Kerbin's SOI"
            : `Period ${formatTime(period(post.a))}`}
        </p>
        {!escape && apoDelta !== null && Math.abs(apoDelta) > 100 && (
          <p className={`mt-0.5 flex items-center gap-1 font-mono text-[10px] ${apoDelta > 0 ? "text-[#8fe36b]" : "text-[#63b3ed]"}`}>
            {apoDelta > 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
            Ap {apoDelta > 0 ? "+" : ""}
            {(apoDelta / 1000).toFixed(1)} km
          </p>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.14em]">
        <span className="text-[#5f7a76]">Vessel budget</span>
        <span className={within ? "text-[#8fe36b]" : "text-[#fc8181]"}>
          {Math.round(budget).toLocaleString()} m/s {within ? "✓" : "— INSUFFICIENT"}
        </span>
      </div>
    </div>
  );
}
