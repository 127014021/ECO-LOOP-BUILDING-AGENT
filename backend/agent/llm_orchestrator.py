"""
Eco-Loop BMS | LLM Cognitive Orchestrator
==========================================
Connects to Ollama / OpenAI-compatible local APIs with automatic fallback
to a high-performance heuristic decision engine. Implements closed-loop
telemetry analysis, ASHRAE-55 guardrail checks, and MCP tool-call dispatch.
"""

import json
import time
import requests
from typing import Dict, Any, Optional

from backend.agent.dynamic_rules import BMSComfortGuardrail
from backend.agent.mcp_server import BMS_SYSTEM_PROMPT


class LLMBrainAgent:
    """
    Cognitive agent orchestrator for closed-loop BMS optimization.
    Queries LLM → passes proposal through guardrail shim → returns safe decision.
    """

    def __init__(
        self,
        ollama_url: str = "http://localhost:11434/api/generate",
        model_name: str = "llama3",
        timeout_sec: float = 3.0,
    ):
        self.ollama_url = ollama_url
        self.model_name = model_name
        self.timeout_sec = timeout_sec
        self.guardrail = BMSComfortGuardrail()
        self.ollama_online = self._check_ollama_connectivity()

    def _check_ollama_connectivity(self) -> bool:
        """Ping Ollama server to verify availability."""
        try:
            res = requests.get("http://localhost:11434/api/tags", timeout=1.0)
            if res.status_code == 200:
                print(
                    f"[LLM] Ollama detected online. Model: '{self.model_name}'"
                )
                return True
        except Exception:
            pass
        print(
            "[LLM] Ollama offline. Activating heuristic cognitive AI fallback."
        )
        return False

    # ------------------------------------------------------------------
    # Heuristic Decision Engine (4 ECM strategies)
    # ------------------------------------------------------------------

    def _heuristic_decision_engine(
        self, telemetry: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Deterministic ECM engine that mirrors LLM optimization behavior.
        Evaluates occupancy, outdoor temp, PMV, and grid carbon intensity.
        """
        out_temp = telemetry.get("outdoor_temp_c", 25.0)
        zone_temp = telemetry["active"]["zone_temp_c"]
        carbon = telemetry.get("grid_carbon_intensity", 250.0)
        hour_str = telemetry.get("hour_formatted", "12:00")
        hour = int(hour_str.split(":")[0]) if ":" in hour_str else 12

        # Strategy 1: Carbon Peak Demand Shedding
        if carbon > 350.0:
            if out_temp > 24.0:
                return self._decision(
                    25.0,
                    19.5,
                    f"ECM-1 [Carbon Peak Shedding]: Grid emissions critical "
                    f"({carbon} gCO₂/kWh). Raising cooling SP to 25.0°C to "
                    f"shed demand during dirty-grid peak.",
                )
            return self._decision(
                24.0,
                19.0,
                f"ECM-1 [Carbon Peak Load Shift]: Carbon factor {carbon} "
                f"gCO₂/kWh. Expanding deadband to reduce grid draw.",
            )

        # Strategy 2: Clean Grid Precooling
        if 11 <= hour <= 13 and out_temp > 26.0:
            return self._decision(
                22.0,
                19.5,
                f"ECM-2 [Clean Grid Precooling]: Solar availability high & "
                f"carbon low ({carbon} gCO₂/kWh). Precooling thermal mass "
                f"to 22.0°C before afternoon peak.",
            )

        # Strategy 3: High Outdoor Temperature Comfort Optimization
        if out_temp > 28.0:
            return self._decision(
                24.0,
                20.0,
                f"ECM-3 [Eco Comfort]: High outdoor temp ({out_temp}°C). "
                f"Setting balanced cooling SP at 24.0°C.",
            )

        # Strategy 4: Base Efficiency Floating
        return self._decision(
            24.5,
            20.5,
            f"ECM-4 [Base Efficiency]: Moderate outdoor temp ({out_temp}°C). "
            f"Floating setpoints for energy conservation.",
        )

    @staticmethod
    def _decision(
        cooling_sp: float, heating_sp: float, trace: str
    ) -> Dict[str, Any]:
        return {
            "thought_process": trace,
            "action": "update_zone_setpoints",
            "parameters": {
                "cooling_sp": cooling_sp,
                "heating_sp": heating_sp,
                "reasoning_trace": trace,
            },
        }

    # ------------------------------------------------------------------
    # Ollama LLM Query
    # ------------------------------------------------------------------

    def _query_ollama(self, prompt: str) -> str:
        """Send prompt to local Ollama API endpoint."""
        payload = {
            "model": self.model_name,
            "prompt": prompt,
            "system": BMS_SYSTEM_PROMPT,
            "stream": False,
            "format": "json",
        }
        res = requests.post(
            self.ollama_url, json=payload, timeout=self.timeout_sec
        )
        if res.status_code == 200:
            return res.json().get("response", "")
        raise RuntimeError(f"Ollama returned HTTP {res.status_code}")

    # ------------------------------------------------------------------
    # Main Decision Loop
    # ------------------------------------------------------------------

    def evaluate_telemetry_and_decide(
        self, telemetry: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Closed-loop cognitive decision step.
        1. Query LLM (or heuristic fallback)
        2. Pass proposal through ASHRAE-55 guardrail shim
        3. Return safe, clamped decision with latency metrics
        """
        start = time.time()
        raw_decision: Optional[Dict] = None

        # Try LLM first
        if self.ollama_online:
            prompt = (
                f"Current Telemetry Step:\n"
                f"{json.dumps(telemetry, indent=2)}\n"
                f"Propose setpoint updates:"
            )
            try:
                raw_response = self._query_ollama(prompt)
                parsed = json.loads(raw_response)
                if "parameters" in parsed:
                    raw_decision = parsed
            except Exception:
                self.ollama_online = False
                print("[LLM] Ollama unreachable. Switching to heuristic engine.")

        # Fallback to heuristic
        if not raw_decision:
            raw_decision = self._heuristic_decision_engine(telemetry)

        latency_ms = round((time.time() - start) * 1000, 1)

        # Extract proposal
        params = raw_decision.get("parameters", {})
        proposed_cool = params.get("cooling_sp", 24.0)
        proposed_heat = params.get("heating_sp", 20.0)
        reasoning = params.get(
            "reasoning_trace",
            raw_decision.get("thought_process", ""),
        )

        # Guardrail shim
        zone_temp = telemetry["active"]["zone_temp_c"]
        rh_pct = telemetry.get("rh_pct", 50.0)

        clamped_cool, clamped_heat, guardrail_triggered, rationale = (
            self.guardrail.evaluate_and_clamp(
                proposed_cool, proposed_heat, zone_temp, rh_pct
            )
        )

        return {
            "decision": {
                "cooling_sp": clamped_cool,
                "heating_sp": clamped_heat,
                "reasoning_trace": f"{reasoning} [{rationale}]",
            },
            "guardrail_triggered": guardrail_triggered,
            "guardrail_rationale": rationale,
            "latency_ms": latency_ms,
            "engine_type": (
                "Ollama LLM"
                if self.ollama_online
                else "Heuristic Cognitive AI"
            ),
        }
