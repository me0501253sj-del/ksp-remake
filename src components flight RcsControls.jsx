import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronsDown, ChevronsUp, Crosshair } from "lucide-react";

const PAD = [
  { dir: "up", key: "I", Icon: ArrowUp, label: "Translate up" },
  { dir: "left", key: "J", Icon: ArrowLeft, label: "Translate left" },
  { dir: "fwd", key: "H", Icon: ChevronsUp, label: "Translate forward" },
  { dir: "right", key: "L", Icon: ArrowRight, label: "Translate right" },
  { dir: "down", key: "K", Icon: ArrowDown, label: "Translate down" },
];

export default function RcsControls({ mono, monoMax, active, onHold, locked }) {
  const pct = monoMax > 0 ? Math.max(0, Math.min(1, mono / monoMax)) : 0;
  const empty = mono <= 0.001;

  const press = (dir) => (e) => {
    e.preventDefault();
    if (locked || empty) return;
    onHold(dir, true);
  };
  const release = (dir) => () => onHold(dir, false);

  const btn = (dir) => {
    const meta = PAD.find((p) => p.dir === dir) || { key: "N", Icon: ChevronsDown, label: "Translate aft" };
    return {
      dir,
      k: meta.key,
      Icon: meta.Icon,
      label: meta.label,
      active: !!active[dir],
      disabled: locked || empty,
      onDown: press(dir),
      onUp: release(dir),
    };
  };

  return (
    <div className="absolute bottom-[176px] left-1/2 w-[228px] -translate-x-1/2 rounded-sm border border-[#2c3d38]/80 bg-[#070d10]/88 p-2.5 backdrop-blur md:bottom-4">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.16em] text-[#8fa5a0]">
          <Crosshair className="h-3 w-3" /> RCS Translation
        </span>
        <span className={`font-mono text-[8px] uppercase tracking-[0.1em] ${empty ? "text-[#fc8181]" : "text-[#63b3ed]"}`}>
          {locked ? "NO CONTROL" : empty ? "NO MONO" : `${Math.round(mono)} u`}
        </span>
      </div>

      <div className="mt-1 h-1 overflow-hidden rounded-full bg-[#1a2725]">
        <div className="h-full bg-[#63b3ed] transition-all duration-150" style={{ width: `${pct * 100}%` }} />
      </div>

      <div className="mt-2 grid grid-cols-3 gap-1">
        <span />
        <KeyButton {...btn("up")} />
        <span />
        <KeyButton {...btn("left")} />
        <KeyButton {...btn("fwd")} />
        <KeyButton {...btn("right")} />
        <span />
        <KeyButton {...btn("down")} />
        <span />
        <KeyButton {...btn("back")} wide />
      </div>

      <p className="mt-1.5 text-center font-mono text-[7px] uppercase tracking-[0.12em] text-[#4d6360]">
        H / N fore-aft · I / K up-down · J / L lateral
      </p>
    </div>
  );
}

function KeyButton({ dir, k, Icon, label, active, disabled, onDown, onUp, wide }) {
  return (
    <button
      type="button"
      title={`${label} (${k})`}
      aria-label={label}
      disabled={disabled}
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerLeave={onUp}
      onPointerCancel={onUp}
      className={`flex flex-col items-center justify-center rounded-sm border py-1 transition-colors disabled:opacity-30 ${
        wide ? "col-span-3" : ""
      } ${active ? "border-[#63b3ed]/70 bg-[#63b3ed]/20 text-[#63b3ed]" : "border-[#2c3d38] text-[#8fa5a0] hover:border-[#63b3ed]/50 hover:text-[#bcd8f5]"}`}
    >
      <Icon className="h-3 w-3" />
      <span className="font-mono text-[7px] leading-tight">{k}</span>
    </button>
  );
}
