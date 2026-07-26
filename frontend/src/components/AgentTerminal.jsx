import { useState, useRef, useEffect } from 'react'
import { Terminal, ShieldAlert, Code2, Search, Trash2, Filter } from 'lucide-react'

export default function AgentTerminal({ logs, latency, isFullPage = false }) {
  const [filter, setFilter] = useState('all') // 'all' | 'mcp' | 'guardrail'
  const [search, setSearch] = useState('')
  const scrollRef = useRef(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0
    }
  }, [logs])

  const filteredLogs = logs.filter((entry) => {
    if (filter === 'mcp' && entry.guardrail_triggered) return false
    if (filter === 'guardrail' && !entry.guardrail_triggered) return false
    if (search.trim()) {
      const q = search.toLowerCase()
      const matchReasoning = entry.reasoning?.toLowerCase().includes(q)
      const matchEngine = entry.engine?.toLowerCase().includes(q)
      const matchStep = String(entry.step).includes(q)
      return matchReasoning || matchEngine || matchStep
    }
    return true
  })

  return (
    <div
      className={`glass-card flex flex-col overflow-hidden ${
        isFullPage ? 'h-[780px]' : 'h-[460px]'
      }`}
    >
      {/* Top Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-white/[0.06] bg-slate-900/40">
        <div className="flex items-center gap-3">
          <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400">
            <Terminal className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-200">
              FastMCP XAI Audit Terminal
            </h3>
            <p className="text-xs text-slate-400">
              Real-time tool invocations, reasoning traces &amp; safety shims
            </p>
          </div>
        </div>

        {/* Filter Controls & Search */}
        <div className="flex items-center gap-3">
          {/* Search Box */}
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3" />
            <input
              type="text"
              placeholder="Search logs..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-slate-900/90 text-xs font-mono text-slate-200 pl-8 pr-3 py-1.5 rounded-lg border border-white/[0.08] focus:border-cyan-500/50 outline-none w-36 sm:w-48 transition-all"
            />
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1 bg-slate-900/90 p-1 rounded-lg border border-white/[0.06]">
            <button
              onClick={() => setFilter('all')}
              className={`px-2.5 py-1 rounded text-xs font-semibold transition-all cursor-pointer ${
                filter === 'all'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              All ({logs.length})
            </button>

            <button
              onClick={() => setFilter('mcp')}
              className={`px-2.5 py-1 rounded text-xs font-semibold transition-all cursor-pointer ${
                filter === 'mcp'
                  ? 'bg-cyan-500/20 text-cyan-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              MCP Tools
            </button>

            <button
              onClick={() => setFilter('guardrail')}
              className={`px-2.5 py-1 rounded text-xs font-semibold transition-all cursor-pointer ${
                filter === 'guardrail'
                  ? 'bg-rose-500/20 text-rose-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Guardrails
            </button>
          </div>
        </div>
      </div>

      {/* Log Feed Scroll Container */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-6 py-4 font-mono text-xs space-y-3 bg-[#080C14]"
      >
        {filteredLogs.length === 0 ? (
          <div className="flex items-center justify-center h-full text-slate-500 text-xs">
            {search ? 'No matching logs found.' : 'Waiting for telemetry stream...'}
          </div>
        ) : (
          filteredLogs.map((entry, idx) => {
            const isIntercepted = entry.guardrail_triggered
            return (
              <div
                key={`${entry.step}-${idx}`}
                className={`p-4 rounded-xl border transition-all ${
                  isIntercepted
                    ? 'border-rose-500/30 bg-rose-500/[0.06]'
                    : 'border-white/[0.06] bg-slate-900/40 hover:bg-slate-900/70'
                }`}
              >
                {/* Line 1: Header metadata */}
                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-2 border-b border-white/[0.04] pb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-200">
                      STEP #{String(entry.step).padStart(2, '0')}
                    </span>
                    <span>•</span>
                    <span>{entry.time}</span>
                    <span>•</span>
                    <span>GRID: {entry.carbon?.toFixed(0)} gCO₂/kWh</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">
                      {entry.engine}
                    </span>
                    {entry.latency_ms > 0 && (
                      <span className="text-cyan-400 text-[10px]">
                        {entry.latency_ms.toFixed(1)}ms
                      </span>
                    )}
                  </div>
                </div>

                {/* Line 2: Intercept status */}
                {isIntercepted && (
                  <div className="flex items-center gap-1.5 text-rose-400 font-bold mb-2">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>[GUARDRAIL INTERCEPTED]</span>
                    <span className="text-slate-300 font-normal">
                      {entry.guardrail_rationale}
                    </span>
                  </div>
                )}

                {/* Line 3: MCP Tool Action */}
                <div className="flex items-center gap-2 mb-1.5">
                  <Code2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400 font-bold">
                    update_zone_setpoints
                  </span>
                  <span className="text-slate-400 text-[11px]">
                    (cooling_sp={entry.cooling_sp}°C, heating_sp={entry.heating_sp}°C)
                  </span>
                </div>

                {/* Line 4: Reasoning trace */}
                <div className="text-slate-300 bg-slate-950/60 p-2.5 rounded-lg border border-white/[0.04] text-[11px] leading-relaxed break-words">
                  "{entry.reasoning}"
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
