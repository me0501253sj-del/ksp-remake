import { Rocket } from "lucide-react";

// T-10 launch countdown UI: a "Start Countdown" button while sitting on the
// pad, and a crisp digital T- banner during the sequence.
export default function LaunchCountdown({ cdT, status, onStart, disabled }) {
  const counting = cdT != null;
  return (
    <div className="pointer-events-none absolute left-1/2 top-4 z-20 flex -translate-x-1/2 flex-col items-center gap-2">
      {counting && (
        <div className="rounded-sm border border-[#8fe36b]/50 bg-[#070d10]/90 px-6 py-2 text-center backdrop-blur">
          <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-[#5f7a76]">Launch Sequence</p>
          <p
            className="font-heading text-[34px] font-bold leading-none tabular-nums text-[#8fe36b]"
            style={{ textShadow: "0 0 14px rgba(143,227,107,0.5)" }}
          >
            T {cdT > 0 ? "-" : "+"} {Math.abs(cdT).toString().padStart(2, "0")}
          </p>
        </div>
      )}
      {status === "prelaunch" && !counting && (
        <button
          type="button"
          onClick={onStart}
          disabled={disabled}
          className="pointer-events-auto flex items-center gap-2 rounded-sm border border-[#8fe36b]/60 bg-[#8fe36b]/15 px-4 py-2 font-heading text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a7f08a] backdrop-blur transition-colors hover:bg-[#8fe36b]/25 disabled:opacity-40"
          title="Start the T-10 launch countdown (Spacebar still launches instantly)"
        >
          <Rocket className="h-4 w-4" /> Start Countdown (T-10)
        </button>
      )}
    </div>
  );
}
