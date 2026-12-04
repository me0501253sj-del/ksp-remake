import { Compass, Gauge, Rocket } from "lucide-react";
import { TARGETS, launchAzimuth } from "@/lib/planner";

function Slider({ label, value, min, max, step = 1, unit, onChange }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <p className="font-mono text-[8px] uppercase tracking-[0.18em] text-[#5f7a76]">{label}</p>
        <p className="font-heading text-[11px] tabular-nums text-[#cfe0da]">
          {value}
          <span className="ml-0.5 text-[8px] text-[#6b8280]">{unit}</span>
        </p>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 h-1 w-full cursor-pointer accent-[#8fe36b]"
      />
    </div>
  );
}

export default function LaunchParameters({ settings, onChange }) {
  const set = (patch) => onChange({ ...settings, ...patch });
  const azimuth = launchAzimuth(settings.inclination);

  return (
    <div className="space-y-4">
      <div>
        <p className="font-mono text-[8px] uppercase tracking-[0.18em] text-[#5f7a76]">Target</p>
        <div className="mt-1.5 grid grid-cols-3 gap-1.5">
          {TARGETS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => set({ target: t.id })}
              className={`rounded-sm border px-1.5 py-1.5 text-left transition-colors ${
                settings.target === t.id
                  ? "border-[#8fe36b]/70 bg-[#8fe36b]/12"
                  : "border-[#2c3d38] bg-[#0a1417] hover:border-[#3a4f49]"
              }`}
            >
              <span
                className={`block font-heading text-[10px] uppercase tracking-[0.1em] ${
                  settings.target === t.id ? "text-[#a7f08a]" : "text-[#cfe0da]"
                }`}
              >
                {t.name}
              </span>
              <span className="mt-0.5 block font-mono text-[7px] uppercase leading-tight tracking-[0.06em] text-[#5f7a76]">{t.sub}</span>
            </button>
          ))}
        </div>
      </div>

      <Slider label="Parking orbit" value={settings.parkingAlt} min={70} max={500} step={5} unit="km" onChange={(parkingAlt) => set({ parkingAlt })} />
      <Slider label="Launch inclination" value={settings.inclination} min={0} max={90} step={1} unit="°" onChange={(inclination) => set({ inclination })} />
      <Slider label="Target TWR" value={settings.twrTarget} min={1.1} max={3} step={0.1} unit="×" onChange={(twrTarget) => set({ twrTarget })} />
      <Slider label="Pitch-over altitude" value={settings.pitchOverAlt} min={200} max={5000} step={100} unit="m" onChange={(pitchOverAlt) => set({ pitchOverAlt })} />
      <Slider label="Gravity turn" value={settings.gravityTurnDeg} min={20} max={80} step={1} unit="°" onChange={(gravityTurnDeg) => set({ gravityTurnDeg })} />
      <Slider label="Target apoapsis" value={settings.apoapsis} min={70} max={200} step={5} unit="km" onChange={(apoapsis) => set({ apoapsis })} />

      <div className="grid grid-cols-2 gap-1.5">
        <div className="rounded-sm border border-[#24322f] bg-[#0a1417] px-2 py-1.5">
          <p className="flex items-center gap-1 font-mono text-[7px] uppercase tracking-[0.14em] text-[#5f7a76]">
            <Compass className="h-2.5 w-2.5" /> Launch azimuth
          </p>
          <p className="font-heading text-[13px] tabular-nums text-[#f6e05e]">{azimuth.toFixed(0)}°</p>
        </div>
        <div className="rounded-sm border border-[#24322f] bg-[#0a1417] px-2 py-1.5">
          <p className="flex items-center gap-1 font-mono text-[7px] uppercase tracking-[0.14em] text-[#5f7a76]">
            <Gauge className="h-2.5 w-2.5" /> Ascent profile
          </p>
          <p className="font-heading text-[13px] tabular-nums text-[#cfe0da]">{settings.pitchOverAlt} m</p>
        </div>
      </div>

      <p className="flex items-start gap-1.5 rounded-sm border border-[#24322f] bg-[#0a1417] px-2 py-1.5 font-mono text-[8px] leading-relaxed text-[#5f7a76]">
        <Rocket className="mt-0.5 h-3 w-3 shrink-0 text-[#8fe36b]" />
        Launch heading is derived from the inclination you need to reach the target&apos;s orbital plane.
      </p>
    </div>
  );
}
