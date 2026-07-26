import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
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
          <span className="font-bold">{entry.value?.toFixed(1)}°C</span>
        </div>
      ))}
    </div>
  )
}

export default function SetpointChart({ history }) {
  const data = history.map(h => ({
    time: h.hour_formatted,
    outdoor: h.outdoor_temp_c,
    cooling: h.active?.cooling_sp,
    heating: h.active?.heating_sp,
    zone: h.active?.zone_temp_c,
  }))

  return (
    <div className="glass-card p-6 flex flex-col justify-between">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">
            Dynamic Setpoint Trajectory
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Zone Air Thermal Response vs HVAC Active Setpoints
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-mono font-medium">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-slate-500 rounded-full" />
            <span className="text-slate-400">Outdoor</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-cyan-400 rounded-full" />
            <span className="text-slate-200">Cooling SP</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-rose-400 rounded-full" />
            <span className="text-slate-200">Heating SP</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-emerald-400 rounded-full" />
            <span className="text-slate-200">Zone Temp</span>
          </div>
        </div>
      </div>

      <div className="w-full h-[320px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="time" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip content={<CustomTooltip />} />

            <Line
              type="monotone"
              dataKey="outdoor"
              name="Outdoor Temp"
              stroke="#6B7280"
              strokeWidth={1.5}
              strokeDasharray="4 2"
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="cooling"
              name="Cooling SP"
              stroke="#06B6D4"
              strokeWidth={2}
              dot={{ r: 2, fill: '#06B6D4' }}
            />
            <Line
              type="monotone"
              dataKey="heating"
              name="Heating SP"
              stroke="#F43F5E"
              strokeWidth={1.5}
              dot={{ r: 2, fill: '#F43F5E' }}
            />
            <Line
              type="monotone"
              dataKey="zone"
              name="Zone Temp"
              stroke="#10B981"
              strokeWidth={2.5}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
