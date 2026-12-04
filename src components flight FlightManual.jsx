import { X } from "lucide-react";

const SECTIONS = [
  { title: "Flight Control", rows: [
    ["W / S", "Pitch nose down / up (gravity turn)"],
    ["A / D", "Yaw nose left / right"],
    ["Q / E", "Roll left / right"],
    ["Space", "Fire next stage"],
    ["Shift / Ctrl", "Throttle up / down"],
    ["Z / X", "Full / cut throttle"],
  ] },
  { title: "Camera & Time", rows: [
    ["V", "Cycle camera (Chase · Free · Locked · IVA)"],
    ["Right-drag", "Orbit view (Free Orbit mode)"],
    ["Scroll", "Zoom in / out"],
    ["B", "Toggle bullet-time slow-motion"],
    ["M", "Open / close this flight manual"],
  ] },
  { title: "RCS Translation", rows: [
    ["H / N", "Translate forward / backward"],
    ["I / K", "Translate up / down"],
    ["J / L", "Translate left / right"],
    ["RCS", "Burns monopropellant — dock with care"],
  ] },
  { title: "Docking Ops", rows: [
    ["Transfer", "Move fuel, oxidizer & electricity between docked ships"],
    ["CommNet", "Deploy a relay satellite to restore a blocked signal"],
  ] },
];

export default function FlightManual({ open, onClose }) {
  if (!open) return null;
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#050a0d]/70 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-[440px] max-w-[92vw] rounded-sm border border-[#2c3d38] bg-[#0a1215] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-[13px] font-semibold uppercase tracking-[0.22em] text-[#a7f08a]">Flight Manual</h2>
          <button type="button" onClick={onClose} className="text-[#5f7a76] hover:text-[#dbe6e2]">
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-[#5f7a76]">
          Beginner tip: throttle up, ignite, then gently hold <span className="text-[#a7f08a]">W</span> after ~1 km to pitch east and start your gravity turn.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-4">
          {SECTIONS.map((sec) => (
            <div key={sec.title}>
              <h3 className="mb-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-[#8fa5a0]">{sec.title}</h3>
              <div className="space-y-1">
                {sec.rows.map(([k, d]) => (
                  <div key={k} className="flex items-baseline gap-2">
                    <span className="w-20 shrink-0 rounded-sm border border-[#2c3d38] bg-[#101c1f] px-1.5 py-0.5 text-center font-mono text-[9px] tracking-wide text-[#a7f08a]">
                      {k}
                    </span>
                    <span className="font-mono text-[9px] leading-tight text-[#9db3ad]">{d}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-4 font-mono text-[8px] uppercase tracking-[0.12em] text-[#4d6360]">
          Click outside or press M to close.
        </p>
      </div>
    </div>
  );
}
