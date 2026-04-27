import asyncio
from fastapi import APIRouter
from models.schemas import ArbitrationRequest, ArbitrationResponse
from services.arbitration_engine import run_agent, detect_conflicts

router = APIRouter()


@router.post("/run", response_model=ArbitrationResponse)
async def run_arbitration(request: ArbitrationRequest):
    agents = ["regulator", "data_scientist", "community"]
    results = await asyncio.gather(*[
        run_agent(a, request.use_case_profile, request.simulation_results.model_dump())
        for a in agents
    ])
    conflicts = detect_conflicts(list(results))

    unresolved = [c.description for c in conflicts if c.conflict_type == "hard_conflict"]
    tension = "high" if unresolved else "medium" if conflicts else "low"

    return ArbitrationResponse(
        audit_id=request.audit_id,
        agent_results=list(results),
        conflicts=conflicts,
        unresolved_conflicts=unresolved,
        overall_tension_level=tension,
    )
