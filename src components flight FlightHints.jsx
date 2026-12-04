import { useEffect, useRef, useState } from "react";
import { Lightbulb } from "lucide-react";

// Contextual pop-up hints that appear once during a flight based on the live
// telemetry — explains the controls at the moment they matter.
export default function FlightHints({ hud }) {
  const fired = useRef(new Set());
  const [hint, setHint] = useState(null);
  const timer = useRef(null);

  const show = (key, text) => {
    if (fired.current.has(key)) return;
    fired.current.add(key);
    setHint({ key, text });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setHint(null), 6500);
  };

  useEffect(() => {
    if (hud.status !== "flight") return;
    if (hud.h < 1200) show("liftoff", "Lift-off! Throttle is 100%. Hold W to pitch over as you climb.");
    if (hud.h > 10000) show("gravity", "10 km up — start your gravity turn. Hold S to pitch toward the horizon (east).");
    if (hud.fuelPct > 0 && hud.fuelPct < 0.2) show("lowfuel", "Stage tank almost empty — press Spacebar to stage and light the next engine.");
    if (hud.h > 70000) show("space", "Above the atmosphere — you're in space. Pitch horizontal to build orbital speed.");
    if (hud.vspeed < -25 && hud.h > 2000) show("descending", "Falling back — point retrograde, or deploy your parachute to land safely.");
    if (hud.thermal?.active) show("heat", "Re-entry heating! A heat shield sheds the heat — keep your lightest end forward.");
  }, [hud.status, hud.h, hud.fuelPct, hud.vspeed, hud.thermal]);

  useEffect(() => () => timer.current && clearTimeout(timer.current), []);

  if (!hint) return null;
  return (
    <div className="pointer-events-none absolute left-1/2 top-20 z-30 w-[440px] max-w-[90vw] -translate-x-1/2">
      <div className="flex items-start gap-2 rounded-sm border border-[#f6e05e]/40 bg-[#0a1215]/90 px-3 py-2 shadow-lg backdrop-blur">
        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#f6e05e]" />
        <p className="text-[12px] leading-snug text-[#e7f1ec]">{hint.text}</p>
      </div>
    </div>
  );
}
