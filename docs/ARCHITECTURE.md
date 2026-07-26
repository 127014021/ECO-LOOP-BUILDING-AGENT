# Eco-Loop Building Agents — System Architecture

## Overview

Eco-Loop Building Agents is an autonomous, real-time, closed-loop Building Management System (BMS) that replaces rigid rule-based HVAC control with an AI-driven optimization pipeline. The system uses open-source LLMs (via Ollama) and the Model Context Protocol (MCP) to continuously evaluate building telemetry, compute optimal HVAC setpoints, and inject them back into the building simulation — all without human intervention.

---

## System Architecture

```mermaid
graph TB
    subgraph Frontend["React Dashboard (Vite + Tailwind)"]
        UI["Industrial IoT Dashboard"]
        WS_Client["WebSocket Client"]
        Charts["Recharts Telemetry"]
        Terminal["Agent XAI Terminal"]
    end

    subgraph Backend["FastAPI Backend"]
        API["REST API + WebSocket Server"]
        
        subgraph Agent["Cognitive Agent"]
            LLM["LLM Orchestrator"]
            Heuristic["Heuristic ECM Engine"]
            Guardrail["ASHRAE-55 Guardrail Shim"]
        end
        
        subgraph MCP["MCP Server"]
            Tools["Tool Definitions"]
            Schemas["Tool Schemas"]
        end
        
        subgraph Simulation["Physics Engine"]
            EP["EnergyPlus C-API"]
            RC["2-Node RC Thermal Model"]
            PMV["Fanger PMV Calculator"]
        end
        
        Buffer["Telemetry Ring Buffer"]
    end

    subgraph External["External Services"]
        Ollama["Ollama LLM Server"]
        EPlus["EnergyPlus Runtime"]
    end

    UI --> WS_Client
    WS_Client <-->|WebSocket| API
    API --> Agent
    Agent --> MCP
    MCP --> Simulation
    LLM -.->|fallback| Heuristic
    LLM -->|clamp| Guardrail
    Heuristic -->|clamp| Guardrail
    Simulation --> Buffer
    Buffer -->|broadcast| API
    LLM <-.->|optional| Ollama
    EP <-.->|optional| EPlus
    EP -.->|fallback| RC
```

---

## Closed-Loop Pipeline

The system operates in a continuous feedback loop with four phases:

```mermaid
sequenceDiagram
    participant EP as EnergyPlus / RC Engine
    participant MCP as MCP Server
    participant AI as LLM / Heuristic Agent
    participant GR as Guardrail Shim
    participant WS as WebSocket Broadcast

    loop Every Timestep (15 min simulated)
        EP->>MCP: Telemetry (zone temp, PMV, kWh, CO₂, carbon)
        MCP->>AI: Evaluate telemetry & decide
        AI->>AI: Select ECM strategy
        AI->>GR: Propose setpoints
        GR->>GR: Validate ASHRAE-55 bounds
        GR-->>AI: Clamped setpoints + rationale
        AI->>MCP: update_zone_setpoints()
        MCP->>EP: Inject setpoints → advance simulation
        EP->>WS: Updated telemetry + KPIs
        WS->>WS: Broadcast to all clients
    end
```

### Phase Details

| Phase | Description | Components |
|-------|-------------|------------|
| **Feedback** | Stream live metrics from simulation | EnergyPlus/RC → MCP Server |
| **Reasoning** | Evaluate metrics against targets | LLM Orchestrator / Heuristic Engine |
| **Control** | Compute optimal setpoints via ECM strategies | Dynamic Rules + Guardrail Shim |
| **Injection** | Write setpoints back into simulation | MCP → EnergyPlus/RC Engine |

---

## Energy Conservation Measures (ECMs)

The heuristic engine implements four deterministic strategies that mirror LLM optimization behavior:

| ECM | Trigger Condition | Action | Purpose |
|-----|-------------------|--------|---------|
| **ECM-1: Carbon Peak Shedding** | Carbon > 350 gCO₂/kWh | Raise cooling SP to 25°C | Reduce dirty-grid demand |
| **ECM-2: Clean Grid Precooling** | 11:00–13:00, outdoor > 26°C | Lower cooling SP to 22°C | Store thermal energy during clean grid |
| **ECM-3: Eco Comfort** | Outdoor > 28°C | Set cooling SP to 24°C | Balance comfort vs energy |
| **ECM-4: Base Efficiency** | Default conditions | Float setpoints (24.5°C/20.5°C) | Maximize deadband efficiency |

