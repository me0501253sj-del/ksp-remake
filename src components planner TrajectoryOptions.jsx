import { CheckCircle2, Clock, Fuel } from "lucide-react";
import { formatDuration } from "@/lib/planner";

const money = (v) => Math.round(v).toLocaleString("en-US");

export default function TrajectoryOptions({ plan, selected, onSelect }) {
  return (
    <div className="space-y-2">
      {plan.options.map((o) => {
        const active = selected === o.id;
        const ratio = plan.vehicleDv > 0 ? Math.min(1.2, o.dv / plan.vehicleDv) : 1.2;
        return (
          <button
            key={o.id}
            type="button"
            onClick={() => onSelect(o.id)}
            className={`w-full rounded-sm border p-2.5 text-left transition-colors ${
              active ? "border-[#8fe36b]/70 bg-[#8fe36b]/10" : "border-[#24322f] bg-[#0a1417] hover:border-[#3a4f49]"
            }`}
          >
            <div className="flex items-center gap-2">
              <span className={`font-heading text-[11px] uppercase tracking-[0.12em] ${active ? "text-[#a7f08a]" : "text-[#dbe6e2]"}`}>
                {o.label}
              </span>
              {o.optimal && (
                <span className="rounded-sm border border-[#8fe36b]/50 bg-[#8fe36b]/10 px-1 py-0.5 font-mono text-[7px] uppercase tracking-[0.14em] text-[#a7f08a]">
                  Optimal
                </span>
              )}
              {!o.feasible && (
                <span className="rounded-sm border border-[#fc8181]/50 bg-[#fc8181]/10 px-1 py-0.5 font-mono text-[7px] uppercase tracking-[0.14em] text-[#fc8181]">
                  Short {money(o.shortfall)} m/s
                </span>
              )}
              <span className="ml-auto font-heading text-[15px] font-semibold tabular-nums text-[#e7f1ec]">{money(o.dv)}</span>
              <span className="font-mono text-[8px] uppercase text-[#6b8280]">m/s</span>
            </div>

            <p className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-[#5f7a76]">{o.note}</p>

            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[#1a2725]">
              <div
                className="h-full transition-all duration-300"
                style={{ width: `${Math.min(100, ratio * 100)}%`, background: o.feasible ? "#8fe36b" : "#fc8181" }}
              />
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[8px] uppercase tracking-[0.08em] text-[#8fa5a0]">
              <span className="flex items-center gap-1">
                <Fuel className="h-2.5 w-2.5 text-[#8fe36b]" /> Eject {money(o.dv1)}
              </span>
              <span className="flex items-center gap-1">
                <CheckCircle2 className="h-2.5 w-2.5 text-[#63b3ed]" /> {plan.target.capture ? "Capture" : "Circularise"} {money(o.dv2)}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-2.5 w-2.5 text-[#f6e05e]" /> {formatDuration(o.time)}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
