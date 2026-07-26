"""
Eco-Loop BMS | MCP Server — Model Context Protocol Tool Definitions
===================================================================
Exposes tools for real-time building telemetry, grid carbon intensity,
and dynamic setpoint control via the FastMCP framework (with fallback
to direct-call proxy mode when fastmcp package is not installed).
"""

from typing import Dict, Any, Optional
from backend.simulation.runner import EnergyPlusRuntimeWrapper

# Try loading FastMCP; degrade gracefully
try:
    from fastmcp import FastMCP
    _mcp_available = True
except ImportError:
    _mcp_available = False
    FastMCP = None  # type: ignore


# ---------------------------------------------------------------------------
# System prompt & tool schemas (used by LLM orchestrator)
# ---------------------------------------------------------------------------

BMS_SYSTEM_PROMPT = """
You are Eco-Loop BMS Agent, an autonomous Principal Building Energy Control AI.
Your objective is to optimize HVAC energy consumption and grid carbon emissions
while strictly maintaining occupant thermal comfort within ASHRAE-55 PMV bounds
(-0.5 <= PMV <= +0.5).

Operational Principles:
1. When grid carbon intensity is HIGH (>350 gCO₂/kWh), perform carbon-aware
   precooling or demand-response setback adjustments.
2. During unoccupied periods, apply conservative energy conservation measures.
3. Under no circumstances propose temperatures outside 19.0 °C to 26.5 °C.
4. Format your decision as a valid JSON object with Chain-of-Thought reasoning.

Available MCP Tools:
- get_building_telemetry(): zone temp, RH, CO₂, PMV, power, kWh
- get_grid_carbon_intensity(): grid carbon factor (gCO₂/kWh)
- update_zone_setpoints(cooling_sp, heating_sp, reasoning_trace): inject setpoints

Output Format (JSON only):
{
  "thought_process": "Chain-of-Thought analysis...",
  "action": "update_zone_setpoints",
  "parameters": {
    "cooling_sp": 24.5,
    "heating_sp": 20.5,
    "reasoning_trace": "Explanation..."
  }
}
"""

TOOL_SCHEMAS = {
    "get_building_telemetry": {
        "name": "get_building_telemetry",
        "description": "Fetch live building telemetry step metrics.",
        "parameters": {},
    },
    "get_grid_carbon_intensity": {
        "name": "get_grid_carbon_intensity",
        "description": "Fetch live grid carbon factor in gCO₂/kWh.",
        "parameters": {},
    },
    "update_zone_setpoints": {
        "name": "update_zone_setpoints",
        "description": "Update active HVAC cooling and heating setpoint overrides.",
        "parameters": {
            "cooling_sp": {"type": "number", "minimum": 19.0, "maximum": 26.5},
            "heating_sp": {"type": "number", "minimum": 19.0, "maximum": 26.5},
            "reasoning_trace": {"type": "string"},
        },
        "required": ["cooling_sp", "heating_sp", "reasoning_trace"],
    },
}


# ---------------------------------------------------------------------------
# MCP Server
# ---------------------------------------------------------------------------

class BMSMCPServer:
    """
    Model Context Protocol server for BMS control.
    Wraps FastMCP tool registration and runtime simulation state.
    """

    def __init__(self, wrapper: Optional[EnergyPlusRuntimeWrapper] = None):
        self.wrapper = wrapper or EnergyPlusRuntimeWrapper()
        self.server_name = "Eco-Loop BMS MCP Server"

        if _mcp_available and FastMCP is not None:
            self.mcp = FastMCP(self.server_name)
            self._register_mcp_tools()
        else:
            self.mcp = None
            print("[MCP] Running in direct embedded proxy mode.")

    def _register_mcp_tools(self):
        """Register MCP tools with FastMCP framework."""

        @self.mcp.tool()
        def get_building_telemetry() -> Dict[str, Any]:
            """Retrieve real-time zone telemetry."""
            return self.get_building_telemetry_impl()

        @self.mcp.tool()
        def update_zone_setpoints(
            cooling_sp: float, heating_sp: float, reasoning_trace: str
        ) -> Dict[str, Any]:
            """Inject dynamic HVAC setpoints into the simulation runtime."""
            return self.update_zone_setpoints_impl(
                cooling_sp, heating_sp, reasoning_trace
            )

        @self.mcp.tool()
        def get_grid_carbon_intensity() -> float:
            """Fetch dynamic grid carbon intensity (gCO₂/kWh)."""
            return self.get_grid_carbon_intensity_impl()

    # --- Implementation methods ---

    def get_building_telemetry_impl(self) -> Dict[str, Any]:
        return self.wrapper.step()

    def update_zone_setpoints_impl(
        self,
        cooling_sp: float,
        heating_sp: float,
        reasoning_trace: str,
    ) -> Dict[str, Any]:
        return self.wrapper.step(
            cooling_sp=cooling_sp,
            heating_sp=heating_sp,
            reasoning=reasoning_trace,
        )

    def get_grid_carbon_intensity_impl(self) -> float:
        return self.wrapper.get_grid_carbon_intensity()

    def reset(self):
        """Reset simulation to initial conditions."""
        self.wrapper.reset()

    def run_server(self):
        """Launch stdio/SSE FastMCP server loop."""
        if self.mcp:
            print(f"[MCP] Starting FastMCP Server: '{self.server_name}'...")
            self.mcp.run()
        else:
            print("[MCP] FastMCP running in direct embedded proxy mode.")
