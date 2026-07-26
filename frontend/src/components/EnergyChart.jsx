import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer
} from 'recharts'

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-white/10 bg-[#0F172A]/95 px-4 py-3 shadow-2xl backdrop-blur-md font-mono text-xs">
      <p className="font-bold text-slate-300 mb-2 border-b border-white/10 pb-1">
        Time Step: {label}
      </p>
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4 py-0.5" style={{ color: entry.color }}>
          <span className="font-sans font-medium">{entry.name}:</span>
          <span className="font-bold">{entry.value?.toFixed(2)} kWh</span>
        </div>
      ))}
    </div>
  )
}

export default function EnergyChart({ history }) {
  const data = history.map(h => ({
    time: h.hour_formatted,
    baseline: h.baseline?.cum_kwh || 0,
    optimized: h.active?.cum_kwh || 0,
  }))

  return (
    <div className="glass-card p-6 flex flex-col justify-between">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">
            Cumulative HVAC Energy Consumption
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Static Baseline BMS vs Autonomous Eco-Loop Agent Track
          </p>
        </div>

        <div className="flex items-center gap-5 text-xs font-mono font-medium">
          <div className="flex items-center gap-2">
            <span className="w-3 h-0.5 bg-rose-500 rounded-full" />
            <span className="text-slate-400">Baseline BMS</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-0.5 bg-emerald-400 rounded-full" />
            <span className="text-slate-200">Eco-Loop Agent</span>
          </div>
        </div>
      </div>

      <div className="w-full h-[340px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
            <defs>
              <linearGradient id="gradBaseline" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#F43F5E" stopOpacity={0.12} />
                <stop offset="95%" stopColor="#F43F5E" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gradOptimized" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10B981" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="time" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip content={<CustomTooltip />} />

            <Area
              type="monotone"
              dataKey="baseline"
              name="Baseline BMS"
              stroke="#F43F5E"
              strokeWidth={2}
              strokeDasharray="6 3"
              fill="url(#gradBaseline)"
            />
            <Area
              type="monotone"
              dataKey="optimized"
              name="Eco-Loop Agent"
              stroke="#10B981"
              strokeWidth={2.5}
              fill="url(#gradOptimized)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
