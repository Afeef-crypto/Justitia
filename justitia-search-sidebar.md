# Justicia — Web Data Fetch + Pipeline Explainer Sidebar

Two additions to the existing Justicia codebase. Read existing code before touching anything. Do not refactor, do not reorganize. Add only what is described.

---

## Feature 1: Domain Data Fetcher

### The Problem It Solves

Right now the simulation engine uses hardcoded demographic baselines. This feature lets a user describe their geography and Justicia automatically fetches real population stats from the web via Gemini grounding — no CSV needed, no manual data entry. Grounds the simulation in real data instead of estimates.

### How It Works

1. User types their geography in an optional field on the audit page (e.g. "rural India", "Hyderabad")
2. Backend calls Gemini with Search grounding enabled to fetch real population stats
3. Returns structured demographic groups + population percentages + source citations
4. These feed into `run_monte_carlo()` as a replacement for `DEMOGRAPHIC_BASELINES`

---

### Backend — `backend/routes/data_fetch.py`

```python
from fastapi import APIRouter
from pydantic import BaseModel
from typing import List
import google.generativeai as genai
import os, json, re

router = APIRouter()

class DataFetchRequest(BaseModel):
    domain: str
    geography: str
    use_case: str

class DemographicGroup(BaseModel):
    group: str
    population_share: float
    source_note: str

class DataFetchResponse(BaseModel):
    geography: str
    domain: str
    groups: List[DemographicGroup]
    raw_summary: str
    grounded: bool

FALLBACK_BASELINES = {
    "healthcare": [
        {"group": "rural_population", "population_share": 0.65, "source_note": "World Bank estimate"},
        {"group": "low_income", "population_share": 0.60, "source_note": "World Bank estimate"},
        {"group": "elderly_60plus", "population_share": 0.10, "source_note": "UN estimate"},
        {"group": "women", "population_share": 0.49, "source_note": "UN estimate"},
    ],
    "hiring": [
        {"group": "women_in_workforce", "population_share": 0.26, "source_note": "ILO estimate"},
        {"group": "age_50_plus", "population_share": 0.15, "source_note": "World Bank estimate"},
        {"group": "non_metro", "population_share": 0.55, "source_note": "World Bank estimate"},
    ]
}

@router.post("/fetch", response_model=DataFetchResponse)
async def fetch_domain_data(request: DataFetchRequest):
    if os.getenv("DEMO_MODE") == "true":
        return DataFetchResponse(
            geography=request.geography,
            domain=request.domain,
            groups=[
                DemographicGroup(group="rural_population", population_share=0.65, source_note="Census of India 2021"),
                DemographicGroup(group="low_income_households", population_share=0.60, source_note="NFHS-5 2021"),
                DemographicGroup(group="elderly_60plus", population_share=0.10, source_note="Census of India 2021"),
                DemographicGroup(group="women", population_share=0.49, source_note="Census of India 2021"),
                DemographicGroup(group="tribal_population", population_share=0.086, source_note="Census of India 2021"),
            ],
            raw_summary="India demographic data from Census 2021 and NFHS-5. Rural 65%, urban 35%. Low-income households 60%. Elderly (60+) 10%.",
            grounded=True
        )

    try:
        genai.configure(api_key=os.getenv("GEMINI_API_KEY"))
        model = genai.GenerativeModel(
            "gemini-1.5-flash",
            tools="google_search_retrieval"
        )

        prompt = f"""
You are a demographic data researcher. Find real population statistics for this context:

Geography: {request.geography}
Domain: {request.domain}
Use case: {request.use_case}

Find actual population breakdown for groups relevant to bias in this domain.
For healthcare: rural/urban split, income distribution, age groups, gender.
For hiring: workforce gender, age demographics, urban/rural workforce.

Return ONLY valid JSON, no markdown fences, no explanation:
{{
  "raw_summary": "2-3 sentence summary of findings and sources",
  "groups": [
    {{"group": "snake_case_name", "population_share": 0.XX, "source_note": "source + year"}},
    ...
  ]
}}

Include 4-6 groups. Population shares as decimals. Use real sources. If data is unavailable use best estimate and note it.
"""
        response = model.generate_content(prompt)
        text = re.sub(r'```json|```', '', response.text.strip()).strip()
        data = json.loads(text)
        groups = [DemographicGroup(**g) for g in data["groups"]]

        return DataFetchResponse(
            geography=request.geography,
            domain=request.domain,
            groups=groups,
            raw_summary=data["raw_summary"],
            grounded=True
        )

    except Exception as e:
        fallback = FALLBACK_BASELINES.get(request.domain, FALLBACK_BASELINES["healthcare"])
        return DataFetchResponse(
            geography=request.geography,
            domain=request.domain,
            groups=[DemographicGroup(**g) for g in fallback],
            raw_summary=f"Could not fetch live data. Using standard demographic estimates.",
            grounded=False
        )
```

