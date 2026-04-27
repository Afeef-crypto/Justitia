# Justicia — Dataset Scan Addition

You are adding ONE new feature to an existing Justicia codebase. Read the existing code before touching anything. Do not refactor, do not rename, do not reorganize. Add only what is described below.

---

## Context

Justicia already has:
- `routes/audit.py`, `routes/simulation.py`, `routes/arbitration.py`, `routes/charter.py`, `routes/gate.py`
- `services/simulation_engine.py` — has `DEMOGRAPHIC_BASELINES` and `PROXY_RISKS` dicts
- `services/charter_service.py` — has `generate_charter()` and `calculate_risk_score()`
- `models/schemas.py` — has `Charter`, `GateDecision`, `GroupUnderrepresentation`, `ProxyRisk`
- Frontend pages for `/audit`, `/simulation`, `/arbitration`, `/charter`, `/gate`
- `lib/api.ts` — fetch wrappers
- Zustand store in `lib/store.ts`

Do not touch any of these files except `main.py` (to register the new route) and `lib/api.ts` (to add one new function).

---

## What to Build

### 1. Backend — `backend/routes/dataset_scan.py`

```python
from fastapi import APIRouter, UploadFile, File, Form
from typing import List
import pandas as pd
import numpy as np
import io, json
from models.schemas import Charter, GateDecision, GroupUnderrepresentation, ProxyRisk
from services.simulation_engine import DEMOGRAPHIC_BASELINES, PROXY_RISKS
from services.charter_service import determine_gate, generate_pdf
from routes.charter import charter_store
import uuid
from datetime import datetime

router = APIRouter()

REPRESENTATION_THRESHOLD = -25.0   # % below baseline = underrepresented
OUTCOME_DISPARITY_THRESHOLD = 0.15  # 15% gap in label rates = flagged
MISSING_BIAS_THRESHOLD = 0.10       # 10% more missing in a group = flagged

@router.post("/scan", response_model=Charter)
async def scan_dataset(
    file: UploadFile = File(...),
    sensitive_columns: str = Form(...),   # JSON array string: '["gender","income"]'
    label_column: str = Form(...),        # outcome column name
    domain: str = Form("healthcare"),     # default healthcare for demo
    use_case: str = Form("Retrospective dataset bias audit")
):
    # Parse inputs
    sensitive_cols = json.loads(sensitive_columns)
    contents = await file.read()
    df = pd.read_csv(io.BytesIO(contents))

    at_risk_groups = []
    collection_bias_flags = []
    underrepresented_groups = []
    proxy_risks_found = []
    agent_verdicts = {}
    unresolved_conflicts = []

    baselines = DEMOGRAPHIC_BASELINES.get(domain, DEMOGRAPHIC_BASELINES["healthcare"])

    # --- 1. Demographic representation check ---
    for col in sensitive_cols:
        if col not in df.columns:
            continue
        distribution = df[col].value_counts(normalize=True)
        for group, rate in distribution.items():
            group_key = str(group).lower().replace(" ", "_")
            # find closest baseline key
            baseline_match = next(
                (v for k, v in baselines.items() if group_key in k or k in group_key),
                None
            )
            if baseline_match:
                underrep_pct = round(((rate - baseline_match) / baseline_match) * 100, 1)
                underrepresented_groups.append(GroupUnderrepresentation(
                    group=f"{col}:{group}",
                    underrepresentation_pct=underrep_pct,
                    confidence=0.90
                ))
                if underrep_pct < REPRESENTATION_THRESHOLD:
                    at_risk_groups.append(f"{col}:{group}")
                    collection_bias_flags.append(f"underrepresentation_{col}_{group_key}")

    # --- 2. Missing value bias check ---
    for col in sensitive_cols:
        if col not in df.columns:
            continue
        missing_by_group = df.groupby(col).apply(lambda x: x.isnull().mean().mean())
        overall_missing = df.isnull().mean().mean()
        for group, missing_rate in missing_by_group.items():
            if missing_rate - overall_missing > MISSING_BIAS_THRESHOLD:
                flag = f"missing_data_bias_{col}_{str(group).lower()}"
                if flag not in collection_bias_flags:
                    collection_bias_flags.append(flag)
                if f"{col}:{group}" not in at_risk_groups:
                    at_risk_groups.append(f"{col}:{group}")

    # --- 3. Outcome/label disparity check ---
    outcome_flags = []
    if label_column and label_column in df.columns:
        for col in sensitive_cols:
            if col not in df.columns:
                continue
            try:
                outcome_by_group = df.groupby(col)[label_column].mean()
                overall_rate = df[label_column].mean()
                for group, rate in outcome_by_group.items():
                    disparity = abs(rate - overall_rate)
                    if disparity > OUTCOME_DISPARITY_THRESHOLD:
                        outcome_flags.append(f"outcome_disparity_{col}_{str(group).lower()}")
                        if f"{col}:{group}" not in at_risk_groups:
                            at_risk_groups.append(f"{col}:{group}")
            except Exception:
                pass  # non-numeric label column, skip

    collection_bias_flags.extend(outcome_flags)

    # --- 4. Proxy feature detection ---
    for feature in df.columns:
        feature_lower = feature.lower()
        for proxy_key, (proxy_for, correlation) in PROXY_RISKS.items():
            if proxy_key in feature_lower or feature_lower in proxy_key:
                proxy_risks_found.append(ProxyRisk(
                    feature=feature,
                    proxy_for=proxy_for,
                    correlation=correlation
                ))

    # --- 5. Canned agent verdicts based on findings ---
    n_flags = len(collection_bias_flags)
    avg_underrep = (
        sum(abs(g.underrepresentation_pct) for g in underrepresented_groups) / len(underrepresented_groups)
        if underrepresented_groups else 0
    )

    if n_flags >= 3 or avg_underrep > 30:
        agent_verdicts = {"regulator": "BLOCK", "data_scientist": "CONDITIONAL", "community": "BLOCK"}
        unresolved_conflicts = ["demographic_parity_vs_equalized_odds: regulator BLOCK vs data_scientist CONDITIONAL"]
    elif n_flags >= 1 or avg_underrep > 15:
        agent_verdicts = {"regulator": "CONDITIONAL", "data_scientist": "PASS", "community": "FLAG"}
        unresolved_conflicts = []
    else:
        agent_verdicts = {"regulator": "PASS", "data_scientist": "PASS", "community": "PASS"}
        unresolved_conflicts = []

    # --- 6. Risk score & gate ---
    block_count = list(agent_verdicts.values()).count("BLOCK")
    flag_count = list(agent_verdicts.values()).count("FLAG")
    risk_score = round(
        min((block_count * 0.25) + (flag_count * 0.1) + (avg_underrep / 200), 1.0), 2
    )
    gate_decision, gate_reasoning = determine_gate(risk_score, list(agent_verdicts.values()))

    # --- 7. Mitigations ---
    mitigations = []
    for group in at_risk_groups:
        if "rural" in group or "low_income" in group:
            mitigations.append(f"Oversample underrepresented group: {group}")
        else:
            mitigations.append(f"Apply stratified sampling for: {group}")
    for p in proxy_risks_found:
        mitigations.append(f"Remove or encode proxy feature '{p.feature}' — proxies for {p.proxy_for}")
    for flag in outcome_flags:
        mitigations.append("Investigate outcome disparity — consider reweighting or fairness constraints")

    charter_id = f"justicia-scan-{datetime.now().strftime('%Y%m%d')}-{str(uuid.uuid4())[:8]}"

    charter = Charter(
        charter_id=charter_id,
        objective=use_case,
        domain=domain,
        at_risk_groups=list(set(at_risk_groups)),
        collection_bias_flags=list(set(collection_bias_flags)),
        simulation_results={
            "underrepresented_groups": [g.model_dump() for g in underrepresented_groups],
            "proxy_risks": [p.model_dump() for p in proxy_risks_found],
            "source": "retrospective_dataset_scan"
        },
        agent_verdicts=agent_verdicts,
        unresolved_conflicts=unresolved_conflicts,
        risk_score=risk_score,
        mitigations=list(set(mitigations)),
        gate_decision=gate_decision,
        gate_reasoning=gate_reasoning,
        created_at=datetime.utcnow().isoformat()
    )

    charter_store[charter_id] = charter
    return charter
```

