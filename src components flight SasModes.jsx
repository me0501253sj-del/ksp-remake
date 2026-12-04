// Clickable SAS autopilot mode column, shown next to the navball when SAS is
// enabled. Selecting a mode steers the rocket using reaction wheels + engine
// gimbal (wired in FlightSim's physics step).
const MODES = [
  { id: "stability", label: "Stability", short: "STBL" },
  { id: "prograde", label: "Prograde", short: "PRO" },
  { id: "retrograde", label: "Retrograde", short: "RET" },
  { id: "normal", label: "Normal", short: "NRM" },
  { id: "antinormal", label: "Anti-Norm", short: "ANTI" },
  { id: "radialIn", label: "Radial In", short: "RAD+" },
  { id: "radialOut", label: "Radial Out", short: "RAD-" },
];

export default function SasModes({ apMode, setApMode, locked }) {
  if (apMode === "off" || locked) return null;
  return (
    <div className="flex flex-col gap-1 rounded-sm border border-[#2c3d38] bg-[#070d10]/85 p-1.5 backdrop-blur">
      {MODES.map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => setApMode(m.id)}
          title={`${m.label} hold`}
          className={`flex w-[58px] items-center justify-center rounded-sm border px-1 py-1 font-mono text-[8px] uppercase tracking-[0.08em] transition-colors ${
            apMode === m.id
              ? "border-[#63b3ed]/70 bg-[#63b3ed]/20 text-[#bfe3f6]"
              : "border-[#24322f] text-[#8fa5a0] hover:text-[#a7f08a]"
          }`}
        >
          {m.short}
        </button>
      ))}
    </div>
  );
}