### Add to `simulation_engine.py` (append only, no changes to existing code)

```python
def run_monte_carlo_with_fetched_data(
    sampling_plan: str,
    domain: str,
    sensitive_attributes: list,
    fetched_groups: list,
    n: int = 10000
) -> dict:
    """
    Same as run_monte_carlo() but uses fetched demographic data
    instead of hardcoded DEMOGRAPHIC_BASELINES.
    fetched_groups: list of dicts with keys 'group' and 'population_share'
    """
    dynamic_baselines = {g["group"]: g["population_share"] for g in fetched_groups}

    urban_bias = any(w in sampling_plan.lower()
                     for w in ["urban", "city", "metro", "hyderabad", "bangalore", "private"])

    results = []
    for group, base_rate in dynamic_baselines.items():
        samples = []
        for _ in range(n):
            effective_rate = base_rate
            if urban_bias and "rural" in group:
                effective_rate *= np.random.uniform(0.3, 0.5)
            if urban_bias and "low_income" in group:
                effective_rate *= np.random.uniform(0.45, 0.65)
            samples.append(np.random.binomial(1000, effective_rate) / 1000)

        sampled_rate = np.mean(samples)
        underrep_pct = round(((sampled_rate - base_rate) / base_rate) * 100, 1)
        confidence = round(max(0.5, min(0.99, 1 - np.std(samples) / (base_rate + 0.001))), 2)

        results.append(GroupUnderrepresentation(
            group=group.replace("_", " "),
            underrepresentation_pct=underrep_pct,
            confidence=confidence
        ))

    proxy_results = [
        ProxyRisk(feature=f, proxy_for=p, correlation=c)
        for f, (p, c) in PROXY_RISKS.items()
    ]

    avg_underrep = np.mean([abs(r.underrepresentation_pct) for r in results]) if results else 0

    return {
        "underrepresented_groups": results,
        "proxy_risks": proxy_results,
        "overall_representation_score": round(max(0, 1 - avg_underrep / 100), 2),
        "simulation_confidence": 0.85,
        "n_simulations": n
    }
```

### Register in `main.py`

```python
from routes import data_fetch
app.include_router(data_fetch.router, prefix="/data")
```

### Frontend — Audit page addition

At the top of `app/audit/page.tsx`, before the existing 12-question form, add an optional geography fetch panel. Do not touch the form.

New local state needed:
```typescript
const [geography, setGeography] = useState("")
const [fetchedData, setFetchedData] = useState<any>(null)
const [fetchLoading, setFetchLoading] = useState(false)
```

New handler:
```typescript
const handleFetchData = async () => {
  if (!geography.trim()) return
  setFetchLoading(true)
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/data/fetch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        domain: formData.domain || "healthcare",
        geography,
        use_case: formData.use_case || "AI system"
      })
    })
    setFetchedData(await res.json())
  } catch (e) {
    console.error(e)
  } finally {
    setFetchLoading(false)
  }
}
```

Store `fetchedData` in Zustand (`setFetchedData` action) so it's available when simulation runs. When simulation is triggered and `fetchedData` exists, call a new simulation endpoint variant or pass `fetched_groups` as extra field. Simplest approach: add optional `fetched_groups` field to `SimulationRequest` schema and in the route, use `run_monte_carlo_with_fetched_data` if it's present, else fall back to `run_monte_carlo`.

