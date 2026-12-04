import { useEffect, useState } from "react";
import { ArrowLeftRight, Droplet, Fuel, Link2, Unlink, X, Zap } from "lucide-react";
import { PARTS_BY_ID } from "@/lib/parts";

const RES = {
  LiquidFuel: { label: "Liquid Fuel", short: "LF", color: "#8fe36b", Icon: Fuel },
  Oxidizer: { label: "Oxidizer", short: "OX", color: "#63b3ed", Icon: Droplet },
  ElectricCharge: { label: "Electricity", short: "EC", color: "#f6e05e", Icon: Zap },
};

const STATION_TANKS = [
  { uid: "st-lf", label: "Station LF Tank", res: "LiquidFuel", amount: 900, capacity: 1440 },
  { uid: "st-ox", label: "Station OX Tank", res: "Oxidizer", amount: 1100, capacity: 1760 },
  { uid: "st-ec", label: "Station Battery", res: "ElectricCharge", amount: 640, capacity: 1200 },
];

function shipTanks(craft) {
  const sym = Math.max(1, craft?.symmetry || 1);
  const list = [];
  const add = (item, scale) => {
    const part = PARTS_BY_ID[item.partId];
    if (!part?.resources) return;
    Object.keys(RES).forEach((res) => {
      const cap = (part.resources[res] || 0) * scale;
      if (cap > 0) list.push({ uid: `${item.uid}-${res}`, label: part.short || part.name, res, amount: cap, capacity: cap });
    });
  };
  (craft?.stack || []).forEach((item) => add(item, 1));
  (craft?.radial || []).forEach((item) => add(item, sym));
  return list;
}

function TankCard({ tank, selected, disabled, onClick }) {
  const meta = RES[tank.res];
  const pct = tank.capacity > 0 ? Math.min(1, tank.amount / tank.capacity) : 0;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`w-full rounded-sm border px-2 py-1.5 text-left transition-colors disabled:opacity-40 ${
        selected ? "border-[#8fe36b]/70 bg-[#8fe36b]/10" : "border-[#24322f] bg-[#0a1417] hover:border-[#3a4f49]"
      }`}
    >
      <div className="flex items-center gap-1.5">
        <meta.Icon className="h-3 w-3" style={{ color: meta.color }} />
        <span className="truncate font-mono text-[8px] uppercase tracking-[0.08em] text-[#b9cbc4]">{tank.label}</span>
        <span className="ml-auto font-mono text-[8px] tabular-nums" style={{ color: meta.color }}>
          {Math.round(tank.amount)}/{Math.round(tank.capacity)}
        </span>
      </div>
      <div className="mt-1 h-1 overflow-hidden rounded-full bg-[#1a2725]">
        <div className="h-full transition-all duration-200" style={{ width: `${pct * 100}%`, background: meta.color }} />
      </div>
      <p className="mt-0.5 font-mono text-[7px] uppercase tracking-[0.1em] text-[#4d6360]">{meta.label}</p>
    </button>
  );
}

