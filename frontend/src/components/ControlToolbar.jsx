import { Activity, Cpu, ShieldCheck, Gauge, Sliders } from 'lucide-react'

export default function ControlToolbar({
  speed,
  totalSteps,
  onSpeedChange,
  kpi,
  latest,
}) {
  return (
    <div className="glass-card mb-6 px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs font-medium">
      {/* Left: Engine & Shim Status Indicators */}
      <div className="flex flex-wrap items-center gap-6">
        <div className="flex items-center gap-2">
          <Activity className="w-3.5 h-3.5 text-cyan-400" />
          <span className="text-slate-400">Simulation:</span>
          <span className="font-semibold text-slate-200">2-Node RC Physics Model</span>
        </div>

        <div className="flex items-center gap-2">
          <Cpu className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-slate-400">Brain Engine:</span>
          <span className="font-semibold text-slate-200">Ollama LLM + Heuristic ECM</span>
        </div>

        <div className="flex items-center gap-2">
          <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
          <span className="text-slate-400">Guardrail:</span>
          <span className="font-semibold text-slate-200">ASHRAE-55 Corridor (±0.5 PMV)</span>
        </div>
      </div>

      {/* Right: Simulation Speed & Step Counter */}
      <div className="flex items-center gap-6">
        {/* Speed Slider */}
        <div className="flex items-center gap-3 bg-slate-900/60 px-3.5 py-1.5 rounded-lg border border-white/[0.05]">
          <Sliders className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-slate-400 text-xs">Speed:</span>
          <input
            type="range"
            min="0.1"
            max="3.0"
            step="0.1"
            value={speed}
            onChange={(e) => onSpeedChange(parseFloat(e.target.value))}
            className="w-24 h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-400"
          />
          <span className="font-mono text-cyan-400 font-bold w-12 text-right">
            {speed.toFixed(1)}s
          </span>
        </div>

        {/* Total Steps Badge */}
        <div className="flex items-center gap-2 bg-slate-900/60 px-3.5 py-1.5 rounded-lg border border-white/[0.05]">
          <Gauge className="w-3.5 h-3.5 text-amber-400" />
          <span className="text-slate-400">Total Steps:</span>
          <span className="font-mono text-slate-100 font-bold">
            {totalSteps}
          </span>
        </div>
      </div>
    </div>
  )
}
