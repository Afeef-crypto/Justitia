from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from models.schemas import CharterRequest, Charter
from services.charter_service import generate_charter, generate_pdf
import tempfile
import os

router = APIRouter()
charter_store: dict[str, Charter] = {}


@router.post("/generate", response_model=Charter)
async def create_charter(request: CharterRequest):
    charter = generate_charter(
        audit_data=request.audit_data.model_dump(),
        simulation_data=request.simulation_results.model_dump(),
        arbitration_data=request.arbitration_results.model_dump(),
    )
    charter_store[charter.charter_id] = charter
    return charter


@router.get("/{charter_id}", response_model=Charter)
async def get_charter(charter_id: str):
    charter = charter_store.get(charter_id)
    if not charter:
        raise HTTPException(status_code=404, detail="Charter not found")
    return charter


@router.get("/{charter_id}/pdf")
async def download_charter_pdf(charter_id: str):
    charter = charter_store.get(charter_id)
    if not charter:
        raise HTTPException(status_code=404, detail="Charter not found")
    tmp = tempfile.NamedTemporaryFile(suffix=".pdf", delete=False)
    tmp.close()
    generate_pdf(charter, tmp.name)
    return FileResponse(
        tmp.name,
        media_type="application/pdf",
        filename=f"{charter_id}.pdf",
    )