export default function ResourceTransferPanel({ open, onClose, craft }) {
  const [tanksA, setTanksA] = useState([]);
  const [tanksB, setTanksB] = useState(STATION_TANKS);
  const [selected, setSelected] = useState(null);
  const [log, setLog] = useState([]);
  const [docked, setDocked] = useState(true);

  useEffect(() => {
    if (!open) return;
    setTanksA(shipTanks(craft));
    setTanksB(STATION_TANKS.map((t) => ({ ...t })));
    setSelected(null);
    setLog([]);
    setDocked(true);
  }, [open, craft]);

  if (!open) return null;

  const totalOf = (tanks, res) => tanks.filter((t) => t.res === res).reduce((s, t) => s + t.amount, 0);

  const click = (side, tank) => {
    if (!docked) return;
    if (!selected || selected.side === side) {
      setSelected({ side, uid: tank.uid });
      return;
    }
    const srcList = selected.side === "a" ? tanksA : tanksB;
    const dstList = side === "a" ? tanksA : tanksB;
    const src = srcList.find((t) => t.uid === selected.uid);
    const dst = dstList.find((t) => t.uid === tank.uid);
    if (!src || !dst) {
      setSelected({ side, uid: tank.uid });
      return;
    }
    if (src.res !== dst.res) {
      setSelected({ side, uid: tank.uid });
      return;
    }
    const room = dst.capacity - dst.amount;
    const move = Math.min(src.amount, room, Math.max(1, Math.round(src.amount * 0.25)));
    if (move <= 0) {
      setSelected(null);
      return;
    }
    const nextSrc = srcList.map((t) => (t.uid === src.uid ? { ...t, amount: t.amount - move } : t));
    const nextDst = dstList.map((t) => (t.uid === dst.uid ? { ...t, amount: t.amount + move } : t));
    if (selected.side === "a") {
      setTanksA(nextSrc);
      setTanksB(nextDst);
    } else {
      setTanksB(nextSrc);
      setTanksA(nextDst);
    }
    const dir = selected.side === "a" ? "Vessel → Station" : "Station → Vessel";
    setLog((l) => [`${Math.round(move)} ${RES[src.res].short} · ${dir}`, ...l].slice(0, 4));
    setSelected(null);
  };

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#050a0d]/75 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-[620px] max-w-full rounded-sm border border-[#2c3d38] bg-[#0a1215] p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-heading text-[13px] font-semibold uppercase tracking-[0.2em] text-[#e7f1ec]">
              <ArrowLeftRight className="h-4 w-4 text-[#8fe36b]" /> Resource Transfer
            </h2>
            <p className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.14em] text-[#5f7a76]">
              Select a tank on one ship, then a matching tank on the other
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-[#5f7a76] transition-colors hover:text-[#dbe6e2]" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDocked((d) => !d)}
            className={`flex items-center gap-1.5 rounded-sm border px-2 py-1 font-mono text-[8px] uppercase tracking-[0.12em] transition-colors ${
              docked
                ? "border-[#8fe36b]/60 bg-[#8fe36b]/12 text-[#a7f08a]"
                : "border-[#fc8181]/60 bg-[#fc8181]/10 text-[#fc8181]"
            }`}
          >
            {docked ? <Link2 className="h-3 w-3" /> : <Unlink className="h-3 w-3" />}
            {docked ? "Docked — hard link" : "Undocked — link broken"}
          </button>
          <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-[#4d6360]">
            {log[0] || "No transfer this session"}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <section>
            <header className="flex items-center justify-between border-b border-[#24322f] pb-1">
              <p className="font-heading text-[10px] uppercase tracking-[0.16em] text-[#cfe0da]">Active Vessel</p>
              <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-[#5f7a76]">{tanksA.length} tanks</span>
            </header>
            <div className="mt-1.5 space-y-1.5">
              {tanksA.length === 0 && (
                <p className="rounded-sm border border-dashed border-[#24322f] px-2 py-3 text-center font-mono text-[8px] uppercase tracking-[0.1em] text-[#4d6360]">
                  No transferable tanks on this vessel
                </p>
              )}
              {tanksA.map((t) => (
                <TankCard
                  key={t.uid}
                  tank={t}
                  disabled={!docked}
                  selected={selected?.side === "a" && selected.uid === t.uid}
                  onClick={() => click("a", t)}
                />
              ))}
            </div>
          </section>

          <section>
            <header className="flex items-center justify-between border-b border-[#24322f] pb-1">
              <p className="font-heading text-[10px] uppercase tracking-[0.16em] text-[#cfe0da]">Kerbin Station Alpha</p>
              <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-[#5f7a76]">Docked</span>
            </header>
            <div className="mt-1.5 space-y-1.5">
              {tanksB.map((t) => (
                <TankCard
                  key={t.uid}
                  tank={t}
                  disabled={!docked}
                  selected={selected?.side === "b" && selected.uid === t.uid}
                  onClick={() => click("b", t)}
                />
              ))}
            </div>
          </section>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#24322f] pt-2">
          {Object.entries(RES).map(([res, meta]) => (
            <div key={res} className="font-mono text-[8px] uppercase tracking-[0.08em]">
              <p style={{ color: meta.color }}>{meta.label}</p>
              <p className="text-[#8fa5a0]">
                {Math.round(totalOf(tanksA, res))} u · {Math.round(totalOf(tanksB, res))} u
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