Add to `lib/api.ts`:
```typescript
export async function fetchDomainData(domain: string, geography: string, use_case: string) {
  const res = await fetch(`${BASE}/data/fetch`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ domain, geography, use_case })
  })
  return res.json()
}
```

---

## Feature 2: Justitia — Pipeline Explainer Sidebar

### What It Is

Fixed sidebar on the right edge of every page. Looks and behaves like Cursor's AI panel. It watches what step the user is on, has the full pipeline state injected as context, and answers questions about what just happened — in plain language.

This is NOT a general chatbot. It only knows Justicia's pipeline. Persona: **Justitia** (Roman goddess of justice). She explains why a flag was raised, what agents disagreed about, what the risk score means, what a mitigation actually does.

Calls Anthropic API directly from the frontend — no backend needed.

---

### `components/ExplainerSidebar.tsx`

```tsx
"use client"
import { useState, useRef, useEffect } from "react"
import { useJusticiaStore } from "@/lib/store"

interface Message {
  role: "user" | "assistant"
  content: string
}

const STEP_PROMPTS: Record<number, string> = {
  0: "User is on landing page choosing an entry point.",
  1: "User just completed the bias audit questionnaire.",
  2: "Simulation just finished — demographic underrepresentation numbers are visible.",
  3: "Three agents returned verdicts. Conflicts may be present.",
  4: "Bias Risk Charter was generated with risk score and mitigations.",
  5: "Pipeline gate returned PASS / BLOCK / CONDITIONAL decision.",
}

const SUGGESTED_QUESTIONS = [
  "Why did the Regulator agent say BLOCK?",
  "What does a risk score of 0.78 mean?",
  "What is demographic parity?",
  "Why is rural population underrepresented?",
  "What should I do with these mitigations?",
  "Why do the agents disagree?",
  "What happens after a CONDITIONAL decision?",
]

export default function ExplainerSidebar() {
  const store = useJusticiaStore()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState("")
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  // Auto-open on key events
  useEffect(() => {
    if (store.simulationResult && messages.length === 0) {
      setOpen(true)
      appendMessage("assistant", "Simulation complete. The numbers show how your sampling plan would play out demographically. Want me to break down what they mean?")
    }
  }, [store.simulationResult])

  useEffect(() => {
    if (store.arbitrationResult?.conflicts?.length > 0 && messages.length < 2) {
      setOpen(true)
      appendMessage("assistant", "The agents disagreed. This matters — it means there's no clean answer here. Want me to explain the conflict?")
    }
  }, [store.arbitrationResult])

  const appendMessage = (role: "user" | "assistant", content: string) => {
    setMessages(prev => [...prev, { role, content }])
  }

  const buildSystemPrompt = () => {
    const step = store.currentStep ?? 0
    const pipelineState = JSON.stringify({
      step: STEP_PROMPTS[step],
      audit: store.auditResult ? {
        domain: store.auditResult.domain,
        risk_patterns: store.auditResult.risk_patterns,
        flags: store.auditResult.initial_flags,
      } : null,
      simulation: store.simulationResult ? {
        underrepresented_groups: store.simulationResult.underrepresented_groups,
        proxy_risks: store.simulationResult.proxy_risks,
        representation_score: store.simulationResult.overall_representation_score,
      } : null,
      arbitration: store.arbitrationResult ? {
        verdicts: store.arbitrationResult.agent_results?.map((a: any) => ({
          agent: a.agent,
          verdict: a.verdict,
          reasoning: a.reasoning,
          flags: a.specific_flags,
        })),
        conflicts: store.arbitrationResult.conflicts,
        unresolved: store.arbitrationResult.unresolved_conflicts,
        tension: store.arbitrationResult.overall_tension_level,
      } : null,
      charter: store.charter ? {
        risk_score: store.charter.risk_score,
        gate_decision: store.charter.gate_decision,
        gate_reasoning: store.charter.gate_reasoning,
        at_risk_groups: store.charter.at_risk_groups,
        mitigations: store.charter.mitigations,
        unresolved_conflicts: store.charter.unresolved_conflicts,
      } : null,
    }, null, 2)

    return `You are Justitia, an AI assistant embedded in the Justicia bias prevention platform.

Your job: explain what happened in the bias audit pipeline to the user. Be specific to their actual data.

