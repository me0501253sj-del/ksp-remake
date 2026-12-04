import { Lock, Check, FlaskConical } from "lucide-react";
import { TECH_TIERS, TECH_NODES } from "@/lib/techtree";
import { PARTS_BY_ID } from "@/lib/parts";

export default function TechTree({ career, onUnlock }) {
  const unlocked = new Set(career.unlocked || ["starter"]);
  const science = career.science || 0;
  const sandbox = career.mode === "sandbox";

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
      {TECH_TIERS.map((tier) => (
        <div key={tier.id}>
          <div className="mb-2 border-b border-[#24322f] pb-1.5">
            <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.2em] text-[#a7f08a]">
              Tier {tier.id} · {tier.name}
            </p>
            <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-[#5f7a76]">{tier.blurb}</p>
          </div>
          <div className="space-y-2.5">
            {TECH_NODES.filter((n) => n.tier === tier.id).map((node) => {
              const owned = sandbox || unlocked.has(node.id);
              const affordable = science >= node.cost;
              return (
                <div
                  key={node.id}
                  className={`rounded-sm border p-2.5 ${owned ? "border-[#8fe36b]/40 bg-[#8fe36b]/5" : "border-[#24322f] bg-[#0c1417]"}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-heading text-[12px] font-medium text-[#e7f1ec]">{node.name}</span>
                    {owned ? (
                      <span className="flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.12em] text-[#8fe36b]">
                        <Check className="h-3 w-3" /> Owned
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 font-mono text-[9px] tabular-nums text-[#f6e05e]">
                        <FlaskConical className="h-3 w-3" /> {node.cost}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-[#9db3ad]">{node.desc}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {node.parts.slice(0, 4).map((pid) => (
                      <span
                        key={pid}
                        className="rounded-sm bg-[#1a2725] px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.06em] text-[#8fa5a0]"
                      >
                        {PARTS_BY_ID[pid]?.short || pid}
                      </span>
                    ))}
                    {node.parts.length > 4 && <span className="font-mono text-[8px] text-[#5f7a76]">+{node.parts.length - 4}</span>}
                  </div>
                  {!owned && !sandbox && (
                    <button
                      type="button"
                      disabled={!affordable}
                      onClick={() => onUnlock(node.id)}
                      className={`mt-2 w-full rounded-sm border py-1.5 font-heading text-[10px] font-semibold uppercase tracking-[0.14em] transition-colors ${
                        affordable
                          ? "border-[#8fe36b]/50 bg-[#8fe36b]/15 text-[#a7f08a] hover:bg-[#8fe36b]/25"
                          : "border-[#24322f] text-[#4d6360]"
                      }`}
                    >
                      {affordable ? `Unlock · ${node.cost} sci` : `Need ${node.cost} science`}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
