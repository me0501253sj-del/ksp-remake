import { formatFunds } from "@/lib/career";

const OUTCOME_COLOR = {
  Success: "#8fe36b",
  Recovered: "#63b3ed",
  Orbital: "#a7f08a",
  Crashed: "#fc8181",
  Lost: "#e8798a",
};

function fmtDuration(s) {
  const m = Math.floor(s / 60);
  const sec = Math.round(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export default function MissionLog({ history }) {
  if (!history || history.length === 0) {
    return (
      <div className="rounded-sm border border-[#24322f] bg-[#0c1417] px-4 py-8 text-center">
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#4d6360]">No missions recorded yet</p>
        <p className="mt-1 font-mono text-[9px] text-[#3f5652]">Launch a vessel — every flight is logged here.</p>
      </div>
    );
  }
  return (
    <div className="overflow-hidden rounded-sm border border-[#24322f]">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="bg-[#0a1215] font-mono text-[8px] uppercase tracking-[0.14em] text-[#5f7a76]">
            <th className="px-3 py-2 font-normal">Outcome</th>
            <th className="px-3 py-2 font-normal">Vessel</th>
            <th className="px-3 py-2 font-normal">Contract</th>
            <th className="px-3 py-2 text-right font-normal">Max Alt</th>
            <th className="px-3 py-2 text-right font-normal">Time</th>
            <th className="px-3 py-2 text-right font-normal">Crew</th>
            <th className="px-3 py-2 text-right font-normal">Funds</th>
            <th className="px-3 py-2 text-right font-normal">Rep</th>
          </tr>
        </thead>
        <tbody>
          {history.map((m) => {
            const color = OUTCOME_COLOR[m.outcome] || "#b9cbc4";
            return (
              <tr key={m.id} className="border-t border-[#1a2725] font-mono text-[10px] tabular-nums hover:bg-[#0c1417]">
                <td className="px-3 py-2">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                    <span style={{ color }}>{m.outcome}</span>
                  </span>
                </td>
                <td className="px-3 py-2 max-w-[140px] truncate text-[#dbe6e2]">{m.vessel}</td>
                <td className="px-3 py-2 max-w-[130px] truncate text-[#8fa5a0]">{m.contract || "—"}</td>
                <td className="px-3 py-2 text-right text-[#b9cbc4]">{(m.maxAlt / 1000).toFixed(1)} km</td>
                <td className="px-3 py-2 text-right text-[#b9cbc4]">{fmtDuration(m.duration)}</td>
                <td className="px-3 py-2 text-right text-[#8fa5a0]">{m.crew > 0 ? `${m.crew}` : "—"}</td>
                <td className={`px-3 py-2 text-right ${m.fundsDelta >= 0 ? "text-[#8fe36b]" : "text-[#fc8181]"}`}>
                  {m.fundsDelta === 0 ? "—" : `${m.fundsDelta >= 0 ? "+" : ""}${formatFunds(m.fundsDelta)}`}
                </td>
                <td className={`px-3 py-2 text-right ${m.repDelta >= 0 ? "text-[#f6e05e]" : "text-[#fc8181]"}`}>
                  {m.repDelta === 0 ? "—" : `${m.repDelta >= 0 ? "+" : ""}${m.repDelta}`}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
