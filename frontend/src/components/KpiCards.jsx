import { Leaf, Thermometer, Zap, ShieldAlert, ArrowUpRight, ArrowDownRight } from 'lucide-react'

function KpiCard({ icon: Icon, label, value, unit, subtext, color, iconBg, badgeText, badgeColor }) {
  return (
    <div className="glass-card p-6 flex flex-col justify-between">
      <div className="flex items-center justify-between mb-4">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {label}
        </span>
        <div className={`p-2 rounded-xl ${iconBg}`}>
          <Icon className={`w-4 h-4 ${color}`} />
        </div>
      </div>

      <div>
        <div className="flex items-baseline gap-1.5 mb-1">
          <span className={`font-mono text-3xl font-extrabold tracking-tight ${color}`}>
            {value}
          </span>
          {unit && <span className="text-xs font-semibold text-slate-400">{unit}</span>}
        </div>

        <div className="flex items-center justify-between mt-2 pt-3 border-t border-white/[0.05]">
          <p className="text-xs text-slate-400 font-medium">
            {subtext}
          </p>
          {badgeText && (
            <span className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded-md ${badgeColor}`}>
              {badgeText}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

export default function KpiCards({ kpi, latest }) {
  const energySaved = kpi?.energy_saved_pct?.toFixed(1) || '0.0'
  const energyKwh = kpi?.energy_saved_kwh?.toFixed(2) || '0.00'
  const pmv = kpi?.current_pmv || 0
  const pmvFormatted = (pmv >= 0 ? '+' : '') + pmv.toFixed(2)
  const pmvInRange = Math.abs(pmv) <= 0.5
  const carbon = latest?.grid_carbon_intensity || kpi?.carbon_intensity || 0
  const carbonHigh = carbon > 350
  const intercepts = kpi?.guardrail_intercepts || 0
  const compliance = kpi?.comfort_compliance_pct?.toFixed(1) || '100.0'

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6 mb-6">
      <KpiCard
        icon={Leaf}
        label="Energy Savings"
        value={`+${energySaved}%`}
        subtext={`${energyKwh} kWh saved vs baseline`}
        color="text-emerald-400"
        iconBg="bg-emerald-500/10 text-emerald-400"
        badgeText="OPTIMIZED"
        badgeColor="bg-emerald-500/15 text-emerald-400 border border-emerald-500/20"
      />

      <KpiCard
        icon={Thermometer}
        label="Thermal Comfort"
        value={pmvFormatted}
        unit="PMV"
        subtext={`Corridor ±0.5 · ${compliance}% compliant`}
        color={pmvInRange ? 'text-emerald-400' : 'text-amber-400'}
        iconBg={pmvInRange ? 'bg-emerald-500/10' : 'bg-amber-500/10'}
        badgeText={pmvInRange ? 'PASSED' : 'OUT-OF-BOUNDS'}
        badgeColor={
          pmvInRange
            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
            : 'bg-amber-500/15 text-amber-400 border border-amber-500/20'
        }
      />

      <KpiCard
        icon={Zap}
        label="Grid Carbon Factor"
        value={`${carbon.toFixed(0)}`}
        unit="gCO₂/kWh"
        subtext={carbonHigh ? 'High carbon demand peak' : 'Clean grid renewable mix'}
        color={carbonHigh ? 'text-amber-400' : 'text-cyan-400'}
        iconBg={carbonHigh ? 'bg-amber-500/10' : 'bg-cyan-500/10'}
        badgeText={carbonHigh ? 'GRID HIGH' : 'GRID CLEAN'}
        badgeColor={
          carbonHigh
            ? 'bg-amber-500/15 text-amber-400 border border-amber-500/20'
            : 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/20'
        }
      />

      <KpiCard
        icon={ShieldAlert}
        label="Safety Intercepts"
        value={`${intercepts}`}
        subtext="ASHRAE-55 Guardrail overrides"
        color="text-rose-400"
        iconBg="bg-rose-500/10"
        badgeText={intercepts > 0 ? 'ACTIVE SHIM' : 'PASS'}
        badgeColor="bg-rose-500/15 text-rose-400 border border-rose-500/20"
      />
    </div>
  )
}
