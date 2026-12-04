import { Mountain, Gauge, Clock, Boxes, Layers, Flame, Users, Beaker } from "lucide-react";

const OUTCOME_COLOR = {
  Success: "#8fe36b",
  Recovered: "#63b3ed",
  Orbital: "#a7f08a",
  Crashed: "#fc8181",
  Lost: "#e8798a",
};

function fmtDur(s) {
  const m = Math.floor(s / 60);
  const sec = Math.round(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

function Metric({ icon: Icon, label, value }) {
  return (
    <div>
      <p className="flex items-center gap-1 font-mono text-[7px] uppercase tracking-[0.12em] text-[#5f7a76]">
        <Icon className="h-2.5 w-2.5" /> {label}
      </p>
      <p className="font-heading text-[12px] font-semibold tabular-nums text-[#dbe6e2]">{value}</p>
    </div>
  );
}

export default function MissionEntry({ mission }) {
  const m = { maxAlt: 0, maxV: 0, duration: 0, partCount: 0, stageCount: 0, engineCount: 0, crew: 0, instruments: 0, science: 0, fundsDelta: 0, repDelta: 0, ...mission };
  const color = OUTCOME_COLOR[m.outcome] || "#b9cbc4";
  const date = new Date(m.date).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="rounded-sm border border-[#24322f] bg-[#0c1417] p-3.5 transition-colors hover:border-[#3f5652]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
          <div className="min-w-0">
            <p className="font-heading text-[13px] font-semibold tracking-wide text-[#e7f1ec]">{m.vessel}</p>
            <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-[#5f7a76]">
              {date} · <span style={{ color }}>{m.outcome}</span>
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="font-heading text-[18px] font-semibold tabular-nums text-[#a7f08a]">+{m.science}</p>
          <p className="font-mono text-[7px] uppercase tracking-[0.14em] text-[#5f7a76]">science</p>
        </div>
      </div>

      {m.contract && (
        <p className="mt-2 font-mono text-[9px] text-[#8fa5a0]">
          Contract: <span className="text-[#b9cbc4]">{m.contract}</span>
        </p>
      )}

      <div className="mt-2.5 grid grid-cols-3 gap-x-4 gap-y-2 border-t border-[#24322f] pt-2.5 sm:grid-cols-4 lg:grid-cols-7">
        <Metric icon={Mountain} label="Max Alt" value={`${(m.maxAlt / 1000).toFixed(1)} km`} />
        <Metric icon={Gauge} label="Max Vel" value={`${Math.round(m.maxV)} m/s`} />
        <Metric icon={Clock} label="Duration" value={fmtDur(m.duration)} />
        <Metric icon={Boxes} label="Parts" value={m.partCount} />
        <Metric icon={Layers} label="Stages" value={m.stageCount} />
        <Metric icon={Flame} label="Engines" value={m.engineCount} />
        <Metric icon={Users} label="Crew" value={m.crew > 0 ? m.crew : "—"} />
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[9px]">
        <span className="flex items-center gap-1 text-[#5f7a76]">
          <Beaker className="h-3 w-3" /> Instruments: <span className="text-[#b9cbc4]">{m.instruments}</span>
        </span>
        {m.fundsDelta !== 0 && (
          <span className={m.fundsDelta >= 0 ? "text-[#8fe36b]" : "text-[#fc8181]"}>
            Funds {m.fundsDelta >= 0 ? "+" : ""}
            {m.fundsDelta.toLocaleString()}
          </span>
        )}
        {m.repDelta !== 0 && (
          <span className={m.repDelta >= 0 ? "text-[#f6e05e]" : "text-[#fc8181]"}>
            Rep {m.repDelta >= 0 ? "+" : ""}
            {m.repDelta}
          </span>
        )}
      </div>
    </div>
  );
}
