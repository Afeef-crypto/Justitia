from fastapi import APIRouter
from pydantic import BaseModel
from typing import List, Optional
import httpx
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

class FormSuggestions(BaseModel):
    use_case: str
    target_population: str
    sampling_plan: str
    data_sources: List[str]
    features_planned: List[str]
    ground_truth_definition: str
    labeler_description: str
    exclusion_criteria: str
    historical_data_used: bool
    sensitive_attributes: List[str]
    deployment_context: str

class DataFetchResponse(BaseModel):
    geography: str
    domain: str
    groups: List[DemographicGroup]
    raw_summary: str
    grounded: bool
    form_suggestions: Optional[FormSuggestions] = None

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

PROMPT_TEMPLATE = """You are a demographic data researcher and AI bias auditor.

Geography: {geography}
Domain: {domain}

Return ONLY valid JSON (no markdown, no explanation):
{{
  "raw_summary": "2-3 sentence summary of demographics, citing real sources and years",
  "groups": [
    {{"group": "snake_case_name", "population_share": 0.XX, "source_note": "source + year"}},
    ...
  ],
  "form_suggestions": {{
    "use_case": "realistic AI use case for this domain and geography (1 sentence)",
    "target_population": "who would be affected — be specific to the geography",
    "sampling_plan": "realistic data collection plan describing where data would come from in this geography",
    "data_sources": ["2-4 relevant source types from: EHR records, discharge summaries, lab reports, claims data, social determinants, survey data"],
    "features_planned": ["4-6 relevant features from: age, gender, diagnosis_code, zip_code, hospital_name, insurance_type, distance_from_hospital, income, race_ethnicity, prior_admissions"],
    "ground_truth_definition": "realistic outcome label definition for this use case",
    "labeler_description": "who would label or verify the ground truth in this context",
    "exclusion_criteria": "realistic exclusion criteria for this population",
    "historical_data_used": true,
    "sensitive_attributes": ["3-5 relevant attributes from: age, gender, race_ethnicity, income_bracket, rural_urban, disability_status, religion"],
    "deployment_context": "realistic deployment scenario for this geography and domain"
  }}
}}

For groups: include 4-6 most bias-relevant demographic groups.
For healthcare: rural/urban, income, elderly, gender, minorities.
For hiring: workforce gender, age 50+, rural, ethnic minorities.
Use real census/WHO/World Bank statistics. Population shares as decimals 0-1."""


async def _call_openrouter(prompt: str) -> dict:
    async with httpx.AsyncClient(timeout=30) as client:
        res = await client.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {os.getenv('OPENROUTER_API_KEY')}",
                "Content-Type": "application/json",
            },
            json={
                "model": "nvidia/nemotron-3-super-120b-a12b:free",
                "messages": [{"role": "user", "content": prompt}],
            }
        )
    res.raise_for_status()
    text = res.json()["choices"][0]["message"]["content"]
    return json.loads(re.sub(r'```json|```', '', text.strip()).strip())


async def _call_gemini(prompt: str) -> dict:
    genai.configure(api_key=os.getenv("GEMINI_API_KEY"))
    model = genai.GenerativeModel("gemini-2.0-flash")
    response = model.generate_content(prompt)
    text = re.sub(r'```json|```', '', response.text.strip()).strip()
    return json.loads(text)


@router.post("/fetch", response_model=DataFetchResponse)
async def fetch_domain_data(request: DataFetchRequest):
    prompt = PROMPT_TEMPLATE.format(geography=request.geography, domain=request.domain)

    data = None

    if os.getenv("OPENROUTER_API_KEY"):
        try:
            data = await _call_openrouter(prompt)
        except Exception as e:
            print(f"[data_fetch] OpenRouter failed: {e}")

    if data is None and os.getenv("GEMINI_API_KEY"):
        try:
            data = await _call_gemini(prompt)
        except Exception as e:
            print(f"[data_fetch] Gemini failed: {e}")

    if data:
        suggestions = None
        if "form_suggestions" in data:
            try:
                suggestions = FormSuggestions(**data["form_suggestions"])
            except Exception as e:
                print(f"[data_fetch] form_suggestions parse failed: {e}")

        return DataFetchResponse(
            geography=request.geography,
            domain=request.domain,
            groups=[DemographicGroup(**g) for g in data["groups"]],
            raw_summary=data["raw_summary"],
            grounded=True,
            form_suggestions=suggestions
        )

    fallback = FALLBACK_BASELINES.get(request.domain, FALLBACK_BASELINES["healthcare"])
    return DataFetchResponse(
        geography=request.geography,
        domain=request.domain,
        groups=[DemographicGroup(**g) for g in fallback],
        raw_summary="Could not fetch live data. Using standard demographic estimates.",
        grounded=False
    )
