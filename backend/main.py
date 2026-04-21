from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from models.schemas import AuditQuestionnaire, BiasRiskCharter, AgentVerdict
from services.gemini_service import GeminiService
from services.simulation_engine import SimulationEngine
from services.arbitration_service import ArbitrationService
import uuid

app = FastAPI(title="FairLens API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

gemini = GeminiService()
simulator = SimulationEngine()
arbitrator = ArbitrationService()

@app.post("/audit/submit", response_model=BiasRiskCharter)
async def submit_audit(audit: AuditQuestionnaire):
    # 1. Map domain risks
    # domain_risks = await gemini.map_domain_risks(audit.use_case, audit.domain)
    # Mocking for now to avoid API calls during setup
    domain_risks = {"patterns": ["survivorship bias"], "at_risk_groups": ["rural"], "proxies": ["zip code"]}
    
    # 2. Run simulation
    sim_results = simulator.run_monte_carlo(audit.sampling_plan)
    
    # 3. Arbitrate
    verdicts = await arbitrator.arbitrate(sim_results, domain_risks)
    
    # 4. Calculate risk score
    block_count = sum(1 for v in verdicts if v.verdict == "BLOCK")
    risk_score = (block_count / len(verdicts)) if verdicts else 0
    
    # 5. Generate Charter
    charter = BiasRiskCharter(
        charter_id=str(uuid.uuid4()),
        objective=audit.use_case,
        domain=audit.domain,
        at_risk_groups=domain_risks["at_risk_groups"],
        collection_bias_flags=domain_risks["patterns"],
        simulation_results=sim_results,
        agent_verdicts={v.agent_id: v for v in verdicts},
        unresolved_conflicts=["demographic_parity_vs_equalized_odds"] if block_count > 0 else [],
        risk_score=risk_score,
        mitigations=["stratified sampling", "remove proxy features"],
        gate_decision="BLOCK" if risk_score > 0.5 else "PASS"
    )
    
    return charter

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
