import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ReferenceArea, ResponsiveContainer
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
          <span className="font-bold">{entry.value?.toFixed(3)} PMV</span>
        </div>
      ))}
    </div>
  )
}

export default function ComfortChart({ history }) {
  const data = history.map(h => ({
    time: h.hour_formatted,
    baseline: h.baseline?.pmv || 0,
    active: h.active?.pmv || 0,
  }))

  return (
    <div className="glass-card p-6 flex flex-col justify-between">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">
            ASHRAE-55 Thermal Comfort Corridor
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Predicted Mean Vote Compliance (−0.5 ≤ PMV ≤ +0.5)
          </p>
        </div>

        <div className="flex items-center gap-5 text-xs font-mono font-medium">
          <div className="flex items-center gap-2">
            <span className="w-3 h-0.5 bg-amber-400 rounded-full" />
            <span className="text-slate-400">Baseline PMV</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-0.5 bg-emerald-400 rounded-full" />
            <span className="text-slate-200">Eco-Loop PMV</span>
          </div>
        </div>
      </div>

      <div className="w-full h-[320px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="time" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
            <YAxis domain={[-1.2, 1.2]} tick={{ fontSize: 11 }} />
            <Tooltip content={<CustomTooltip />} />

            {/* ASHRAE-55 Comfort Band */}
            <ReferenceArea
              y1={-0.5}
              y2={0.5}
              fill="#10B981"
              fillOpacity={0.06}
              stroke="#10B981"
              strokeOpacity={0.2}
              strokeDasharray="4 2"
            />

            <Line
              type="monotone"
              dataKey="baseline"
              name="Baseline PMV"
              stroke="#F59E0B"
              strokeWidth={1.5}
              strokeDasharray="4 2"
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="active"
              name="Eco-Loop PMV"
              stroke="#10B981"
              strokeWidth={2.5}
              dot={{ r: 2, fill: '#10B981' }}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
