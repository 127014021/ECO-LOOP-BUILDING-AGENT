import { useState, useEffect, useRef, useCallback } from 'react'
import Header from './components/Header'
import ControlToolbar from './components/ControlToolbar'
import KpiCards from './components/KpiCards'
import EnergyChart from './components/EnergyChart'
import ComfortChart from './components/ComfortChart'
import SetpointChart from './components/SetpointChart'
import AgentTerminal from './components/AgentTerminal'

const WS_URL = `ws://${window.location.hostname}:8000/ws/telemetry`

export default function App() {
  const [activeTab, setActiveTab] = useState('overview') // 'overview' | 'thermal' | 'audit'
  const [history, setHistory] = useState([])
  const [logs, setLogs] = useState([])
  const [kpi, setKpi] = useState({
    energy_saved_pct: 0,
    energy_saved_kwh: 0,
    comfort_compliance_pct: 100,
    guardrail_intercepts: 0,
    carbon_intensity: 0,
    current_pmv: 0,
    total_steps: 0,
  })
  const [loopActive, setLoopActive] = useState(false)
  const [connected, setConnected] = useState(false)
  const [speed, setSpeed] = useState(0.5)

  const wsRef = useRef(null)
  const reconnectTimer = useRef(null)

  // ---- WebSocket Connection ----
  const connectWs = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    const ws = new WebSocket(WS_URL)
    wsRef.current = ws

    ws.onopen = () => {
      setConnected(true)
      console.log('[WS] Connected to telemetry stream')
    }

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data)

        if (msg.type === 'init') {
          setHistory(msg.history || [])
          setKpi(msg.kpi || kpi)
          setLoopActive(msg.loop_active || false)
          const initLogs = (msg.history || [])
            .slice(-30)
            .reverse()
            .map((h) => ({
              step: h.step,
              time: h.hour_formatted,
              reasoning: h.reasoning_trace || '',
              cooling_sp: h.active?.cooling_sp,
              heating_sp: h.active?.heating_sp,
              carbon: h.grid_carbon_intensity,
              engine: 'Heuristic Cognitive AI',
              latency_ms: 0,
              guardrail_triggered: false,
            }))
          setLogs(initLogs)
        }

        if (msg.type === 'telemetry') {
          setHistory((prev) => [...prev, msg.data])
          setKpi(msg.kpi)
          setLogs((prev) => [
            {
              step: msg.data.step,
              time: msg.data.hour_formatted,
              reasoning: msg.agent.reasoning,
              cooling_sp: msg.data.active?.cooling_sp,
              heating_sp: msg.data.active?.heating_sp,
              carbon: msg.data.grid_carbon_intensity,
              engine: msg.agent.engine,
              latency_ms: msg.agent.latency_ms,
              guardrail_triggered: msg.agent.guardrail_triggered,
              guardrail_rationale: msg.agent.guardrail_rationale,
            },
            ...prev,
          ].slice(0, 100))
        }

        if (msg.type === 'reset') {
          setHistory(msg.data ? [msg.data] : [])
          setKpi(msg.kpi)
          setLogs([])
          setLoopActive(false)
        }
      } catch (err) {
        console.error('[WS] Parse error:', err)
      }
    }

    ws.onclose = () => {
      setConnected(false)
      console.log('[WS] Disconnected. Reconnecting in 3s...')
      reconnectTimer.current = setTimeout(connectWs, 3000)
    }

    ws.onerror = () => {
      ws.close()
    }
  }, [])

  useEffect(() => {
    connectWs()
    return () => {
      clearTimeout(reconnectTimer.current)
      wsRef.current?.close()
    }
  }, [connectWs])

  // ---- WebSocket Commands ----
  const sendCommand = useCallback((command, extra = {}) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ command, ...extra }))
    }
  }, [])

  const handleStart = () => {
    sendCommand('start', { speed })
    setLoopActive(true)
  }
  const handleStop = () => {
    sendCommand('stop')
    setLoopActive(false)
  }
  const handleStep = () => sendCommand('step')
  const handleReset = () => {
    sendCommand('reset')
    setLoopActive(false)
  }
  const handleSpeedChange = (newSpeed) => {
    setSpeed(newSpeed)
    if (loopActive) {
      sendCommand('stop')
      setTimeout(() => sendCommand('start', { speed: newSpeed }), 100)
    }
  }

  const latest = history.length > 0 ? history[history.length - 1] : null

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100 flex flex-col">
      {/* Top Header Navigation Bar */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        connected={connected}
        loopActive={loopActive}
        onStart={handleStart}
        onStop={handleStop}
        onStep={handleStep}
        onReset={handleReset}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-6 pb-12">
        {/* KPI Cards Row */}
        <KpiCards kpi={kpi} latest={latest} />

        {/* Secondary Control Toolbar */}
        <ControlToolbar
          speed={speed}
          totalSteps={kpi.total_steps}
          onSpeedChange={handleSpeedChange}
          kpi={kpi}
          latest={latest}
        />

        {/* TAB 1: OVERVIEW & TELEMETRY */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Full-width Energy Area Chart */}
            <EnergyChart history={history} />

            {/* Sub-row: Preview of Terminal Logs */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Live Agent Audit Feed (Latest Events)
                </h4>
                <button
                  onClick={() => setActiveTab('audit')}
                  className="text-xs text-cyan-400 hover:underline font-semibold cursor-pointer"
                >
                  View Full Audit Terminal &rarr;
                </button>
              </div>
              <AgentTerminal logs={logs.slice(0, 5)} latency={logs[0]?.latency_ms || 0} isFullPage={false} />
            </div>
          </div>
        )}

        {/* TAB 2: THERMAL & COMFORT ANALYTICS */}
        {activeTab === 'thermal' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ComfortChart history={history} />
            <SetpointChart history={history} />
          </div>
        )}

        {/* TAB 3: AI AGENT LOGS & AUDIT TERMINAL */}
        {activeTab === 'audit' && (
          <div>
            <AgentTerminal logs={logs} latency={logs[0]?.latency_ms || 0} isFullPage={true} />
          </div>
        )}
      </main>
    </div>
  )
}
