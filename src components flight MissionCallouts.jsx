import { Radio } from "lucide-react";

// Mission Control radio ticker: a CAP COM toggle plus the latest spoken
// flight milestone shown as a subtitle line.
export default function MissionCallouts({ callout, radioOn, onToggle }) {
  return (
    <div className="absolute bottom-[195px] left-1/2 z-20 flex -translate-x-1/2 items-center gap-2">
      <button
        type="button"
        onClick={onToggle}
        className={`flex items-center gap-1.5 rounded-sm border px-2 py-1 font-mono text-[9px] uppercase tracking-[0.12em] backdrop-blur transition-colors ${
          radioOn ? "border-[#63b3ed]/60 bg-[#63b3ed]/15 text-[#63b3ed]" : "border-[#2c3d38] bg-[#070d10]/85 text-[#5f7a76]"
        }`}
        title="Toggle Mission Control radio callouts"
      >
        <Radio className="h-3.5 w-3.5" /> CAP COM
      </button>
      {callout && (
        <div
          key={callout.id}
          className="rounded-sm border border-[#2c3d38]/80 bg-[#070d10]/90 px-3 py-1.5 backdrop-blur"
          style={{ animation: "accordion-down 0.2s ease-out" }}
        >
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#a7f08a]">
            CAP COM: <span className="normal-case tracking-normal text-[#e7f1ec]">{callout.text}</span>
          </p>
        </div>
      )}
    </div>
  );
}