### 2. Register in `main.py`

Add these two lines in the correct places — do not change anything else:

```python
# At top with other imports:
from routes import dataset_scan

# With other app.include_router calls:
app.include_router(dataset_scan.router, prefix="/dataset")
```

### 3. Frontend — `frontend/app/upload/page.tsx`

New page. Single responsibility: CSV upload + column selection → calls `/dataset/scan` → redirects to `/charter`.

```typescript
"use client"
import { useState, useRef } from "react"
import { useRouter } from "next/navigation"
import { useJusticiaStore } from "@/lib/store"

export default function UploadPage() {
  const router = useRouter()
  const { setCharter } = useJusticiaStore()
  const fileRef = useRef<HTMLInputElement>(null)

  const [file, setFile] = useState<File | null>(null)
  const [headers, setHeaders] = useState<string[]>([])
  const [sensitiveColumns, setSensitiveColumns] = useState<string[]>([])
  const [labelColumn, setLabelColumn] = useState("")
  const [domain, setDomain] = useState("healthcare")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  // Parse CSV headers client-side on file select
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    setFile(f)
    const reader = new FileReader()
    reader.onload = (ev) => {
      const firstLine = (ev.target?.result as string).split("\n")[0]
      const cols = firstLine.split(",").map(c => c.trim().replace(/"/g, ""))
      setHeaders(cols)
    }
    reader.readAsText(f)
  }

  const toggleSensitive = (col: string) => {
    setSensitiveColumns(prev =>
      prev.includes(col) ? prev.filter(c => c !== col) : [...prev, col]
    )
  }

  const handleScan = async () => {
    if (!file || sensitiveColumns.length === 0 || !labelColumn) {
      setError("Select a file, at least one sensitive column, and the label column.")
      return
    }
    setLoading(true)
    setError("")

    const formData = new FormData()
    formData.append("file", file)
    formData.append("sensitive_columns", JSON.stringify(sensitiveColumns))
    formData.append("label_column", labelColumn)
    formData.append("domain", domain)

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/dataset/scan`,
        { method: "POST", body: formData }
      )
      if (!res.ok) throw new Error(await res.text())
      const charter = await res.json()
      setCharter(charter)
      router.push("/charter")
    } catch (e: any) {
      setError(e.message || "Scan failed")
    } finally {
      setLoading(false)
    }
  }

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)", padding: "80px 24px" }}>
      <div style={{ maxWidth: 640, margin: "0 auto" }}>

        {/* Header */}
        <p style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--muted)", marginBottom: 8 }}>
          ENTRY POINT B — RETROSPECTIVE SCAN
        </p>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 40, color: "var(--text)", marginBottom: 8, fontWeight: 400 }}>
          Already have a dataset?
        </h1>
        <p style={{ fontFamily: "var(--font-body)", color: "var(--muted)", marginBottom: 48, fontSize: 16 }}>
          Upload a CSV. Justicia scans for demographic underrepresentation, missing data bias, outcome disparity, and proxy features — then generates the same Bias Risk Charter.
        </p>

        {/* File Drop Zone */}
        <div
          onClick={() => fileRef.current?.click()}
          style={{
            border: `2px dashed ${file ? "var(--teal)" : "var(--border)"}`,
            borderRadius: 12,
            padding: "48px 32px",
            textAlign: "center",
            cursor: "pointer",
            marginBottom: 32,
            transition: "border-color 0.2s",
            background: file ? "rgba(46,196,182,0.04)" : "transparent"
          }}
        >
          <input
            ref={fileRef}
            type="file"
            accept=".csv"
            onChange={handleFileChange}
            style={{ display: "none" }}
          />
          <p style={{ fontFamily: "var(--font-mono)", fontSize: 13, color: file ? "var(--teal)" : "var(--muted)" }}>
            {file ? `✓ ${file.name}` : "Click to upload CSV"}
          </p>
          {!file && (
            <p style={{ fontFamily: "var(--font-body)", fontSize: 12, color: "var(--muted)", marginTop: 8 }}>
              .csv files only
            </p>
          )}
        </div>

        {/* Column Selection — only shown after file parsed */}
        {headers.length > 0 && (
          <>
            {/* Domain */}
            <div style={{ marginBottom: 32 }}>
              <label style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--muted)", display: "block", marginBottom: 12 }}>
                DOMAIN
              </label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {["healthcare", "hiring", "lending", "criminal_justice", "education"].map(d => (
                  <button
                    key={d}
                    onClick={() => setDomain(d)}
                    style={{
                      padding: "8px 16px",
                      borderRadius: 100,
                      border: `1px solid ${domain === d ? "var(--teal)" : "var(--border)"}`,
                      background: domain === d ? "rgba(46,196,182,0.1)" : "transparent",
                      color: domain === d ? "var(--teal)" : "var(--muted)",
                      fontFamily: "var(--font-body)",
                      fontSize: 13,
                      cursor: "pointer"
                    }}
                  >
                    {d.replace("_", " ")}
                  </button>
                ))}
              </div>
            </div>

            {/* Sensitive columns */}
            <div style={{ marginBottom: 32 }}>
              <label style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--muted)", display: "block", marginBottom: 4 }}>
                SENSITIVE ATTRIBUTES
              </label>
              <p style={{ fontFamily: "var(--font-body)", fontSize: 12, color: "var(--muted)", marginBottom: 12 }}>
                Select all columns representing demographic groups
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {headers.map(col => (
                  <button
                    key={col}
                    onClick={() => toggleSensitive(col)}
                    style={{
                      padding: "8px 16px",
                      borderRadius: 100,
                      border: `1px solid ${sensitiveColumns.includes(col) ? "var(--amber)" : "var(--border)"}`,
                      background: sensitiveColumns.includes(col) ? "rgba(255,159,28,0.1)" : "transparent",
                      color: sensitiveColumns.includes(col) ? "var(--amber)" : "var(--muted)",
                      fontFamily: "var(--font-body)",
                      fontSize: 13,
                      cursor: "pointer"
                    }}
                  >
                    {col}
                  </button>
                ))}
              </div>
            </div>

            {/* Label column */}
            <div style={{ marginBottom: 48 }}>
              <label style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--muted)", display: "block", marginBottom: 4 }}>
                OUTCOME / LABEL COLUMN
              </label>
              <p style={{ fontFamily: "var(--font-body)", fontSize: 12, color: "var(--muted)", marginBottom: 12 }}>
                The column your model would predict
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {headers.map(col => (
                  <button
                    key={col}
                    onClick={() => setLabelColumn(col)}
                    style={{
                      padding: "8px 16px",
                      borderRadius: 100,
                      border: `1px solid ${labelColumn === col ? "var(--teal)" : "var(--border)"}`,
                      background: labelColumn === col ? "rgba(46,196,182,0.1)" : "transparent",
                      color: labelColumn === col ? "var(--teal)" : "var(--muted)",
                      fontFamily: "var(--font-body)",
                      fontSize: 13,
                      cursor: "pointer"
                    }}
                  >
                    {col}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Error */}
        {error && (
          <p style={{ fontFamily: "var(--font-body)", color: "var(--red)", fontSize: 14, marginBottom: 16 }}>
            {error}
          </p>
        )}

        {/* Submit */}
        <button
          onClick={handleScan}
          disabled={loading || !file}
          style={{
            width: "100%",
            padding: "16px",
            borderRadius: 12,
            background: loading || !file ? "var(--border)" : "var(--text)",
            color: "var(--bg)",
            fontFamily: "var(--font-body)",
            fontWeight: 600,
            fontSize: 15,
            border: "none",
            cursor: loading || !file ? "not-allowed" : "pointer",
            transition: "background 0.2s"
          }}
        >
          {loading ? "Scanning..." : "Run Bias Scan →"}
        </button>

        <p style={{ fontFamily: "var(--font-body)", fontSize: 12, color: "var(--muted)", textAlign: "center", marginTop: 16 }}>
          Generates the same Bias Risk Charter as the pre-design audit.
        </p>
      </div>
    </main>
  )
}
```

### 4. Update `lib/api.ts`

Add this one function. Do not change existing functions:

```typescript
export async function scanDataset(formData: FormData) {
  const res = await fetch(`${BASE}/dataset/scan`, {
    method: "POST",
    body: formData   // no Content-Type header — browser sets multipart boundary
  })
  return res.json()
}
```

### 5. Update landing page `app/page.tsx`

Find the existing CTA button ("Start Audit" or equivalent). Add a second button next to it:

```tsx
{/* Existing button stays exactly as is */}
<button onClick={() => router.push('/audit')}>
  Start Pre-Design Audit
