import { Coins, TrendingUp, TrendingDown } from "lucide-react";
import { formatFunds } from "@/lib/career";

function Row({ icon: Icon, label, value, color, pct }) {
  return (
    <div>
      <div className="flex items-center justify-between font-mono text-[9px]">
        <span className="flex items-center gap-1.5 uppercase tracking-[0.12em] text-[#8fa5a0]">
          <Icon className="h-3 w-3" style={{ color }} /> {label}
        </span>
        <span className="tabular-nums" style={{ color }}>{value}</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#1a2725]">
        <div className="h-full rounded-full" style={{ width: `${Math.min(pct * 100, 100).toFixed(0)}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

export default function FundsExpenseBox({ history, currentFunds, inCareer }) {
  const income = (history || []).reduce((s, m) => s + (m.income || 0), 0);
  const expense = (history || []).reduce((s, m) => s + (m.expense || 0), 0);
  const net = income - expense;
  const max = Math.max(income, expense, 1);

  return (
    <div className="rounded-sm border border-[#2c3d38] bg-[#0a1215] p-3">
      <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.18em] text-[#5f7a76]">
        <Coins className="h-3.5 w-3.5 text-[#8fe36b]" /> Budget Summary
      </div>
      {!inCareer ? (
        <p className="mt-3 font-mono text-[9px] text-[#4d6360]">Sandbox mode — funds and expenses are not tracked.</p>
      ) : (
        <>
          <div className="mt-2.5 space-y-2.5">
            <Row icon={TrendingUp} label="Income (rewards + recovery)" value={formatFunds(income)} color="#8fe36b" pct={income / max} />
            <Row icon={TrendingDown} label="Expenses (launch costs)" value={formatFunds(expense)} color="#fc8181" pct={expense / max} />
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-[#24322f] pt-2">
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#5f7a76]">Net over all missions</span>
            <span className={`font-heading text-[14px] tabular-nums ${net >= 0 ? "text-[#8fe36b]" : "text-[#fc8181]"}`}>
              {net >= 0 ? "+" : ""}
              {formatFunds(net)}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between font-mono text-[9px]">
            <span className="uppercase tracking-[0.12em] text-[#5f7a76]">Current funds</span>
            <span className="tabular-nums text-[#a7f08a]">{formatFunds(currentFunds)}</span>
          </div>
        </>
      )}
    </div>
  );
}
