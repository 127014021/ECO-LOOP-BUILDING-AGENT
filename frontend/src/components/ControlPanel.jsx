import { Play, Square, SkipForward, RotateCcw, Activity, Cpu, Shield, Gauge } from 'lucide-react'

export default function ControlPanel({
  loopActive,
  connected,
  speed,
  totalSteps,
  onStart,
  onStop,
  onStep,
  onReset,
  onSpeedChange,
}) {
  return (
    <div className="bento-card rounded-2xl border border-slate-600/20 bg-slate-900/60 p-5 backdrop-blur-sm">
      {/* Section Header */}
      <div className="flex items-center gap-2 mb-4">
        <Gauge className="w-4 h-4 text-cyber" />
        <h3 className="text-[11px] font-bold uppercase tracking-[1px] text-slate-400">
          Operations Console
        </h3>
      </div>

      {/* System Status Indicators */}
      <div className="space-y-2 mb-5">
        <StatusRow icon={Activity} label="Simulation Engine" value="2-Node RC Physics" active />
        <StatusRow icon={Cpu} label="Cognitive AI" value="Heuristic ECM" active />
        <StatusRow icon={Shield} label="Safety Shim" value="ASHRAE-55 (±0.5)" active />
        <StatusRow
          icon={Activity}
          label="WebSocket"
          value={connected ? 'CONNECTED' : 'OFFLINE'}
          active={connected}
        />
      </div>

      {/* Speed Control */}
      <div className="mb-5">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-bold uppercase tracking-[1px] text-slate-500">
            Simulation Speed
          </span>
          <span className="text-xs font-mono font-bold text-cyber">
            {speed.toFixed(1)}s/step
          </span>
        </div>
        <input
          type="range"
          min="0.1"
          max="3.0"
          step="0.1"
          value={speed}
          onChange={(e) => onSpeedChange(parseFloat(e.target.value))}
          className="w-full h-1.5 rounded-full appearance-none bg-slate-700 cursor-pointer
            [&::-webkit-slider-thumb]:appearance-none
            [&::-webkit-slider-thumb]:w-4
            [&::-webkit-slider-thumb]:h-4
            [&::-webkit-slider-thumb]:rounded-full
            [&::-webkit-slider-thumb]:bg-cyber
            [&::-webkit-slider-thumb]:shadow-[0_0_8px_rgba(56,189,248,0.4)]
            [&::-webkit-slider-thumb]:cursor-pointer"
        />
      </div>

      {/* Step Counter */}
      <div className="flex items-center justify-between mb-4 px-3 py-2 rounded-lg bg-slate-800/50 border border-slate-600/10">
        <span className="text-[10px] font-bold uppercase tracking-[1px] text-slate-500">
          Total Steps
        </span>
        <span className="text-sm font-mono font-bold text-slate-200">
          {totalSteps}
        </span>
      </div>

      {/* Control Buttons */}
      <div className="grid grid-cols-2 gap-2">
        {loopActive ? (
          <button
            onClick={onStop}
            className="col-span-2 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl
              bg-crimson/15 border border-crimson/30 text-crimson text-xs font-bold
              hover:bg-crimson/25 transition-all duration-200 cursor-pointer"
          >
            <Square className="w-3.5 h-3.5" />
            Stop Loop
          </button>
        ) : (
          <button
            onClick={onStart}
            disabled={!connected}
            className="col-span-2 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl
              bg-emerald/15 border border-emerald/30 text-emerald text-xs font-bold
              hover:bg-emerald/25 transition-all duration-200 cursor-pointer
              disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Play className="w-3.5 h-3.5" />
            Start Continuous Loop
          </button>
        )}

        <button
          onClick={onStep}
          disabled={!connected || loopActive}
          className="flex items-center justify-center gap-2 px-3 py-2 rounded-xl
            bg-cyber/10 border border-cyber/20 text-cyber text-xs font-bold
            hover:bg-cyber/20 transition-all duration-200 cursor-pointer
            disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <SkipForward className="w-3.5 h-3.5" />
          Single Step
        </button>

        <button
          onClick={onReset}
          disabled={!connected}
          className="flex items-center justify-center gap-2 px-3 py-2 rounded-xl
            bg-slate-700/30 border border-slate-600/20 text-slate-400 text-xs font-bold
            hover:bg-slate-700/50 hover:text-slate-300 transition-all duration-200 cursor-pointer
            disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>
    </div>
  )
}

function StatusRow({ icon: Icon, label, value, active }) {
  return (
    <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-slate-800/30">
      <span className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-emerald' : 'bg-crimson'}`} />
      <Icon className="w-3 h-3 text-slate-500" />
      <span className="text-[10px] font-mono text-slate-400 flex-1">{label}</span>
      <span className={`text-[10px] font-mono font-bold ${active ? 'text-emerald' : 'text-crimson'}`}>
        {value}
      </span>
    </div>
  )
}
