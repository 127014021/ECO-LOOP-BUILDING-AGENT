import { Zap, Play, Square, SkipForward, RotateCcw, Activity, ShieldCheck, Terminal, Layers } from 'lucide-react'

export default function Header({
  activeTab,
  setActiveTab,
  connected,
  loopActive,
  onStart,
  onStop,
  onStep,
  onReset,
}) {
  const tabs = [
    { id: 'overview', label: 'Overview & Telemetry', icon: Layers },
    { id: 'thermal', label: 'Thermal & Comfort Analytics', icon: Activity },
    { id: 'audit', label: 'AI Agent Logs & Audit', icon: Terminal },
  ]

  return (
    <header className="sticky top-0 z-30 mb-6 bg-[#0B0F19]/80 backdrop-blur-xl border-b border-white/[0.08] px-6 py-3.5">
      <div className="max-w-[1600px] mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Left: Brand Identity */}
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
            <Zap className="w-4 h-4 fill-emerald-400/20" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-slate-100 tracking-tight">
                Eco-Loop Building Agents
              </h1>
              <span className="px-2 py-0.5 text-[10px] font-semibold font-mono rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                v1.0 MCP
              </span>
            </div>
            <p className="text-xs text-slate-400 font-medium">
              Autonomous Closed-Loop BMS Control Pipeline
            </p>
          </div>
        </div>

        {/* Center: Navigation Tabs */}
        <nav className="flex items-center gap-1 bg-slate-900/90 p-1 rounded-xl border border-white/[0.06]">
          {tabs.map((tab) => {
            const Icon = tab.icon
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'bg-slate-800 text-slate-100 shadow-sm border border-white/[0.08]'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-cyan-400' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
              </button>
            )
          })}
        </nav>

        {/* Right: Quick Action Controls & Status */}
        <div className="flex items-center gap-3">
          {/* Quick Loop Toggle Controls */}
          <div className="flex items-center gap-1.5 bg-slate-900/80 p-1 rounded-xl border border-white/[0.06]">
            {loopActive ? (
              <button
                onClick={onStop}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-semibold transition-all cursor-pointer"
                title="Stop Continuous Simulation Loop"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                onClick={onStart}
                disabled={!connected}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 border border-emerald-500/30 text-xs font-semibold transition-all cursor-pointer disabled:opacity-40"
                title="Start Continuous Simulation Loop"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Run Loop</span>
              </button>
            )}

            <button
              onClick={onStep}
              disabled={!connected || loopActive}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800/60 text-slate-300 hover:bg-slate-700/60 text-xs font-medium border border-white/[0.04] transition-all cursor-pointer disabled:opacity-40"
              title="Execute Single Simulation Step (15 Min)"
            >
              <SkipForward className="w-3 h-3 text-cyan-400" />
              <span>Step</span>
            </button>

            <button
              onClick={onReset}
              disabled={!connected}
              className="p-1 rounded-lg bg-slate-800/60 text-slate-400 hover:text-slate-200 hover:bg-slate-700/60 text-xs border border-white/[0.04] transition-all cursor-pointer disabled:opacity-40"
              title="Reset Simulation State"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Connection Status Badge */}
          <div
            className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-mono font-medium border ${
              connected
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                connected ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
              }`}
            />
            <span>{connected ? 'LIVE WS' : 'DISCONNECTED'}</span>
          </div>
        </div>
      </div>
    </header>
  )
}
