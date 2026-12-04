import { Radio, Satellite } from "lucide-react";

const COLORS = { green: "#8fe36b", orange: "#f6ad55", red: "#fc8181" };

export default function CommNetPanel({ comms, relay, onToggleRelay }) {
  if (!comms) return null;
  const bars = Math.round(comms.strength * 5);
  const color = COLORS[comms.quality] || COLORS.red;
  const status = comms.blackout
    ? "BLACKOUT"
    : comms.control === "lost"
      ? "NO LINK"
      : comms.hop === "relay"
        ? "RELAY"
        : comms.control === "crew"
          ? "CREW"
          : "DIRECT";

  return (
    <div className="pointer-events-auto mt-2 w-[244px] rounded-sm border border-[#2c3d38]/80 bg-[#070d10]/85 px-3 py-2 backdrop-blur">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.18em] text-[#8fa5a0]">
          <Radio className="h-3 w-3" /> CommNet · KSC
        </span>
        <span className="font-mono text-[8px] uppercase tracking-[0.12em]" style={{ color }}>
          {status}
        </span>
      </div>

      <div className="mt-1.5 flex items-end gap-[3px]">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="w-3 rounded-sm" style={{ height: 4 + i * 3, background: i < bars ? color : "#1a2725" }} />
        ))}
        <span className="ml-auto font-heading text-[13px] font-semibold tabular-nums" style={{ color }}>
          {Math.round(comms.strength * 100)}%
        </span>
      </div>

      <p className="mt-1 font-mono text-[8px] uppercase leading-relaxed tracking-[0.1em] text-[#5f7a76]">
        {comms.blocked
          ? comms.hop === "relay"
            ? "Mun occlusion — routed through relay"
            : "Mun occlusion — line of sight blocked"
          : `Direct to tracking station · ${(comms.distance / 1000).toFixed(0)} km`}
      </p>

      <button
        type="button"
        onClick={onToggleRelay}
        className={`mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-sm border py-1 font-mono text-[8px] uppercase tracking-[0.12em] transition-colors ${
          relay
            ? "border-[#f6ad55]/60 bg-[#f6ad55]/10 text-[#f6ad55]"
            : "border-[#2c3d38] text-[#8fa5a0] hover:border-[#8fe36b]/50 hover:text-[#a7f08a]"
        }`}
        title="Deploy or recall the relay satellite"
      >
        <Satellite className="h-3 w-3" /> {relay ? "Relay satellite in orbit" : "Deploy relay satellite"}
      </button>
    </div>
  );
}
