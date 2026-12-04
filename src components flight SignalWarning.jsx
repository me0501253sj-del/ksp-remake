import { AlertTriangle, RadioTower } from "lucide-react";

export default function SignalWarning({ comms }) {
  if (!comms) return null;
  const blackout = comms.blackout;
  const lost = comms.control === "lost";
  if (!blackout && !lost) return null;

  const color = blackout ? "#fc8181" : "#f6ad55";
  return (
    <div className="pointer-events-none absolute inset-x-0 top-24 z-30 flex justify-center px-4">
      <div
        className="animate-pulse rounded-sm border px-4 py-2 text-center backdrop-blur"
        style={{ borderColor: `${color}88`, background: `${color}18` }}
      >
        <p className="flex items-center justify-center gap-2 font-heading text-[12px] font-semibold uppercase tracking-[0.24em]" style={{ color }}>
          {blackout ? <AlertTriangle className="h-4 w-4" /> : <RadioTower className="h-4 w-4" />}
          {blackout ? "Plasma Blackout" : "Signal Lost"}
        </p>
        <p className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.14em] text-[#b9cbc4]">
          {blackout
            ? comms.crewed
              ? "Telemetry cut — crew retains local control until below 1,800 m/s"
              : "Telemetry cut — probe control unavailable until below 1,800 m/s"
            : "Probe control disabled — deploy a relay satellite to restore the link"}
        </p>
      </div>
    </div>
  );
}
