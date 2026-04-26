from fastapi import APIRouter
from models.schemas import SimulationRequest, SimulationResponse
from services.simulation_engine import run_monte_carlo

router = APIRouter()


@router.post("/run", response_model=SimulationResponse)
async def run_simulation(request: SimulationRequest):
    results = run_monte_carlo(
        sampling_plan=request.sampling_plan,
        domain=request.domain,
        sensitive_attributes=request.sensitive_attributes,
    )
    return SimulationResponse(audit_id=request.audit_id, **results)
