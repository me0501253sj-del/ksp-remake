import { Fuel } from "lucide-react";

function fmtBurn(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "—";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function FuelMonitor({ hud }) {
  const cap = hud.fuelCap || 0;
  const mass = hud.fuelMass || 0;
  const rate = hud.fuelRate || 0;
  const pct = cap > 0 ? Math.max(0, Math.min(1, mass / cap)) : 0;
  const burn = rate > 0.00001 ? mass / rate : 0;
  const totalPct = hud.totalCap > 0 ? Math.max(0, Math.min(1, hud.totalFuel / hud.totalCap)) : 0;
  const low = pct < 0.2 && cap > 0;

  return (
    <div className="absolute bottom-[186px] left-4 z-20 w-56 rounded-sm border border-[#2c3d38]/80 bg-[#070d10]/88 p-3 backdrop-blur">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-[#8fa5a0]">
          <Fuel className="h-3 w-3" /> Propellant
        </span>
        <span className={`font-heading text-[12px] tabular-nums ${low ? "text-[#fc8181]" : "text-[#a7f08a]"}`}>
          {Math.round(pct * 100)}%
        </span>
      </div>

      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#1a2725]">
        <div
          className="h-full transition-all duration-150"
          style={{ width: `${pct * 100}%`, backgroundColor: low ? "#fc8181" : "#8fe36b" }}
        />
      </div>

      <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1.5">
        <div>
          <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-[#5f7a76]">Tank size</p>
          <p className="font-heading text-[11px] tabular-nums text-[#e7f1ec]">
            {cap.toFixed(2)} <span className="text-[8px] font-normal text-[#6b8280]">t</span>
          </p>
        </div>
        <div>
          <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-[#5f7a76]">Remaining</p>
          <p className="font-heading text-[11px] tabular-nums text-[#e7f1ec]">
            {mass.toFixed(2)} <span className="text-[8px] font-normal text-[#6b8280]">t</span>
          </p>
        </div>
        <div>
          <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-[#5f7a76]">Consumption</p>
          <p className={`font-heading text-[11px] tabular-nums ${rate > 0 ? "text-[#f6e05e]" : "text-[#8fa5a0]"}`}>
            {(rate * 1000).toFixed(1)} <span className="text-[8px] font-normal text-[#6b8280]">kg/s</span>
          </p>
        </div>
        <div>
          <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-[#5f7a76]">Burn left</p>
          <p className="font-heading text-[11px] tabular-nums text-[#e7f1ec]">{fmtBurn(burn)}</p>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between border-t border-[#2c3d38]/60 pt-1.5 font-mono text-[8px] uppercase tracking-[0.1em] text-[#4d6360]">
        <span>Vessel total</span>
        <span className="tabular-nums text-[#8fa5a0]">
          {(hud.totalFuel || 0).toFixed(2)} / {(hud.totalCap || 0).toFixed(2)} t · {Math.round(totalPct * 100)}%
        </span>
      </div>
    </div>
  );
}
