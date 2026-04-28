# Justitia — Pre-Design Bias Prevention System

**Google Solutions Challenge 2026 · MJCET**  
*SDG 10 · SDG 16 · SDG 8 — Unbiased AI Decision Track*

---

## The Problem

Every bias detection tool in existence — IBM AI Fairness 360, Microsoft Fairlearn, Google's What-If Tool — shares the same critical flaw: **they run after the damage is already done.**

By the time any of these tools are invoked, a trained model already exists. And by the time a model exists, a dataset was collected. And by the time a dataset was collected, a hundred undocumented decisions had already introduced the most dangerous bias of all — the kind that is completely invisible to any scanner:

| Undocumented decision | Bias introduced |
|-----------------------|-----------------|
| Surveyed only employees who stayed 3+ years | Survivorship bias, never recorded |
| Used zip code as a feature | Racial proxy, nobody flagged it |
| Trained only on urban hospital data | Rural underrepresentation, undocumented |
| Labelled ground truth as "re-arrest", not "re-offending" | Systemic police bias baked into labels |

**Bias is a documentation problem before it is a data problem.** The intent, assumptions, and structural choices made at dataset design time — who to survey, what features to include, what "ground truth" even means — are where discrimination originates. No existing tool captures any of this.

---

## The Solution

Justitia is a **pre-design bias prevention and fairness arbitration system** that audits an AI dataset collection plan *before a single row of data is collected*.

It does four things that no existing tool does:

### 1 — Guided Audit (12-Question Form)
A structured questionnaire captures the complete intent of a dataset before collection begins: use-case, target population, sampling plan, data sources, planned features, ground truth definition, labeller description, exclusion criteria, sensitive attributes, and deployment context.

Domains supported: `healthcare`, `hiring`, `lending`, `criminal_justice`, `education`.

### 2 — Bias Simulation (Monte Carlo, 10,000 runs)
Instead of scanning an existing dataset, Justitia simulates what the sampling plan will produce demographically — before any data is collected.

The engine runs 10,000 Monte Carlo trials using real demographic baselines (India census data) and models how sampling choices (urban-only hospitals, private facilities) systematically exclude demographic groups:

- **Rural population** · **Low-income** · **Elderly (60+)** · **Women** · **Tribal** — each group's underrepresentation is quantified as a percentage with a confidence score.
- **Proxy risk detection** — features like `zip_code`, `hospital_name`, and `distance_from_hospital` are flagged as proxies for socioeconomic status, urban/rural status, and protected attributes, with empirical correlation scores.

Output: per-group `underrepresentation_pct`, `confidence`, `proxy_risks[]`, and an `overall_representation_score`.

### 3 — Multi-Agent Fairness Arbitration
Three AI agents evaluate the dataset plan from genuinely incompatible fairness perspectives, powered by Gemini 1.5 Flash:

| Agent | Fairness Definition | Perspective |
|-------|--------------------|-|
| **Regulator** | Demographic parity — equal outcome rates across all groups | EU AI Act / GDPR compliance officer. Zero tolerance for protected group disparities. |
| **Data Scientist** | Equalized odds — equal TPR/FPR across groups | Senior ML engineer. Accepts some imbalance if statistical validity is maintained. |
| **Community** | Individual fairness — similar people receive similar predictions | Advocate for rural, low-income, and elderly populations. Catches proxy harms technical metrics miss. |

Each agent issues an independent verdict: `PASS`, `BLOCK`, `FLAG`, or `CONDITIONAL`.  
The engine then performs pairwise conflict detection — a `BLOCK` vs `PASS` pair is a **hard conflict**; all other disagreements are **soft conflicts**. Conflicts are surfaced explicitly; they are never hidden or resolved away.

### 4 — Bias Risk Charter + Pipeline Gate
The charter is a machine-readable JSON document generated from the audit, simulation, and arbitration results. It travels with the dataset.

**Risk scoring formula:**
```
risk_score = (BLOCK_count × 0.25) + (FLAG_count × 0.10) + (avg_underrepresentation / 200)
```

**Gate thresholds:**
| Risk Score | BLOCKs | Decision |
|-----------|--------|----------|
| ≥ 0.70 or ≥ 2 BLOCKs | — | `BLOCK` — dataset creation halted |
| ≥ 0.40 or ≥ 1 BLOCK | — | `CONDITIONAL` — mitigations required |
| < 0.40 | 0 | `PASS` |

The charter includes:
- `at_risk_groups[]` — groups underrepresented by more than 20%
- `collection_bias_flags[]` — e.g. `urban_sampling_bias`, `survivorship_bias`
- `agent_verdicts{}` — one verdict per agent
- `unresolved_conflicts[]` — hard conflicts the organisation must own
- `mitigations[]` — specific, actionable remediation steps
- Downloadable **PDF** for human review

Applying all mitigations and re-running the gate check drops the risk score from `0.62 → 0.28` and flips the decision from `BLOCK → PASS`.

---

## Demo Scenario

Healthcare — predicting 30-day hospital readmission in Hyderabad, sampling from 5 urban private hospitals.

**Expected outputs (`DEMO_MODE=true`):**
- Rural population underrepresented: **~−60%** · Low-income: **~−45%**
- Regulator: **BLOCK** · Data Scientist: **CONDITIONAL** · Community: **BLOCK**
- Hard conflict detected: Regulator vs Data Scientist
- Risk score: **0.62** → Gate: **BLOCKED**
- After mitigations applied → risk score: **0.28** → Gate: **PASS**

---

## Why Existing Tools Don't Solve This

