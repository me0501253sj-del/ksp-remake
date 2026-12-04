import { Trophy, XCircle } from "lucide-react";
import { formatFunds } from "@/lib/career";

// End-of-mission debrief overlay: outcome, science, altitude, flight time and
// the career-mode funds/reputation deltas.
export default function MissionResult({ result, careerMode, onFlyAgain, onMissionControl }) {
  if (!result) return null;
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#050a0d]/70 backdrop-blur-sm">
      <div className="w-[380px] max-w-[92vw] rounded-sm border border-[#2c3d38] bg-[#0a1215] p-5 shadow-2xl">
        <div className="flex items-center gap-2">
          {result.outcome === "Success" ? <Trophy className="h-5 w-5 text-[#8fe36b]" /> : <XCircle className="h-5 w-5 text-[#fc8181]" />}
          <h2 className="font-heading text-[14px] font-semibold uppercase tracking-[0.18em] text-[#e7f1ec]">Mission {result.outcome}</h2>
        </div>
        {result.contract && (
          <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.12em] text-[#8fa5a0]">
            {result.contract} — {result.objectiveOk ? "objective met" : "objective not met"}
          </p>
        )}
        <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#a7f08a]">
          +{result.science} science points earned
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-[10px]">
          <div className="rounded-sm border border-[#24322f] px-2 py-1.5">
            <p className="text-[8px] uppercase tracking-[0.14em] text-[#5f7a76]">Max Altitude</p>
            <p className="text-[#a7f08a]">{(result.maxAlt / 1000).toFixed(1)} km</p>
          </div>
          <div className="rounded-sm border border-[#24322f] px-2 py-1.5">
            <p className="text-[8px] uppercase tracking-[0.14em] text-[#5f7a76]">Flight Time</p>
            <p className="text-[#b9cbc4]">
              {Math.floor(result.duration / 60)}:{Math.floor(result.duration % 60).toString().padStart(2, "0")}
            </p>
          </div>
          {careerMode === "career" && (
            <>
              <div className="rounded-sm border border-[#24322f] px-2 py-1.5">
                <p className="text-[8px] uppercase tracking-[0.14em] text-[#5f7a76]">Funds</p>
                <p className={result.fundsDelta >= 0 ? "text-[#8fe36b]" : "text-[#fc8181]"}>
                  {result.fundsDelta >= 0 ? "+" : ""}
                  {formatFunds(result.fundsDelta)}
                </p>
              </div>
              <div className="rounded-sm border border-[#24322f] px-2 py-1.5">
                <p className="text-[8px] uppercase tracking-[0.14em] text-[#5f7a76]">Reputation</p>
                <p className={result.repDelta >= 0 ? "text-[#f6e05e]" : "text-[#fc8181]"}>
                  {result.repDelta >= 0 ? "+" : ""}
                  {result.repDelta}
                </p>
              </div>
            </>
          )}
        </div>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onFlyAgain}
            className="flex-1 rounded-sm border border-[#2c3d38] py-2 font-mono text-[9px] uppercase tracking-[0.12em] text-[#8fa5a0] hover:text-[#dbe6e2]"
          >
            Fly Again
          </button>
          <button
            type="button"
            onClick={onMissionControl}
            className="flex-1 rounded-sm border border-[#8fe36b]/50 bg-[#8fe36b]/15 py-2 font-heading text-[10px] font-semibold uppercase tracking-[0.14em] text-[#a7f08a] hover:bg-[#8fe36b]/25"
          >
            Mission Control
          </button>
        </div>
      </div>
    </div>
  );
}
