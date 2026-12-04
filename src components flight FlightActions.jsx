import { ChevronUp, Flame, RotateCcw, Rocket, Trophy, Video } from "lucide-react";

// Bottom-right mission action bar, docked clear of the crew portrait so it is
// never clipped by the corner: end / reset / save / record / stage / launch.
export default function FlightActions({
  status,
  onEndMission,
  onReset,
  onSaveMission,
  onRecord,
  onStage,
  onIgnite,
}) {
  return (
    <div className="absolute bottom-4 right-[175px] z-20 flex items-center gap-1.5">
      {status === "flight" && (
        <button
          type="button"
          onClick={onEndMission}
          className="flex items-center gap-1.5 rounded-sm border border-[#f6e05e]/50 bg-[#070d10]/85 px-2.5 py-2 font-mono text-[9px] uppercase tracking-[0.12em] text-[#f6e05e] backdrop-blur hover:bg-[#f6e05e]/10"
        >
          <Trophy className="h-3 w-3" /> End Mission
        </button>
      )}
      <button
        type="button"
        onClick={onReset}
        className="flex items-center gap-1.5 rounded-sm border border-[#2c3d38] bg-[#070d10]/85 px-2.5 py-2 font-mono text-[9px] uppercase tracking-[0.12em] text-[#8fa5a0] backdrop-blur hover:text-[#dbe6e2]"
      >
        <RotateCcw className="h-3 w-3" /> Reset
      </button>
      <button
        type="button"
        onClick={onSaveMission}
        className="flex items-center gap-1.5 rounded-sm border border-[#63b3ed]/50 bg-[#63b3ed]/10 px-2.5 py-2 font-mono text-[9px] uppercase tracking-[0.12em] text-[#63b3ed] backdrop-blur transition-colors hover:bg-[#63b3ed]/20"
        title="Save this mission — resume it from the Tracking Station (F5)"
      >
        <Video className="h-3 w-3" /> Save Flight
      </button>
      <button
        type="button"
        onClick={onRecord}
        className="flex items-center justify-center rounded-sm border border-[#2c3d38] bg-[#070d10]/85 px-2 py-2 text-[#8fa5a0] backdrop-blur transition-colors hover:text-[#a7f08a]"
        title="Save a flight recording for playback"
        aria-label="Save flight recording"
      >
        <Video className="h-3 w-3" />
      </button>
      <button
        type="button"
        onClick={onStage}
        className="flex items-center gap-1.5 rounded-sm border border-[#2c3d38] bg-[#070d10]/85 px-2.5 py-2 font-mono text-[9px] uppercase tracking-[0.12em] text-[#8fa5a0] backdrop-blur hover:text-[#a7f08a]"
      >
        <ChevronUp className="h-3 w-3" /> Stage
      </button>
      <button
        type="button"
        onClick={onIgnite}
        className="flex items-center gap-1.5 rounded-sm border border-[#8fe36b]/60 bg-[#8fe36b]/15 px-3 py-2 font-heading text-[10px] font-semibold uppercase tracking-[0.16em] text-[#a7f08a] backdrop-blur hover:bg-[#8fe36b]/25"
      >
        {status === "flight" ? <Flame className="h-3.5 w-3.5" /> : <Rocket className="h-3.5 w-3.5" />}
        {status === "prelaunch" ? "Launch" : status === "ended" ? "Relaunch" : "Burning"}
      </button>
    </div>
  );
}