| Capability | IBM AIF360 | Fairlearn | What-If Tool | **Justitia** |
|-----------|:---:|:---:|:---:|:---:|
| Pre-design audit (before data collected) | ✗ | ✗ | ✗ | ✓ |
| Bias simulation before data exists | ✗ | ✗ | ✗ | ✓ |
| Multi-agent conflict arbitration | ✗ | ✗ | ✗ | ✓ |
| Pipeline enforcement gate | ✗ | ✗ | ✗ | ✓ |
| Machine-readable versioned charter | ✗ | ✗ | ✗ | ✓ |
| Non-technical user accessible | ✗ | ✗ | Partial | ✓ |
| Post-training model audit | ✓ | ✓ | ✓ | Partial |

---

## Stack

| Layer | Technology |
|-------|-----------|
| Backend | FastAPI · Python 3.11+ |
| Simulation | NumPy · SciPy · Monte Carlo (10,000 runs) |
| AI Agents | Gemini 1.5 Flash |
| PDF Export | ReportLab |
| Frontend | Next.js · React · TypeScript |
| State | Zustand (persisted) |
| Charts | Recharts |
| Fonts | Fraunces · Plus Jakarta Sans |

---

## Project Structure

```
justitia/
├── backend/
│   ├── main.py                       # FastAPI entry point
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── .env.example
│   ├── routes/
│   │   ├── audit.py                  # POST /audit/submit
│   │   ├── simulation.py             # POST /simulation/run
│   │   ├── arbitration.py            # POST /arbitration/run
│   │   ├── charter.py                # POST /charter/generate · GET /charter/{id}/pdf
│   │   └── gate.py                   # POST /gate/check
│   ├── services/
│   │   ├── gemini_service.py         # Gemini 1.5 Flash wrapper
│   │   ├── simulation_engine.py      # Monte Carlo engine + proxy risk detection
│   │   ├── arbitration_engine.py     # Three-agent arbitration + conflict detection
│   │   ├── arbitration_service.py    # Arbitration orchestration
│   │   └── charter_service.py        # Risk scoring · charter generation · PDF export
│   └── models/
│       └── schemas.py                # All Pydantic request/response models
│
└── frontend/
    ├── app/
    │   ├── layout.tsx                # Root layout
    │   ├── page.tsx                  # Landing page
    │   ├── audit/page.tsx            # 12-question audit form
    │   ├── simulation/page.tsx       # Monte Carlo simulation chart
    │   ├── arbitration/page.tsx      # Agent conflict graph
    │   ├── charter/page.tsx          # Charter viewer + PDF download
    │   └── gate/page.tsx             # Gate decision badge
    ├── components/
    │   ├── ProgressBar.tsx
    │   ├── QuestionnaireForm.tsx
    │   ├── SimulationChart.tsx
    │   ├── ConflictGraph.tsx
    │   ├── CharterViewer.tsx
    │   └── GateBadge.tsx
    └── lib/
        ├── store.ts                  # Zustand store (persisted)
        └── api.ts                    # Typed API client
```

---

## Setup

### Prerequisites

- Python 3.11+
- Node.js 20+
- A Gemini API key *(optional — set `DEMO_MODE=true` to run fully offline)*

---

### Backend

```bash
cd backend

pip install -r requirements.txt

cp .env.example .env
# Set GEMINI_API_KEY, or leave DEMO_MODE=true for offline use

uvicorn main:app --reload --port 8000
```

API: `http://localhost:8000` · Docs: `http://localhost:8000/docs`

---

### Frontend

```bash
cd frontend

npm install

echo "NEXT_PUBLIC_API_URL=http://localhost:8000" > .env.local

npm run dev
```

App: `http://localhost:3000`

---

### DEMO_MODE (no API key required)

Set `DEMO_MODE=true` in `backend/.env` (already the default).

In demo mode:
- Gemini is **not** called — agent verdicts and risk patterns are hardcoded to the healthcare scenario
- The Monte Carlo simulation engine still runs in full (10,000 iterations, real math)
- No API costs, no network dependency

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/audit/submit` | Submit a 12-field audit; returns domain risk patterns and initial flags |
| `POST` | `/simulation/run` | Run Monte Carlo simulation; returns per-group underrepresentation + proxy risks |
| `POST` | `/arbitration/run` | Run 3-agent arbitration; returns verdicts, conflicts, tension level |
| `POST` | `/charter/generate` | Generate a bias risk charter (JSON + risk score + gate decision) |
| `GET`  | `/charter/{id}` | Fetch a stored charter by ID |
| `GET`  | `/charter/{id}/pdf` | Download the charter as a PDF |
| `POST` | `/gate/check` | Check whether the dataset plan can proceed |

> Send `"mitigations_applied": true` in the gate check body to simulate full mitigation (returns `PASS`, risk score `0.28`).

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description | Default |
|----------|-------------|---------|
| `GEMINI_API_KEY` | Gemini API key | — |
| `DEMO_MODE` | Use hardcoded responses, skip Gemini | `true` |

### Frontend (`frontend/.env.local`)

| Variable | Description | Default |
|----------|-------------|---------|
| `NEXT_PUBLIC_API_URL` | Backend base URL | `http://localhost:8000` |

---

## Docker

```bash
cd backend
docker build -t justitia-api .
docker run -p 8000:8000 --env-file .env justitia-api
```

---

## Deployment

**Backend → Cloud Run**
```bash
gcloud run deploy justitia-api --source backend/ --region us-central1
```

**Frontend → Vercel**  
Connect the repo and set `NEXT_PUBLIC_API_URL` to your Cloud Run URL.

---

*Built for Google Solutions Challenge 2026 · CloveCI · MJCET, Hyderabad*
