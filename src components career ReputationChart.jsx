import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Star } from "lucide-react";

export default function ReputationChart({ history, currentRep }) {
  const chrono = [...(history || [])].reverse();
  let rep = (currentRep || 0) - chrono.reduce((s, m) => s + (m.repDelta || 0), 0);
  const data = [{ i: 0, rep: Math.max(0, Math.min(100, rep)), label: "Start" }];
  chrono.forEach((m, idx) => {
    rep += m.repDelta || 0;
    data.push({ i: idx + 1, rep: Math.max(0, Math.min(100, rep)), label: m.vessel });
  });
  data.push({ i: data.length, rep: currentRep || 0, label: "Now" });

  return (
    <div className="rounded-sm border border-[#2c3d38] bg-[#0a1215] p-3">
      <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.18em] text-[#5f7a76]">
        <Star className="h-3.5 w-3.5 text-[#f6e05e]" /> Reputation Over Time
      </div>
      <div className="mt-2 h-[180px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
            <CartesianGrid stroke="#1a2725" vertical={false} />
            <XAxis dataKey="i" stroke="#4d6360" fontSize={9} tickLine={false} axisLine={{ stroke: "#24322f" }} />
            <YAxis domain={[0, 100]} stroke="#4d6360" fontSize={9} tickLine={false} axisLine={{ stroke: "#24322f" }} />
            <Tooltip
              contentStyle={{ background: "#0a1215", border: "1px solid #2c3d38", fontSize: 11, color: "#dbe6e2", borderRadius: 2 }}
              labelStyle={{ color: "#8fa5a0" }}
              formatter={(v) => [`${v}`, "Reputation"]}
            />
            <Line type="monotone" dataKey="rep" stroke="#f6e05e" strokeWidth={2} dot={{ r: 2, fill: "#f6e05e" }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.12em] text-[#4d6360]">Mission number → reputation (0–100)</p>
    </div>
  );
}
