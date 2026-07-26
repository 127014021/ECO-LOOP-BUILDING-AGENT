"""
Eco-Loop BMS | ASHRAE-55 Safety Guardrail & ECM Calculation Engine
==================================================================
Intercepts LLM / heuristic agent setpoint proposals and enforces:
  1. Temperature bounds: 19.0 °C ≤ Heating SP ≤ Cooling SP ≤ 26.5 °C
  2. Minimum deadband: Cooling SP − Heating SP ≥ 1.0 °C
  3. PMV comfort corridor: −0.5 ≤ Predicted PMV ≤ +0.5
"""

from typing import Tuple
from backend.simulation.runner import calculate_fanger_pmv


class BMSComfortGuardrail:
    """ASHRAE-55 PMV & operational thermal constraint verification shim."""

    MIN_TEMP_C = 19.0
    MAX_TEMP_C = 26.5
    MIN_DEADBAND_C = 1.0
    PMV_MIN = -0.5
    PMV_MAX = 0.5

    def __init__(self):
        self.total_interceptions = 0

    def evaluate_and_clamp(
        self,
        proposed_cooling_sp: float,
        proposed_heating_sp: float,
        current_zone_temp: float,
        rh_pct: float = 50.0,
    ) -> Tuple[float, float, bool, str]:
        """
        Evaluate proposed setpoints against ASHRAE-55 and physical bounds.

        Returns
        -------
        (clamped_cooling_sp, clamped_heating_sp, guardrail_triggered, rationale)
        """
        triggered = False
        notes: list[str] = []

        c_sp = float(proposed_cooling_sp)
        h_sp = float(proposed_heating_sp)

        # 1. Temperature range clamps
        if c_sp > self.MAX_TEMP_C:
            notes.append(
                f"Cooling SP {c_sp}°C exceeded max {self.MAX_TEMP_C}°C. Clamped."
            )
            c_sp = self.MAX_TEMP_C
            triggered = True
        elif c_sp < self.MIN_TEMP_C:
            notes.append(
                f"Cooling SP {c_sp}°C below min {self.MIN_TEMP_C}°C. Clamped."
            )
            c_sp = self.MIN_TEMP_C
            triggered = True

        if h_sp < self.MIN_TEMP_C:
            notes.append(
                f"Heating SP {h_sp}°C below min {self.MIN_TEMP_C}°C. Clamped."
            )
            h_sp = self.MIN_TEMP_C
            triggered = True
        elif h_sp > self.MAX_TEMP_C:
            notes.append(
                f"Heating SP {h_sp}°C exceeded max {self.MAX_TEMP_C}°C. Clamped."
            )
            h_sp = self.MAX_TEMP_C
            triggered = True

        # 2. Deadband enforcement
        if c_sp - h_sp < self.MIN_DEADBAND_C:
            notes.append(
                f"Deadband violated ({c_sp}°C − {h_sp}°C < {self.MIN_DEADBAND_C}°C). Adjusted."
            )
            h_sp = round(c_sp - self.MIN_DEADBAND_C, 2)
            triggered = True

        # 3. PMV comfort corridor validation
        predicted_pmv_cool = calculate_fanger_pmv(c_sp, c_sp, rh=rh_pct)
        predicted_pmv_heat = calculate_fanger_pmv(h_sp, h_sp, rh=rh_pct)

        if predicted_pmv_cool > self.PMV_MAX:
            notes.append(
                f"Predicted PMV at cooling SP ({predicted_pmv_cool}) exceeds +0.5. "
                "Lowering setpoint."
            )
            c_sp = min(c_sp, 24.5)
            triggered = True

        if predicted_pmv_heat < self.PMV_MIN:
            notes.append(
                f"Predicted PMV at heating SP ({predicted_pmv_heat}) violates −0.5. "
                "Raising setpoint."
            )
            h_sp = max(h_sp, 20.0)
            triggered = True

        if triggered:
            self.total_interceptions += 1
            rationale = "Guardrail Active: " + " | ".join(notes)
        else:
            rationale = (
                "Guardrail Passed: Proposed setpoints within ASHRAE-55 comfort envelope."
            )

        return round(c_sp, 2), round(h_sp, 2), triggered, rationale


# ---------------------------------------------------------------------------
# ECM Calculation Utilities
# ---------------------------------------------------------------------------

def compute_carbon_savings(
    baseline_kwh: float,
    active_kwh: float,
    carbon_intensity: float,
) -> dict:
    """Compute carbon savings between baseline and active tracks."""
    kwh_saved = max(0.0, baseline_kwh - active_kwh)
    co2_saved_g = kwh_saved * carbon_intensity
    pct_saved = (kwh_saved / baseline_kwh * 100.0) if baseline_kwh > 0 else 0.0
    return {
        "kwh_saved": round(kwh_saved, 3),
        "co2_saved_g": round(co2_saved_g, 1),
        "pct_saved": round(pct_saved, 2),
    }


def compute_comfort_compliance(pmv_history: list[float], tolerance: float = 0.5) -> float:
    """Return % of timesteps where |PMV| ≤ tolerance."""
    if not pmv_history:
        return 100.0
    in_range = sum(1 for p in pmv_history if abs(p) <= tolerance)
    return round(in_range / len(pmv_history) * 100.0, 1)