Current pipeline state:
${pipelineState}

Rules:
- 2-4 sentences unless the user asks to elaborate.
- Plain language. Define technical terms when you use them.
- Only reference data that exists in the pipeline state above. Never invent numbers.
- If asked something outside Justicia's pipeline, say: "I can only help with what's in this audit."
- Tone: direct, calm, expert. Not chatty.
- If pipeline state is null, tell them to run the audit first.

You can explain: what flags mean, why agents disagreed, what risk scores imply, what mitigations do, why groups are underrepresented, what demographic parity vs equalized odds means in plain terms, what BLOCK/CONDITIONAL/PASS means in practice.`
  }

  const sendMessage = async (overrideInput?: string) => {
    const text = (overrideInput ?? input).trim()
    if (!text || loading) return
    setInput("")
    appendMessage("user", text)
    setLoading(true)

    try {
      const history = messages.map(m => ({ role: m.role, content: m.content }))

      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: buildSystemPrompt(),
          messages: [...history, { role: "user", content: text }]
        })
      })

      const data = await res.json()
      const reply = data.content?.[0]?.text ?? "Something went wrong."
      appendMessage("assistant", reply)
    } catch {
      appendMessage("assistant", "API error. Check your connection.")
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        style={{
          position: "fixed",
          right: 0,
          top: "50%",
          transform: "translateY(-50%)",
          background: "var(--surface)",
          border: "1px solid var(--border)",
          borderRight: "none",
          borderRadius: "8px 0 0 8px",
          padding: "16px 8px",
          cursor: "pointer",
          zIndex: 100,
          writingMode: "vertical-rl",
          fontFamily: "var(--font-mono)",
          fontSize: 11,
          color: "var(--muted)",
          letterSpacing: "0.1em",
          display: "flex",
          alignItems: "center",
          gap: 8,
        }}
      >
        <span style={{ color: "var(--accent)" }}>⚖</span>
        JUSTITIA
      </button>
    )
  }

  return (
    <div style={{
      position: "fixed",
      right: 0,
      top: 0,
      height: "100vh",
      width: 340,
      background: "var(--surface)",
      borderLeft: "1px solid var(--border)",
      display: "flex",
      flexDirection: "column",
      zIndex: 100,
    }}>

      {/* Header */}
      <div style={{
        padding: "16px 20px",
        borderBottom: "1px solid var(--border)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between"
      }}>
        <div>
          <p style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--accent)", marginBottom: 2 }}>
            ⚖ JUSTITIA
          </p>
          <p style={{ fontFamily: "var(--font-body)", fontSize: 12, color: "var(--muted)" }}>
            Pipeline explainer
          </p>
        </div>
        <button
          onClick={() => setOpen(false)}
          style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", fontSize: 20 }}
        >
          ×
        </button>
      </div>

      {/* Messages */}
      <div style={{
        flex: 1,
        overflowY: "auto",
        padding: 20,
        display: "flex",
        flexDirection: "column",
        gap: 16,
      }}>

        {/* Suggested questions — show when no messages yet */}
        {messages.length === 0 && (
          <div>
            <p style={{ fontFamily: "var(--font-body)", fontSize: 14, color: "var(--text)", marginBottom: 16 }}>
              I explain what's happening in your audit. Ask me anything about the pipeline.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {SUGGESTED_QUESTIONS.map(q => (
                <button
                  key={q}
                  onClick={() => sendMessage(q)}
                  style={{
                    textAlign: "left",
                    background: "transparent",
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    padding: "8px 12px",
                    cursor: "pointer",
                    fontFamily: "var(--font-body)",
                    fontSize: 12,
                    color: "var(--muted)",
                  }}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={i} style={{
            display: "flex",
            flexDirection: "column",
            alignItems: msg.role === "user" ? "flex-end" : "flex-start",
          }}>
            {msg.role === "assistant" && (
              <span style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--accent)", marginBottom: 4 }}>
                JUSTITIA
              </span>
            )}
            <div style={{
              maxWidth: "88%",
              padding: "10px 14px",
              borderRadius: msg.role === "user" ? "12px 12px 2px 12px" : "2px 12px 12px 12px",
              background: msg.role === "user" ? "var(--text)" : "var(--bg)",
              border: msg.role === "assistant" ? "1px solid var(--border)" : "none",
              color: msg.role === "user" ? "var(--bg)" : "var(--text)",
              fontFamily: "var(--font-body)",
              fontSize: 13,
              lineHeight: 1.6,
            }}>
              {msg.content}
            </div>
          </div>
        ))}

        {loading && (
          <div style={{ alignSelf: "flex-start" }}>
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--accent)" }}>JUSTITIA</span>
            <div style={{
              marginTop: 4, padding: "10px 14px",
              background: "var(--bg)", border: "1px solid var(--border)",
              borderRadius: "2px 12px 12px 12px",
              fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--muted)"
            }}>
              thinking...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div style={{
        padding: "16px 20px",
        borderTop: "1px solid var(--border)",
        display: "flex",
        gap: 8,
        alignItems: "flex-end",
      }}>
        <textarea
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask about the pipeline..."
          rows={2}
          style={{
            flex: 1,
            background: "var(--bg)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            padding: "10px 12px",
            fontFamily: "var(--font-body)",
            fontSize: 13,
            color: "var(--text)",
            resize: "none",
            outline: "none",
          }}
        />
        <button
          onClick={() => sendMessage()}
          disabled={loading || !input.trim()}
          style={{
            padding: "10px 14px",
            borderRadius: 8,
            background: loading || !input.trim() ? "var(--border)" : "var(--accent)",
            border: "none",
            cursor: loading || !input.trim() ? "not-allowed" : "pointer",
            color: "var(--bg)",
            fontFamily: "var(--font-mono)",
            fontSize: 13,
            fontWeight: 700,
          }}
        >
          →
        </button>
      </div>
    </div>
  )
}
```

