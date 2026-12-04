import { Check, X, Flag, Coins, Star } from "lucide-react";

const DIFF = {
  easy: { label: "Easy", color: "#8fe36b" },
  medium: { label: "Medium", color: "#f6e05e" },
  hard: { label: "Hard", color: "#fc8181" },
};

function targetText(c) {
  if (c.type === "altitude") return `Reach ${c.target / 1000} km altitude`;
  if (c.type === "suborbital") return `Exceed ${c.target / 1000} km altitude`;
  if (c.type === "orbit") return `Reach space and land safely`;
  if (c.type === "land") return `Land intact under 12 m/s`;
  return c.body;
}

export default function ContractCard({ contract, onAccept, onAbandon }) {
  const d = DIFF[contract.difficulty] || DIFF.medium;
  const active = contract.status === "active";
  return (
    <div
      className={`rounded-sm border p-3 transition-colors ${
        active ? "border-[#8fe36b]/55 bg-[#8fe36b]/[0.06]" : "border-[#24322f] bg-[#0c1417] hover:border-[#3f5652]"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="rounded-sm border px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.12em]" style={{ borderColor: `${d.color}55`, color: d.color }}>
              {d.label}
            </span>
            {active && (
              <span className="flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.12em] text-[#a7f08a]">
                <Flag className="h-2.5 w-2.5" /> Active
              </span>
            )}
          </div>
          <h3 className="mt-1 font-heading text-[12px] font-semibold tracking-wide text-[#e7f1ec]">{contract.title}</h3>
        </div>
      </div>
      <p className="mt-1 font-mono text-[9px] leading-relaxed text-[#8fa5a0]">{contract.body}</p>
      <p className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-[#5f7a76]">Objective: <span className="text-[#b9cbc4]">{targetText(contract)}</span></p>

      <div className="mt-2.5 flex items-center justify-between border-t border-[#24322f] pt-2">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1 font-heading text-[12px] tabular-nums text-[#8fe36b]">
            <Coins className="h-3.5 w-3.5" /> {contract.rewardBase.toLocaleString()}
          </span>
          <span className="flex items-center gap-1 font-mono text-[10px] tabular-nums text-[#f6e05e]">
            <Star className="h-3 w-3" /> +{contract.rep}
          </span>
        </div>
        {active ? (
          <button
            type="button"
            onClick={() => onAbandon(contract.id)}
            className="flex items-center gap-1 rounded-sm border border-[#2c3d38] px-2 py-1 font-mono text-[9px] uppercase tracking-[0.1em] text-[#8fa5a0] transition-colors hover:border-[#e8798a]/50 hover:text-[#e8798a]"
          >
            <X className="h-3 w-3" /> Abandon
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onAccept(contract.id)}
            className="flex items-center gap-1 rounded-sm border border-[#8fe36b]/50 bg-[#8fe36b]/10 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.1em] text-[#a7f08a] transition-colors hover:bg-[#8fe36b]/20"
          >
            <Check className="h-3 w-3" /> Accept
          </button>
        )}
      </div>
      <p className="mt-1 font-mono text-[7px] uppercase tracking-[0.1em] text-[#4d6360]">Reward scales with vehicle complexity</p>
    </div>
  );
}
