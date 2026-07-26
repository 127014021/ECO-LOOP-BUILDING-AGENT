"""
Eco-Loop BMS | FastAPI Backend Server
======================================
Production-ready WebSocket + REST API server for real-time closed-loop
building management simulation. Provides:

  - WebSocket /ws/telemetry — real-time telemetry streaming
  - REST /api/status — system health & metadata
  - REST /api/control/* — start/stop/step/reset simulation loop
  - REST /api/history — full telemetry history
"""

import asyncio
import time
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from backend.agent.mcp_server import BMSMCPServer
from backend.agent.llm_orchestrator import LLMBrainAgent
from backend.telemetry.metrics import TelemetryBuffer, ConnectionManager


# ---------------------------------------------------------------------------
# Global state
# ---------------------------------------------------------------------------

mcp_server = BMSMCPServer()
agent = LLMBrainAgent()
telemetry_buffer = TelemetryBuffer(max_size=200)
ws_manager = ConnectionManager()

# Simulation loop control
_loop_task: Optional[asyncio.Task] = None
_loop_running = False
_loop_speed = 0.5  # seconds per step


# ---------------------------------------------------------------------------
# Application lifecycle
# ---------------------------------------------------------------------------

@asynccontextmanager
async def lifespan(app: FastAPI):
    print("[SERVER] Eco-Loop BMS FastAPI server starting...")
    # Run a 1-step warmup so the frontend has initial data
    _execute_step()
    yield
    print("[SERVER] Eco-Loop BMS FastAPI server shutting down...")
    global _loop_running
    _loop_running = False


app = FastAPI(
    title="Eco-Loop BMS API",
    description="Autonomous Closed-Loop Building Management System",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Pydantic models
# ---------------------------------------------------------------------------

class ControlRequest(BaseModel):
    speed: Optional[float] = None  # seconds per step


# ---------------------------------------------------------------------------
# Core simulation step
# ---------------------------------------------------------------------------

def _execute_step() -> dict:
    """Run a single closed-loop optimization step."""
    telemetry = mcp_server.get_building_telemetry_impl()
    decision_result = agent.evaluate_telemetry_and_decide(telemetry)
    decision = decision_result["decision"]

    updated = mcp_server.update_zone_setpoints_impl(
        cooling_sp=decision["cooling_sp"],
        heating_sp=decision["heating_sp"],
        reasoning_trace=decision["reasoning_trace"],
    )

    guardrail_triggered = decision_result["guardrail_triggered"]
    telemetry_buffer.push(updated, guardrail_triggered)

    # Build the frame to broadcast
    frame = {
        "type": "telemetry",
        "data": updated,
        "agent": {
            "reasoning": decision["reasoning_trace"],
            "engine": decision_result["engine_type"],
            "latency_ms": decision_result["latency_ms"],
            "guardrail_triggered": guardrail_triggered,
            "guardrail_rationale": decision_result["guardrail_rationale"],
        },
        "kpi": telemetry_buffer.get_kpi_summary(),
    }
    return frame


# ---------------------------------------------------------------------------
# Background simulation loop
# ---------------------------------------------------------------------------

async def _simulation_loop():
    """Async background loop that runs simulation steps continuously."""
    global _loop_running
    while _loop_running:
        frame = _execute_step()
        await ws_manager.broadcast(frame)
        await asyncio.sleep(_loop_speed)


# ---------------------------------------------------------------------------
# REST endpoints
# ---------------------------------------------------------------------------

@app.get("/api/status")
async def get_status():
    """System health and metadata."""
    return {
        "status": "online",
        "system": "Eco-Loop BMS",
        "version": "1.0.0",
        "simulation_engine": (
            "PyEnergyPlus C-API"
            if mcp_server.wrapper.is_native_available
            else "2-Node RC Physics Engine"
        ),
        "llm_engine": "Ollama LLM" if agent.ollama_online else "Heuristic Cognitive AI",
        "loop_active": _loop_running,
        "loop_speed": _loop_speed,
        "connected_clients": ws_manager.client_count,
        "total_steps": telemetry_buffer.step_count,
        "kpi": telemetry_buffer.get_kpi_summary(),
    }


@app.post("/api/control/step")
async def execute_single_step():
    """Execute a single simulation step and broadcast."""
    frame = _execute_step()
    await ws_manager.broadcast(frame)
    return frame


@app.post("/api/control/start")
async def start_loop(request: ControlRequest = ControlRequest()):
    """Start the continuous simulation loop."""
    global _loop_running, _loop_task, _loop_speed

    if request.speed is not None:
        _loop_speed = max(0.1, min(5.0, request.speed))

    if _loop_running:
        return {"status": "already_running", "speed": _loop_speed}

    _loop_running = True
    _loop_task = asyncio.create_task(_simulation_loop())
    return {"status": "started", "speed": _loop_speed}


@app.post("/api/control/stop")
async def stop_loop():
    """Stop the continuous simulation loop."""
    global _loop_running, _loop_task

    _loop_running = False
    if _loop_task and not _loop_task.done():
        _loop_task.cancel()
        _loop_task = None
    return {"status": "stopped"}


@app.post("/api/control/reset")
async def reset_simulation():
    """Reset the entire simulation to initial conditions."""
    global _loop_running, _loop_task

    _loop_running = False
    if _loop_task and not _loop_task.done():
        _loop_task.cancel()
        _loop_task = None

    mcp_server.reset()
    telemetry_buffer.reset()

    # Re-run initial step
    _execute_step()

    frame = {
        "type": "reset",
        "data": telemetry_buffer.latest,
        "kpi": telemetry_buffer.get_kpi_summary(),
    }
    await ws_manager.broadcast(frame)
    return {"status": "reset", "kpi": telemetry_buffer.get_kpi_summary()}


@app.post("/api/control/speed")
async def set_speed(request: ControlRequest):
    """Update simulation loop speed."""
    global _loop_speed
    if request.speed is not None:
        _loop_speed = max(0.1, min(5.0, request.speed))
    return {"speed": _loop_speed}


@app.get("/api/history")
async def get_history():
    """Return full telemetry history."""
    return {
        "history": telemetry_buffer.history,
        "kpi": telemetry_buffer.get_kpi_summary(),
    }


# ---------------------------------------------------------------------------
# WebSocket endpoint
# ---------------------------------------------------------------------------

@app.websocket("/ws/telemetry")
async def websocket_telemetry(websocket: WebSocket):
    """Real-time telemetry streaming over WebSocket."""
    await ws_manager.connect(websocket)
    try:
        # Send initial state to newly connected client
        initial = {
            "type": "init",
            "history": telemetry_buffer.history,
            "kpi": telemetry_buffer.get_kpi_summary(),
            "loop_active": _loop_running,
        }
        await websocket.send_text(__import__("json").dumps(initial))

        # Keep connection alive; listen for control messages
        while True:
            data = await websocket.receive_text()
            try:
                msg = __import__("json").loads(data)
                cmd = msg.get("command", "")

                if cmd == "step":
                    frame = _execute_step()
                    await ws_manager.broadcast(frame)
                elif cmd == "start":
                    speed = msg.get("speed", _loop_speed)
                    await start_loop(ControlRequest(speed=speed))
                elif cmd == "stop":
                    await stop_loop()
                elif cmd == "reset":
                    await reset_simulation()
            except Exception:
                pass

    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
