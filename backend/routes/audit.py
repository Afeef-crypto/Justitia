from fastapi import APIRouter
from models.schemas import AuditSubmission, AuditResponse
from services.gemini_service import get_risk_patterns
import uuid

router = APIRouter()


@router.post("/submit", response_model=AuditResponse)
async def submit_audit(submission: AuditSubmission):
    audit_id = str(uuid.uuid4())[:12]
    risk_patterns = await get_risk_patterns(submission)

    initial_flags = []
    if submission.historical_data_used:
        initial_flags.append("historical_bias_risk")
    if "zip_code" in submission.features_planned or "location" in submission.features_planned:
        initial_flags.append("proxy_feature_detected")
    if "urban" in submission.sampling_plan.lower():
        initial_flags.append("urban_sampling_bias")
    if submission.exclusion_criteria:
        initial_flags.append("exclusion_criteria_present")

    return AuditResponse(
        audit_id=audit_id,
        domain=submission.domain,
        risk_patterns=risk_patterns,
        initial_flags=initial_flags,
        use_case_profile=submission.model_dump(),
    )
