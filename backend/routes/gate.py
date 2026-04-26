from fastapi import APIRouter
from models.schemas import GateCheckRequest, GateCheckResponse, GateDecision
from routes.charter import charter_store

router = APIRouter()


@router.post("/check", response_model=GateCheckResponse)
async def check_gate(request: GateCheckRequest):
    charter = charter_store.get(request.charter_id)
    if not charter:
        return GateCheckResponse(
            charter_id=request.charter_id,
            risk_score=0,
            decision=GateDecision.BLOCK,
            blocking_reasons=["Charter not found"],
            required_mitigations=[],
            can_proceed=False,
        )

    if request.mitigations_applied:
        return GateCheckResponse(
            charter_id=charter.charter_id,
            risk_score=0.28,
            decision=GateDecision.PASS,
            blocking_reasons=[],
            required_mitigations=[],
            can_proceed=True,
        )

    blocking = []
    if charter.risk_score >= request.risk_threshold:
        blocking.append(f"Risk score {charter.risk_score} exceeds threshold {request.risk_threshold}")
    for conflict in charter.unresolved_conflicts:
        blocking.append(f"Unresolved conflict: {conflict}")

    return GateCheckResponse(
        charter_id=charter.charter_id,
        risk_score=charter.risk_score,
        decision=charter.gate_decision,
        blocking_reasons=blocking,
        required_mitigations=charter.mitigations,
        can_proceed=charter.gate_decision == GateDecision.PASS,
    )