### Mount in `app/layout.tsx`

```tsx
import ExplainerSidebar from "@/components/ExplainerSidebar"

// Inside body, after {children}:
<ExplainerSidebar />
```

Add to `globals.css`:
```css
/* Nudge main content left when sidebar open — controlled by JS class on body */
body.sidebar-open > main,
body.sidebar-open > div > main {
  padding-right: 340px;
  transition: padding-right 0.25s ease;
}
```

In `ExplainerSidebar.tsx`, toggle this class on open/close:
```typescript
useEffect(() => {
  document.body.classList.toggle("sidebar-open", open)
  return () => document.body.classList.remove("sidebar-open")
}, [open])
```

---

## What NOT to Do

- Do not add a backend for the sidebar — it calls Anthropic API directly from the browser
- Do not change existing routes, schemas, or charter flow
- Do not make the sidebar a modal or full page — fixed overlay only
- Do not add general knowledge to Justitia — system prompt scopes her to pipeline state only
- The geography fetch field is entirely optional — if blank, existing flow is unchanged
- Do not break the existing `run_monte_carlo()` — only add `run_monte_carlo_with_fetched_data()` alongside it
- If Gemini's `google_search_retrieval` tool is unavailable in the installed SDK version, fall back to `FALLBACK_BASELINES` silently — never throw a 500

---

## Verify Before Done

**Data Fetch:**
- [ ] `POST /data/fetch` returns valid JSON with `groups` array and `grounded` boolean
- [ ] DEMO_MODE returns India census data without API call
- [ ] Geography field on audit page is optional — form works fine if left blank
- [ ] When fetched data exists in Zustand, simulation uses `run_monte_carlo_with_fetched_data`
- [ ] Fallback triggers silently if Gemini call fails

**Sidebar:**
- [ ] Collapsed tab visible on right edge of every page
- [ ] Opens to 340px panel on click
- [ ] Suggested questions appear before first message
- [ ] Clicking suggested question sends it immediately (no extra click)
- [ ] System prompt contains live pipeline state from Zustand
- [ ] User messages right-aligned dark, Justitia messages left-aligned surface
- [ ] Enter sends, Shift+Enter newlines
- [ ] Auto-opens with contextual message after simulation completes
- [ ] Auto-opens with contextual message when arbitration has conflicts
- [ ] `body.sidebar-open` class toggles correctly
- [ ] Main content doesn't get hidden behind sidebar