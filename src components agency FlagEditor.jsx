import { FLAG_EMBLEMS, FLAG_PRESETS, FLAG_STYLES, normalizeFlag } from "@/lib/flag";
import { Palette } from "lucide-react";

const SWATCHES = ["#0d3b45", "#123a5c", "#2b2f33", "#0f3f37", "#4a1f1a", "#3b1f45"];
const ACCENTS = ["#8fe36b", "#63b3ed", "#f6ad55", "#f6e05e", "#7fe3c4", "#fc8181"];

function ColorRow({ label, value, options, onChange }) {
  return (
    <div>
      <p className="font-mono text-[8px] uppercase tracking-[0.18em] text-[#5f7a76]">{label}</p>
      <div className="mt-1 flex items-center gap-1.5">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-7 w-8 cursor-pointer rounded-sm border border-[#2c3d38] bg-transparent"
          aria-label={label}
        />
        {options.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c)}
            aria-label={`${label} ${c}`}
            className={`h-5 w-5 rounded-sm border transition-transform hover:scale-110 ${
              value.toLowerCase() === c.toLowerCase() ? "border-[#e7f1ec]" : "border-[#2c3d38]"
            }`}
            style={{ background: c }}
          />
        ))}
      </div>
    </div>
  );
}

export default function FlagEditor({ flag, onChange }) {
  const f = normalizeFlag(flag);
  const set = (patch) => onChange({ ...f, ...patch });

  return (
    <div className="space-y-4">
      <div>
        <p className="font-mono text-[8px] uppercase tracking-[0.18em] text-[#5f7a76]">Agency name</p>
        <input
          value={f.name}
          onChange={(e) => set({ name: e.target.value })}
          maxLength={40}
          className="mt-1 w-full rounded-sm border border-[#2c3d38] bg-[#0a1417] px-2 py-1.5 font-heading text-[12px] tracking-wide text-[#e7f1ec] outline-none focus:border-[#8fe36b]/60"
          placeholder="Kerbal Space Program"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="font-mono text-[8px] uppercase tracking-[0.18em] text-[#5f7a76]">Monogram</p>
          <input
            value={f.monogram}
            onChange={(e) => set({ monogram: e.target.value.toUpperCase().slice(0, 4) })}
            maxLength={4}
            className="mt-1 w-full rounded-sm border border-[#2c3d38] bg-[#0a1417] px-2 py-1.5 font-mono text-[12px] tracking-[0.18em] text-[#e7f1ec] outline-none focus:border-[#8fe36b]/60"
            placeholder="KSP"
          />
        </div>
        <div>
          <p className="font-mono text-[8px] uppercase tracking-[0.18em] text-[#5f7a76]">Emblem</p>
          <div className="mt-1 grid grid-cols-5 gap-1">
            {FLAG_EMBLEMS.map((e) => (
              <button
                key={e.id}
                type="button"
                title={e.label}
                onClick={() => set({ emblem: e.id })}
                className={`rounded-sm border py-1 font-mono text-[8px] uppercase tracking-[0.06em] transition-colors ${
                  f.emblem === e.id
                    ? "border-[#8fe36b]/70 bg-[#8fe36b]/15 text-[#a7f08a]"
                    : "border-[#2c3d38] text-[#6b8280] hover:text-[#dbe6e2]"
                }`}
              >
                {e.label.slice(0, 4)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <p className="font-mono text-[8px] uppercase tracking-[0.18em] text-[#5f7a76]">Pattern</p>
        <div className="mt-1 grid grid-cols-4 gap-1.5">
          {FLAG_STYLES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => set({ style: s.id })}
              className={`rounded-sm border py-1.5 font-heading text-[9px] uppercase tracking-[0.14em] transition-colors ${
                f.style === s.id
                  ? "border-[#8fe36b]/70 bg-[#8fe36b]/15 text-[#a7f08a]"
                  : "border-[#2c3d38] text-[#8fa5a0] hover:text-[#dbe6e2]"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <ColorRow label="Field" value={f.bg} options={SWATCHES} onChange={(bg) => set({ bg })} />
        <ColorRow label="Accent" value={f.accent} options={ACCENTS} onChange={(accent) => set({ accent })} />
        <ColorRow label="Ink" value={f.ink} options={["#eef5f1", "#ffffff", "#0a1114", "#dbe6e2"]} onChange={(ink) => set({ ink })} />
      </div>

      <div>
        <p className="flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.18em] text-[#5f7a76]">
          <Palette className="h-3 w-3" /> Presets
        </p>
        <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
          {FLAG_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onChange({ ...p.flag })}
              className="rounded-sm border border-[#2c3d38] px-2 py-1 font-mono text-[8px] uppercase tracking-[0.08em] text-[#8fa5a0] transition-colors hover:border-[#8fe36b]/50 hover:text-[#a7f08a]"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
