# Justitia
### Pre-Design Bias Prevention & Fairness Arbitration System
**Google Solutions Challenge 2026 · Unbiased AI Decision Track**

Justitia is an infrastructure-first approach to AI fairness. Instead of auditing models after they are trained, Justitia audits the **intent** and **dataset design** before a single row of data is collected.

## 🗺️ Project Roadmap & Progress

### ✅ Phase 1: Foundation & Setup (COMPLETED)
- [x] **FastAPI Backend**: Modular structure with venv isolation.
- [x] **Next.js Frontend**: Initialized with Tailwind CSS and premium "Cyber-Legalist" design.
- [x] **Core Schemas**: Defined `charter.json` and audit questionnaire models.

### 🚧 Phase 2: Guided Audit & Risk Mapping (IN PROGRESS)
- [ ] **Audit UI**: 12-question interactive multi-step form.
- [ ] **Gemini Risk Mapping**: Use-case analysis via Gemini 1.5 Flash.
- [x] **Simulation Engine Core**: Monte Carlo logic for demographic modeling.

### ⏳ Phase 3: Multi-Agent Arbitration (PENDING)
- [x] **Agent Logic**: Implemented Regulator, Scientist, and Community agent personas.
- [ ] **Arbitration UI**: Interactive Conflict Graph visualization.
- [x] **Charter Generation**: PDF and JSON report generation service.

### ⏳ Phase 4: Pipeline Gate & Deployment (PENDING)
- [ ] **CI/CD Gatekeeper**: GitHub Action webhook for automated dataset blocking.
- [ ] **Cloud Deployment**: Deployment to Google Cloud Run and Vertex AI.
- [ ] **Live Grounding**: Connecting simulations to real population data via Gemini Search.

## 🛠️ Tech Stack
- **Backend**: FastAPI, NumPy, SciPy, ReportLab.
- **Frontend**: Next.js, Tailwind CSS, Framer Motion, Recharts.
- **LLM**: Gemini 1.5 Flash (Vertex AI).
- **Enforcement**: GitHub Actions Webhooks.

## 🚦 Getting Started
### Backend
1. `cd backend`
2. `.\venv\Scripts\activate`
3. `pip install -r requirements.txt`
4. `python main.py`

### Frontend
1. `cd frontend`
2. `npm install`
3. `npm run dev`
