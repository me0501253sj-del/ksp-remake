import { Layers, RefreshCw } from "lucide-react";
import { formatDv, formatTime } from "@/lib/engineering";
import { stageSequence } from "@/lib/planner";

export default function StagingSequence({ analysis, onRebuild }) {
  const stages = stageSequence(analysis);

  return (
    <div className="rounded-sm border border-[#24322f] bg-[#0a1417]">
      <header className="flex items-center justify-between border-b border-[#24322f] px-2.5 py-1.5">
        <p className="flex items-center gap-1.5 font-heading text-[10px] uppercase tracking-[0.16em] text-[#cfe0da]">
          <Layers className="h-3 w-3 text-[#8fe36b]" /> Default staging
        </p>
        <button
          type="button"
          onClick={onRebuild}
          className="flex items-center gap-1 rounded-sm border border-[#2c3d38] px-1.5 py-0.5 font-mono text-[7px] uppercase tracking-[0.1em] text-[#8fa5a0] transition-colors hover:border-[#8fe36b]/50 hover:text-[#a7f08a]"
          title="Rebuild the stage order from the vehicle layout and save it"
        >
          <RefreshCw className="h-2.5 w-2.5" /> Rebuild
        </button>
      </header>

      {stages.length === 0 ? (
        <p className="px-2.5 py-3 font-mono text-[8px] uppercase tracking-[0.1em] text-[#4d6360]">No stages — build a vessel in the VAB</p>
      ) : (
        <div className="divide-y divide-[#1a2725]">
          {stages.map((s) => (
            <div key={s.index} className="flex items-center gap-2 px-2.5 py-1.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-sm border border-[#2c3d38] font-mono text-[8px] text-[#8fe36b]">
                {s.index}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-mono text-[8px] uppercase tracking-[0.08em] text-[#b9cbc4]">{s.engines}</p>
                <p className="font-mono text-[7px] uppercase tracking-[0.08em] text-[#5f7a76]">
                  TWR {s.twr.toFixed(2)} · {formatTime(s.burnTime)} burn
                </p>
              </div>
              <span className={`font-heading text-[11px] tabular-nums ${s.deltaV > 0 ? "text-[#8fe36b]" : "text-[#4d6360]"}`}>
                {formatDv(s.deltaV)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
