import { Thermometer, AlertTriangle } from "lucide-react";

// status from temp/maxTemp ratio
export function thermalStatus(ratio) {
  if (ratio < 0.5) return { key: "nominal", label: "Nominal", color: "#8fe36b" };
  if (ratio < 0.7) return { key: "warm", label: "Warm", color: "#f6e05e" };
  if (ratio < 0.85) return { key: "hot", label: "Hot", color: "#f6ad55" };
  if (ratio < 0.95) return { key: "critical", label: "Critical", color: "#fc8181" };
  return { key: "failure", label: "Failure", color: "#ff4444" };
}

function PartRow({ part }) {
  const status = thermalStatus(part.ratio);
  const flash = part.ratio >= 0.95;
  return (
    <div className="flex items-center gap-2">
      <span
        className={`h-2 w-2 shrink-0 rounded-full ${flash ? "animate-pulse" : ""}`}
        style={{ backgroundColor: status.color }}
      />
      <span className="max-w-[120px] truncate font-mono text-[9px] uppercase tracking-[0.06em] text-[#b9cbc4]">
        {part.name}
      </span>
      <div className="ml-auto h-1.5 w-16 overflow-hidden rounded-full bg-[#1a2725]">
        <div
          className="h-full transition-all duration-150"
          style={{ width: `${Math.min(part.ratio * 100, 100)}%`, backgroundColor: status.color }}
        />
      </div>
      <span className="w-14 text-right font-mono text-[9px] tabular-nums" style={{ color: status.color }}>
        {Math.round(part.temp)}K
      </span>
    </div>
  );
}

export default function ThermalGauge({ thermal }) {
  if (!thermal || !thermal.active) return null;
  const hottest = thermal.hottest;
  if (!hottest) return null;
  const status = thermalStatus(hottest.ratio);
  const warn = hottest.ratio >= 0.7;

  return (
    <div className="pointer-events-none absolute right-4 top-20 w-56 rounded-sm border border-[#2c3d38]/80 bg-[#070d10]/85 p-3 backdrop-blur">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-[#8fa5a0]">
          <Thermometer className="h-3.5 w-3.5" style={{ color: status.color }} /> Thermal
        </span>
        {warn && (
          <span className={`flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.1em] ${hottest.ratio >= 0.95 ? "animate-pulse" : ""}`} style={{ color: status.color }}>
            <AlertTriangle className="h-3 w-3" /> {status.label}
          </span>
        )}
      </div>

      <div className="mt-2">
        <div className="flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.12em] text-[#5f7a76]">
          <span className="max-w-[120px] truncate">{hottest.name}</span>
          <span style={{ color: status.color }}>{Math.round(hottest.temp)}K</span>
        </div>
        <div className="relative mt-1 h-2.5 overflow-hidden rounded-full bg-[#1a2725]">
          <div
            className={`h-full transition-all duration-150 ${hottest.ratio >= 0.95 ? "animate-pulse" : ""}`}
            style={{ width: `${Math.min(hottest.ratio * 100, 100)}%`, backgroundColor: status.color }}
          />
          {/* structural limit marker */}
          <div className="absolute right-0 top-0 h-full w-px bg-[#fc8181]/70" />
        </div>
        <div className="mt-0.5 flex justify-between font-mono text-[7px] uppercase tracking-[0.1em] text-[#4d6360]">
          <span>0K</span>
          <span>limit {Math.round(hottest.maxTemp)}K</span>
        </div>
      </div>

      {thermal.parts && thermal.parts.length > 1 && (
        <div className="mt-2 space-y-1 border-t border-[#24322f] pt-2">
          {thermal.parts.slice(0, 3).map((p) => (
            <PartRow key={p.uid} part={p} />
          ))}
        </div>
      )}
    </div>
  );
}
