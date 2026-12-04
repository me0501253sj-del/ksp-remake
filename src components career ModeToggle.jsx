import { useEffect, useState } from "react";

import { loadCareer, setMode } from "@/lib/career";

export default function ModeToggle({ onChange }) {
  const [mode, setModeState] = useState("sandbox");
  useEffect(() => {
    setModeState(loadCareer().mode);
  }, []);

  const choose = (m) => {
    setModeState(setMode(m).mode);
    onChange?.();
  };

  return (
    <div className="flex overflow-hidden rounded-sm border border-[#2c3d38]" title="Switch game mode">
      <button
        type="button"
        onClick={() => choose("sandbox")}
        className={`px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] transition-colors ${
          mode !== "career" ? "bg-[#8fe36b]/15 text-[#a7f08a]" : "text-[#5f7a76] hover:text-[#8fa5a0]"
        }`}
      >
        Sandbox
      </button>
      <button
        type="button"
        onClick={() => choose("career")}
        className={`px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] transition-colors ${
          mode === "career" ? "bg-[#8fe36b]/15 text-[#a7f08a]" : "text-[#5f7a76] hover:text-[#8fa5a0]"
        }`}
      >
        Career
      </button>
    </div>
  );
}