</button>

{/* Add this second button */}
<button onClick={() => router.push('/upload')}
  style={{ /* secondary/outlined style matching existing design */ }}>
  Scan Existing Dataset
</button>
```

Add a two-line descriptor under each button:
- Under "Start Pre-Design Audit": *"Before you collect data"*
- Under "Scan Existing Dataset": *"Already have a CSV?"*

---

## What NOT to do

- Do not refactor existing routes
- Do not change `schemas.py`
- Do not change `charter_service.py`
- Do not change `simulation_engine.py`
- Do not add new Pydantic models — reuse existing `Charter` schema as return type
- Do not add a new page for results — `/charter` page already handles Charter display
- Do not add `python-multipart` if it's already installed — check `requirements.txt` first; if missing, add it

---

## Verify before done

- [ ] `POST /dataset/scan` with a CSV file returns a valid `Charter` JSON with `charter_id`, `risk_score`, `gate_decision`
- [ ] The returned charter appears in `charter_store` and is retrievable via `GET /charter/{id}`
- [ ] `GET /charter/{id}/pdf` works for scan-generated charters
- [ ] Upload page renders, parses CSV headers, renders column selectors
- [ ] Submitting redirects to `/charter` with charter data in Zustand store
- [ ] Landing page shows both entry point buttons
- [ ] `POST /gate/check` works with scan-generated charter IDs