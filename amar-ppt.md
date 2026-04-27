Justitia — AI Bias Prevention Platform
What It Does
Justitia is a pre-collection audit platform for AI datasets. Before a team collects a single row of real data, Justitia runs their proposed data collection plan through a structured pipeline to detect demographic bias, proxy risks, and fairness violations — and either clears the plan to proceed or blocks it until it's fixed.

The core idea: catching bias before data collection is orders of magnitude cheaper than discovering it after a model is deployed. Justitia is the gate that sits between "we want to build an AI system" and "we are collecting the data to build it."

The Pipeline
Step 1 — Audit Questionnaire
The data team describes their intent: what AI system they're building, who it affects, how they plan to collect data, which features they'll use, and who will do the labeling. Justitia accepts free-text descriptions alongside structured inputs.

Step 2 — Geography-Grounded Simulation
Justitia fetches real demographic baselines for the target geography — census distributions, WHO health statistics, income distributions — and runs a Monte Carlo simulation against the proposed sampling plan. The output tells you exactly which groups would be underrepresented and by how much, and which features (like zip code or hospital name) secretly stand in for protected attributes.

Supported data groundings: census data, WHO statistics, World Bank poverty indicators. Accepts any geography — country, region, city, or custom description. Supports domains including healthcare, hiring, lending, criminal justice, and education.

Step 3 — Multi-Agent Arbitration
Three AI agents evaluate the plan from irreconcilable perspectives simultaneously:

The Regulator applies EU AI Act and GDPR standards — zero tolerance for demographic parity violations
The Data Scientist evaluates statistical validity and model performance — accepts some imbalance if the model holds
The Community Advocate asks who gets hurt in the real world — catches proxy harms that technical metrics miss
When agents disagree, Justitia surfaces the conflict explicitly rather than averaging it away. A BLOCK from the Regulator and a PASS from the Data Scientist is a hard conflict — that tension is part of the output.

Step 4 — Bias Risk Charter
A structured document is generated containing: the overall risk score (0.0–1.0), the gate decision (PASS / CONDITIONAL / BLOCK), the at-risk demographic groups, every specific flag raised, unresolved agent conflicts, and a prioritized mitigation checklist tailored to the specific audit.

The charter is exportable as PDF and serves as a formal audit record — suitable for IRB review, legal sign-off, or organizational governance.

Step 5 — Pipeline Gate
The gate enforces the decision. A BLOCK means data collection cannot proceed. A CONDITIONAL means specific mitigations must be addressed and the plan re-submitted. A PASS clears the team to begin collection with a documented audit trail.

Supporting Features
Dataset Scanner — Upload an existing CSV and Justitia scans it for demographic imbalances, proxy features, and collection bias flags without requiring a full audit questionnaire. Useful for auditing datasets already in hand.

Justitia AI Sidebar — A context-aware AI assistant embedded throughout the platform that explains what's happening in the audit at every step. Aware of the actual simulation numbers, agent verdicts, risk scores, and gate decisions from the current session — not generic explanations.

Geography Quick-Fetch — One-click demographic grounding for 16+ common target geographies (rural India, sub-Saharan Africa, Appalachian US, etc.), with free-text input for any region. Fetched data also pre-fills the audit questionnaire with realistic defaults for that region and domain.

Who It's For
Data teams at hospitals, NGOs, and tech companies building AI systems that affect people
AI governance and compliance teams that need an auditable record before model training begins
Researchers and hackathon participants stress-testing dataset plans before IRB submission
Stack
Backend: Python / FastAPI — AI via OpenRouter (Nemotron Super 120B) with Google Gemini as fallback

Frontend: Next.js / React — deployed on Vercel

AI: Multi-model with automatic fallback — works without any API key in demo mode

Deployment: Backend on Google Cloud Run, frontend on Vercel