---

## ASHRAE-55 Safety Guardrail

Every setpoint proposal (from LLM or heuristic) passes through a safety shim:

1. **Temperature Bounds**: 19.0°C ≤ Heating SP ≤ Cooling SP ≤ 26.5°C
2. **Deadband Enforcement**: Cooling SP − Heating SP ≥ 1.0°C
3. **PMV Corridor Validation**: Predicted PMV at proposed setpoints must satisfy −0.5 ≤ PMV ≤ +0.5

If any constraint is violated, the guardrail clamps the setpoints and logs an interception event.

---

## Prompt Latency Management

| Strategy | Implementation |
|----------|----------------|
| **Timeout Budget** | 3-second hard timeout on Ollama API calls |
| **Automatic Fallback** | If LLM times out or is offline, instantly switch to heuristic engine (< 1ms) |
| **Structured Output** | Force JSON-only output format to eliminate parsing overhead |
| **Connection Probing** | Single ping to `/api/tags` on startup; no retry loops |
| **Latency Tracking** | Every decision cycle records `latency_ms` for dashboard display |

---

## Context Truncation Strategy

| Approach | Detail |
|----------|--------|
| **Single-Step Context** | Only current timestep telemetry is sent to LLM (no history accumulation) |
| **Compact Prompt** | System prompt defines role + constraints + tool schemas in ~400 tokens |
| **JSON Schema Enforcement** | `"format": "json"` flag ensures structured, parseable output |
| **No Multi-Turn** | Each decision is stateless — no conversation history to truncate |

---

## Technology Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 19 + Vite + Tailwind CSS v4 + Recharts + Lucide Icons |
| **Backend** | Python + FastAPI + WebSockets + Pydantic |
| **Simulation** | PyEnergyPlus C-API → 2-Node RC Thermal Mass Fallback |
| **AI Engine** | Ollama (Llama 3 / Qwen / Mistral) → Heuristic ECM Fallback |
| **Protocol** | Model Context Protocol (MCP) via FastMCP |
| **Comfort Model** | Fanger PMV (ISO 7730 / ASHRAE Standard 55) |

---

## API Reference

### REST Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/status` | System health, engine info, loop state, KPIs |
| `POST` | `/api/control/step` | Execute single simulation step |
| `POST` | `/api/control/start` | Start continuous loop (body: `{ "speed": 0.5 }`) |
| `POST` | `/api/control/stop` | Stop continuous loop |
| `POST` | `/api/control/reset` | Reset simulation to initial state |
| `POST` | `/api/control/speed` | Update loop speed (body: `{ "speed": 1.0 }`) |
| `GET` | `/api/history` | Full telemetry history + KPIs |

### WebSocket

| Endpoint | Description |
|----------|-------------|
| `ws://host:8000/ws/telemetry` | Real-time telemetry stream |

**Inbound commands** (JSON): `{ "command": "step" | "start" | "stop" | "reset" }`

**Outbound frames** (JSON):
- `{ "type": "init", "history": [...], "kpi": {...} }` — on connect
- `{ "type": "telemetry", "data": {...}, "agent": {...}, "kpi": {...} }` — per step
- `{ "type": "reset", "data": {...}, "kpi": {...} }` — on reset

---

## Error Handling & Self-Correction

```mermaid
flowchart TD
    A["Receive Telemetry"] --> B{"LLM Available?"}
    B -->|Yes| C["Query Ollama"]
    B -->|No| D["Heuristic Engine"]
    C --> E{"Parse JSON OK?"}
    E -->|Yes| F["Extract Setpoints"]
    E -->|No| D
    C -->|Timeout/Error| G["Mark LLM Offline"]
    G --> D
    F --> H["Guardrail Shim"]
    D --> H
    H --> I{"Constraints Met?"}
    I -->|Yes| J["Inject Setpoints"]
    I -->|No| K["Clamp + Log Intercept"]
    K --> J
    J --> L["Broadcast to Clients"]
```

The system is designed to **never crash**:
- LLM failures silently degrade to heuristic engine
- JSON parse failures fall through to heuristic
- Guardrail always produces safe, bounded output
- WebSocket disconnections are handled with auto-reconnect
