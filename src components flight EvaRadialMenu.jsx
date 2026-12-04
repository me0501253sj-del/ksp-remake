import { FlaskConical, Flag, Wrench, LogOut, Footprints, ClipboardList, Sun } from "lucide-react";

// Radial interaction menu shown while a Kerbal is on EVA. Actions sit on a ring
// around a central hub that reports the EVA mode, current body/biome, and
// jetpack fuel.
const ACTIONS = [
  { key: "sample", label: "Sample", icon: FlaskConical, angle: -90, color: "#8fe36b", surfaceOnly: true, title: "Collect a surface sample (science)" },
  { key: "report", label: "Report", icon: ClipboardList, angle: -30, color: "#63b3ed", surfaceOnly: false, title: "File a crew report (science)" },
  { key: "visor", label: "Visor", icon: Sun, angle: 30, color: "#f6e05e", surfaceOnly: false, title: "Toggle the gold reflective sun visor" },
  { key: "flag", label: "Flag", icon: Flag, angle: 90, color: "#8fe36b", surfaceOnly: true, title: "Plant a flag at the Kerbal's position" },
  { key: "repair", label: "Repair", icon: Wrench, angle: 150, color: "#8fa5a0", surfaceOnly: false, title: "Repair the vessel" },
  { key: "return", label: "Return", icon: LogOut, angle: 210, color: "#8fa5a0", surfaceOnly: false, title: "Return the Kerbal to the vessel" },
];

export default function EvaRadialMenu({ hud, onSample, onCrewReport, onFlag, onRepair, onReturn, onVisor }) {
  const handlers = { sample: onSample, report: onCrewReport, flag: onFlag, repair: onRepair, return: onReturn, visor: onVisor };
  return (
    <div className="pointer-events-none absolute bottom-28 left-1/2 -translate-x-1/2">
      <div className="relative h-48 w-48">
        {/* central hub */}
        <div className="absolute left-1/2 top-1/2 flex h-24 w-24 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border border-[#8fe36b]/50 bg-[#070d10]/90 text-center backdrop-blur">
          <Footprints className="h-4 w-4 text-[#a7f08a]" />
          <span className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.14em] text-[#a7f08a]">
            {hud.evaSurface ? "Surface" : "Spacewalk"}
          </span>
          <span className="mt-0.5 max-w-[88px] truncate font-mono text-[7px] uppercase tracking-[0.1em] text-[#5f7a76]" title={`${hud.body} · ${hud.biome}`}>
            {hud.body} · {hud.biome}
          </span>
          <div className="mt-1 w-14">
            <div className="flex items-center justify-between font-mono text-[7px] uppercase tracking-[0.12em] text-[#5f7a76]">
              <span>Jet</span>
              <span className="text-[#63b3ed]">{Math.round(hud.evaFuel || 0)}%</span>
            </div>
            <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-[#1a2725]">
              <div className="h-full bg-[#63b3ed] transition-all" style={{ width: `${hud.evaFuel || 0}%` }} />
            </div>
          </div>
        </div>

        {/* action ring */}
        {ACTIONS.map((a) => {
          const rad = (a.angle * Math.PI) / 180;
          const x = Math.cos(rad) * 84;
          const y = Math.sin(rad) * 84;
          const Icon = a.icon;
          const disabled = a.surfaceOnly && !hud.evaSurface;
          return (
            <button
              key={a.key}
              type="button"
              onClick={handlers[a.key]}
              disabled={disabled}
              title={disabled ? "Land on the surface first" : a.title}
              className="pointer-events-auto absolute flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-0.5 rounded-full border bg-[#0a1215]/90 font-mono text-[8px] uppercase tracking-[0.1em] backdrop-blur transition-all hover:scale-105 disabled:opacity-35 disabled:hover:scale-100"
              style={{
                left: `calc(50% + ${x}px)`,
                top: `calc(50% + ${y}px)`,
                borderColor: `${a.color}66`,
                color: a.color,
              }}
            >
              <Icon className="h-4 w-4" />
              {a.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
