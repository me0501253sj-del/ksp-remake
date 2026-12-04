import { Check } from "lucide-react";

function Led({ color, glow, pulse }) {
  return (
    <span
      className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${pulse ? "animate-pulse" : ""}`}
      style={{
        backgroundColor: color,
        boxShadow: glow ? `0 0 7px 1.5px ${color}` : "inset 0 0 0 1px rgba(255,255,255,0.08)",
      }}
    />
  );
}

export default function StageStatusLights({ rows = [], hud, sepPulse }) {
  const stage = hud?.stage ?? 0;
  const thrustOn = !!hud?.thrustOn;
  const flight = hud?.status === "flight";
  const order = rows.map((_, i) => i).reverse().slice(0, 6);

  return (
    <div className="absolute right-4 top-[132px] z-20 w-[198px] rounded-sm border border-[#2c3d38]/80 bg-[#070d10]/88 p-2.5 backdrop-blur">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[8px] uppercase tracking-[0.2em] text-[#5f7a76]">Stage Lamps</span>
        <span
          className="flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.12em]"
          style={{ color: thrustOn ? "#8fe36b" : "#6b8280" }}
        >
          <Led color={thrustOn ? "#8fe36b" : "#33443f"} glow={thrustOn} pulse={thrustOn} />
          Engines
        </span>
      </div>

      {sepPulse && (
        <div className="mt-1.5 flex items-center gap-1.5 rounded-sm border border-[#8fe36b]/50 bg-[#8fe36b]/12 px-1.5 py-1">
          <Check className="h-3 w-3 text-[#a7f08a]" />
          <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-[#a7f08a]">
            Separation complete
          </span>
        </div>
      )}

      <div className="mt-2 space-y-1">
        {order.length === 0 && (
          <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-[#4d6360]">No stages</p>
        )}
        {order.map((i) => {
          const row = rows[i];
          const separated = i < stage;
          const active = i === stage;
          const color = separated ? "#5ee27a" : active ? (thrustOn ? "#ffb020" : "#f6e05e") : "#2f403c";
          const label = separated ? "SEP" : active ? (thrustOn ? "FIRE" : flight ? "LIVE" : "READY") : "IDLE";
          return (
            <div
              key={i}
              className="flex items-center gap-1.5 rounded-sm border px-1.5 py-1"
              style={{
                borderColor: active ? "rgba(143,227,107,0.35)" : "rgba(44,61,56,0.6)",
                backgroundColor: active ? "rgba(143,227,107,0.06)" : "transparent",
              }}
              title={(row?.engineNames || []).join(", ") || "No engines in this stage"}
            >
              <Led color={color} glow={separated || active} pulse={active && thrustOn} />
              <span className="font-heading text-[10px] font-semibold tabular-nums text-[#dbe6e2]">
                S{i + 1}
              </span>
              <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-[#6b8280]">
                {row?.engineCount || 0} eng
              </span>
              <span
                className="ml-auto font-mono text-[8px] uppercase tracking-[0.12em]"
                style={{ color }}
              >
                {label}
              </span>
            </div>
          );
        })}
      </div>

      <p className="mt-1.5 border-t border-[#2c3d38]/60 pt-1 font-mono text-[8px] uppercase tracking-[0.1em] text-[#4d6360]">
        Green = staged · Amber = firing
      </p>
    </div>
  );
}
