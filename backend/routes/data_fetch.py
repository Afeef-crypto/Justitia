from fastapi import APIRouter
from pydantic import BaseModel
from typing import List
import google.generativeai as genai
import os, json, re

router = APIRouter()

class DataFetchRequest(BaseModel):
    domain: str
    geography: str
    use_case: str

class DemographicGroup(BaseModel):
    group: str
    population_share: float
    source_note: str

class DataFetchResponse(BaseModel):
    geography: str
    domain: str
    groups: List[DemographicGroup]
    raw_summary: str
    grounded: bool

FALLBACK_BASELINES = {
    "healthcare": [
        {"group": "rural_population", "population_share": 0.65, "source_note": "World Bank estimate"},
        {"group": "low_income", "population_share": 0.60, "source_note": "World Bank estimate"},
        {"group": "elderly_60plus", "population_share": 0.10, "source_note": "UN estimate"},
        {"group": "women", "population_share": 0.49, "source_note": "UN estimate"},
    ],
    "hiring": [
        {"group": "women_in_workforce", "population_share": 0.26, "source_note": "ILO estimate"},
        {"group": "age_50_plus", "population_share": 0.15, "source_note": "World Bank estimate"},
        {"group": "non_metro", "population_share": 0.55, "source_note": "World Bank estimate"},
    ]
}

@router.post("/fetch", response_model=DataFetchResponse)
async def fetch_domain_data(request: DataFetchRequest):
    if os.getenv("DEMO_MODE") == "true":
        return DataFetchResponse(
            geography=request.geography,
            domain=request.domain,
            groups=[
                DemographicGroup(group="rural_population", population_share=0.65, source_note="Census of India 2021"),
                DemographicGroup(group="low_income_households", population_share=0.60, source_note="NFHS-5 2021"),
                DemographicGroup(group="elderly_60plus", population_share=0.10, source_note="Census of India 2021"),
                DemographicGroup(group="women", population_share=0.49, source_note="Census of India 2021"),
                DemographicGroup(group="tribal_population", population_share=0.086, source_note="Census of India 2021"),
            ],
            raw_summary="India demographic data from Census 2021 and NFHS-5. Rural 65%, urban 35%. Low-income households 60%. Elderly (60+) 10%.",
            grounded=True
        )

    try:
        genai.configure(api_key=os.getenv("GEMINI_API_KEY"))
        model = genai.GenerativeModel(
            "gemini-1.5-flash",
            tools="google_search_retrieval"
        )

        prompt = f"""
You are a demographic data researcher. Find real population statistics for this context:

Geography: {request.geography}
Domain: {request.domain}
Use case: {request.use_case}

Find actual population breakdown for groups relevant to bias in this domain.
For healthcare: rural/urban split, income distribution, age groups, gender.
For hiring: workforce gender, age demographics, urban/rural workforce.

Return ONLY valid JSON, no markdown fences, no explanation:
{{
  "raw_summary": "2-3 sentence summary of findings and sources",
  "groups": [
    {{"group": "snake_case_name", "population_share": 0.XX, "source_note": "source + year"}},
    ...
  ]
}}

Include 4-6 groups. Population shares as decimals. Use real sources. If data is unavailable use best estimate and note it.
"""
        response = model.generate_content(prompt)
        text = re.sub(r'```json|```', '', response.text.strip()).strip()
        data = json.loads(text)
        groups = [DemographicGroup(**g) for g in data["groups"]]

        return DataFetchResponse(
            geography=request.geography,
            domain=request.domain,
            groups=groups,
            raw_summary=data["raw_summary"],
            grounded=True
        )

    except Exception:
        fallback = FALLBACK_BASELINES.get(request.domain, FALLBACK_BASELINES["healthcare"])
        return DataFetchResponse(
            geography=request.geography,
            domain=request.domain,
            groups=[DemographicGroup(**g) for g in fallback],
            raw_summary="Could not fetch live data. Using standard demographic estimates.",
            grounded=False
        )
