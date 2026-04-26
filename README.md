# Justitia — Pre-Design Bias Prevention System

**Google Solutions Challenge 2026 · MJCET**

Justitia audits AI dataset collection plans *before a single row of data is collected* — surfacing demographic underrepresentation, proxy feature risks, and irreconcilable fairness conflicts at design time.

Unlike AIF360 or Fairlearn which require a trained model, Justitia acts at the **design stage**.

---

## What It Does

| Step | What happens |
|------|-------------|
| **1 — Audit** | 12-question form capturing use-case, sampling plan, features, ground truth |
| **2 — Simulation** | Monte Carlo engine (10,000 runs) models demographic underrepresentation before any data exists |
| **3 — Arbitration** | Three AI agents (Regulator / Data Scientist / Community) evaluate the plan from incompatible fairness perspectives; conflicts are surfaced explicitly |
| **4 — Charter** | Machine-readable JSON + downloadable PDF documenting all findings |
| **5 — Gate** | PASS / BLOCK / CONDITIONAL decision with a required mitigation checklist |

---

## Demo Scenario

Healthcare — predicting 30-day hospital readmission in Hyderabad.

**Expected outputs (DEMO_MODE):**
- Rural population underrepresented: **~−60%**
- Regulator: **BLOCK** · Data Scientist: **CONDITIONAL** · Community: **BLOCK**
- Risk score: **0.62** → Gate: **BLOCKED**
- After applying mitigations → risk score: **0.28** → Gate: **PASS**

---

## Stack

| Layer | Tech |
|-------|------|
| Backend | FastAPI · Python 3.11+ |
| Simulation | NumPy · SciPy · Monte Carlo |
| AI agents | Gemini 1.5 Flash (or DEMO_MODE for offline) |
| PDF export | ReportLab |
| Frontend | Next.js 16 · React 19 · TypeScript |
| State | Zustand |
| Charts | Recharts |
| Fonts | Fraunces · Plus Jakarta Sans |

---

## Project Structure

```
justitia/
├── backend/
│   ├── main.py                   # FastAPI entry point
│   ├── routes/
│   │   ├── audit.py              # POST /audit/submit
│   │   ├── simulation.py         # POST /simulation/run
│   │   ├── arbitration.py        # POST /arbitration/run
│   │   ├── charter.py            # POST /charter/generate · GET /charter/{id}/pdf
│   │   └── gate.py               # POST /gate/check
│   ├── services/
│   │   ├── gemini_service.py     # Gemini 1.5 Flash wrapper
│   │   ├── simulation_engine.py  # Monte Carlo engine
│   │   ├── arbitration_engine.py # Multi-agent logic
│   │   └── charter_service.py    # Charter generation + PDF
│   ├── models/
│   │   └── schemas.py            # All Pydantic models
│   ├── requirements.txt
│   └── .env.example
│
└── frontend/
    ├── app/
    │   ├── layout.tsx            # Root layout (fonts, progress bar)
    │   ├── page.tsx              # Landing page
    │   ├── audit/page.tsx        # 12-question audit form
    │   ├── simulation/page.tsx   # Simulation chart
    │   ├── arbitration/page.tsx  # Agent conflict graph
    │   ├── charter/page.tsx      # Charter viewer + downloads
    │   └── gate/page.tsx         # Gate decision badge
    ├── components/
    │   ├── ProgressBar.tsx
    │   ├── QuestionnaireForm.tsx
    │   ├── SimulationChart.tsx
    │   ├── ConflictGraph.tsx
    │   ├── CharterViewer.tsx
    │   └── GateBadge.tsx
    └── lib/
        ├── store.ts              # Zustand store (persisted)
        └── api.ts                # API client
```

---

## Setup

### Prerequisites

- Python 3.11+
- Node.js 20+
- A Gemini API key (optional — set `DEMO_MODE=true` to skip)

---

### Backend

```bash
cd backend

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env — set GEMINI_API_KEY if you have one, or leave DEMO_MODE=true

# Start the server
uvicorn main:app --reload --port 8000
```

The API will be available at `http://localhost:8000`.  
Interactive docs: `http://localhost:8000/docs`

---

### Frontend

```bash
cd frontend

# Install dependencies
npm install

# Configure environment
echo "NEXT_PUBLIC_API_URL=http://localhost:8000" > .env.local

# Start the dev server
npm run dev
```

The app will be available at `http://localhost:3000`.

---

### DEMO_MODE (no API key required)

Set `DEMO_MODE=true` in `backend/.env` (already the default).

In demo mode:
- Gemini is not called — all agent verdicts and risk patterns are hardcoded
- Simulation still runs the full Monte Carlo engine
- No API costs, no network dependency

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/audit/submit` | Submit a 12-field audit and get risk patterns |
| `POST` | `/simulation/run` | Run Monte Carlo simulation on the sampling plan |
| `POST` | `/arbitration/run` | Run 3-agent fairness arbitration |
| `POST` | `/charter/generate` | Generate a bias risk charter |
| `GET`  | `/charter/{id}` | Fetch a stored charter by ID |
| `GET`  | `/charter/{id}/pdf` | Download the charter as a PDF |
| `POST` | `/gate/check` | Check whether the dataset plan can proceed |

Send `"mitigations_applied": true` in the gate check body to simulate applying all mitigations (returns PASS with risk score 0.28).

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description | Default |
|----------|-------------|---------|
| `GEMINI_API_KEY` | Gemini API key | — |
| `DEMO_MODE` | Skip Gemini calls, use canned responses | `true` |

### Frontend (`frontend/.env.local`)

| Variable | Description | Default |
|----------|-------------|---------|
| `NEXT_PUBLIC_API_URL` | Backend base URL | `http://localhost:8000` |

---

## Deployment

**Backend → Cloud Run**
```bash
gcloud run deploy justitia-api --source backend/ --region us-central1
```

**Frontend → Vercel**  
Connect the repo and set `NEXT_PUBLIC_API_URL` to your Cloud Run URL.

---

*Built for Google Solutions Challenge 2026*
