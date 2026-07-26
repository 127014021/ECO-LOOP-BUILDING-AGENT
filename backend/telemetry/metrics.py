"""
Eco-Loop BMS | Telemetry Streaming Buffer & KPI Aggregation
===========================================================
Ring buffer for time-series history with WebSocket broadcast helpers
and real-time KPI aggregation (energy saved %, carbon reduction,
comfort compliance %).
"""

import asyncio
import json
from collections import deque
from typing import Dict, Any, List, Optional

from backend.agent.dynamic_rules import compute_comfort_compliance


class TelemetryBuffer:
    """
    Fixed-capacity ring buffer for building telemetry time-series.
    Maintains running KPI aggregations for dashboard display.
    """

    def __init__(self, max_size: int = 200):
        self.buffer: deque[Dict[str, Any]] = deque(maxlen=max_size)
        self.pmv_history: list[float] = []
        self.guardrail_count = 0

    def push(self, telemetry: Dict[str, Any], guardrail_triggered: bool = False):
        """Add a new telemetry frame to the buffer."""
        self.buffer.append(telemetry)
        self.pmv_history.append(telemetry.get("active", {}).get("pmv", 0.0))
        if guardrail_triggered:
            self.guardrail_count += 1

    @property
    def history(self) -> List[Dict[str, Any]]:
        return list(self.buffer)

    @property
    def latest(self) -> Optional[Dict[str, Any]]:
        return self.buffer[-1] if self.buffer else None

    @property
    def step_count(self) -> int:
        return len(self.buffer)

    def get_kpi_summary(self) -> Dict[str, Any]:
        """Compute aggregate KPIs across the full run."""
        latest = self.latest
        if not latest:
            return {
                "energy_saved_pct": 0.0,
                "energy_saved_kwh": 0.0,
                "comfort_compliance_pct": 100.0,
                "guardrail_intercepts": 0,
                "carbon_intensity": 0.0,
                "current_pmv": 0.0,
                "total_steps": 0,
            }

        return {
            "energy_saved_pct": latest.get("energy_saved_pct", 0.0),
            "energy_saved_kwh": latest.get("energy_saved_kwh", 0.0),
            "comfort_compliance_pct": compute_comfort_compliance(self.pmv_history),
            "guardrail_intercepts": self.guardrail_count,
            "carbon_intensity": latest.get("grid_carbon_intensity", 0.0),
            "current_pmv": latest.get("active", {}).get("pmv", 0.0),
            "total_steps": self.step_count,
        }

    def reset(self):
        """Clear all stored telemetry."""
        self.buffer.clear()
        self.pmv_history.clear()
        self.guardrail_count = 0


class ConnectionManager:
    """Manages active WebSocket connections for telemetry broadcast."""

    def __init__(self):
        self.active_connections: list = []

    async def connect(self, websocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, data: Dict[str, Any]):
        """Broadcast telemetry frame to all connected clients."""
        message = json.dumps(data)
        disconnected = []
        for ws in self.active_connections:
            try:
                await ws.send_text(message)
            except Exception:
                disconnected.append(ws)
        for ws in disconnected:
            self.disconnect(ws)

    @property
    def client_count(self) -> int:
        return len(self.active_connections)
