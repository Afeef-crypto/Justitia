from fastapi import APIRouter, UploadFile, File, Form
from typing import List
import pandas as pd
import numpy as np
import io, json
from models.schemas import Charter, GateDecision, GroupUnderrepresentation, ProxyRisk
from services.simulation_engine import DEMOGRAPHIC_BASELINES, PROXY_RISKS
from services.charter_service import determine_gate, generate_pdf
from routes.charter import charter_store
import uuid
from datetime import datetime

router = APIRouter()

REPRESENTATION_THRESHOLD = -25.0   # % below baseline = underrepresented
OUTCOME_DISPARITY_THRESHOLD = 0.15  # 15% gap in label rates = flagged
MISSING_BIAS_THRESHOLD = 0.10       # 10% more missing in a group = flagged

@router.post("/scan", response_model=Charter)
async def scan_dataset(
    file: UploadFile = File(...),
    sensitive_columns: str = Form(...),   # JSON array string: '["gender","income"]'
    label_column: str = Form(...),        # outcome column name
    domain: str = Form("healthcare"),     # default healthcare for demo
    use_case: str = Form("Retrospective dataset bias audit")
):
    # Parse inputs
    sensitive_cols = json.loads(sensitive_columns)
    contents = await file.read()
    df = pd.read_csv(io.BytesIO(contents))

    at_risk_groups = []
    collection_bias_flags = []
    underrepresented_groups = []
    proxy_risks_found = []
    agent_verdicts = {}
    unresolved_conflicts = []

    baselines = DEMOGRAPHIC_BASELINES.get(domain, DEMOGRAPHIC_BASELINES["healthcare"])

    # --- 1. Demographic representation check ---
    for col in sensitive_cols:
        if col not in df.columns:
            continue
        distribution = df[col].value_counts(normalize=True)
        for group, rate in distribution.items():
            group_key = str(group).lower().replace(" ", "_")
            # find closest baseline key
            baseline_match = next(
                (v for k, v in baselines.items() if group_key in k or k in group_key),
                None
            )
            if baseline_match:
                underrep_pct = round(((rate - baseline_match) / baseline_match) * 100, 1)
                underrepresented_groups.append(GroupUnderrepresentation(
                    group=f"{col}:{group}",
                    underrepresentation_pct=underrep_pct,
                    confidence=0.90
                ))
                if underrep_pct < REPRESENTATION_THRESHOLD:
                    at_risk_groups.append(f"{col}:{group}")
                    collection_bias_flags.append(f"underrepresentation_{col}_{group_key}")

    # --- 2. Missing value bias check ---
    for col in sensitive_cols:
        if col not in df.columns:
            continue
        missing_by_group = df.groupby(col).apply(lambda x: x.isnull().mean().mean())
        overall_missing = df.isnull().mean().mean()
        for group, missing_rate in missing_by_group.items():
            if missing_rate - overall_missing > MISSING_BIAS_THRESHOLD:
                flag = f"missing_data_bias_{col}_{str(group).lower()}"
                if flag not in collection_bias_flags:
                    collection_bias_flags.append(flag)
                if f"{col}:{group}" not in at_risk_groups:
                    at_risk_groups.append(f"{col}:{group}")

    # --- 3. Outcome/label disparity check ---
    outcome_flags = []
    if label_column and label_column in df.columns:
        for col in sensitive_cols:
            if col not in df.columns:
                continue
            try:
                outcome_by_group = df.groupby(col)[label_column].mean()
                overall_rate = df[label_column].mean()
                for group, rate in outcome_by_group.items():
                    disparity = abs(rate - overall_rate)
                    if disparity > OUTCOME_DISPARITY_THRESHOLD:
                        outcome_flags.append(f"outcome_disparity_{col}_{str(group).lower()}")
                        if f"{col}:{group}" not in at_risk_groups:
                            at_risk_groups.append(f"{col}:{group}")
            except Exception:
                pass  # non-numeric label column, skip

    collection_bias_flags.extend(outcome_flags)

    # --- 4. Proxy feature detection ---
    for feature in df.columns:
        feature_lower = feature.lower()
        for proxy_key, (proxy_for, correlation) in PROXY_RISKS.items():
            if proxy_key in feature_lower or feature_lower in proxy_key:
                proxy_risks_found.append(ProxyRisk(
                    feature=feature,
                    proxy_for=proxy_for,
                    correlation=correlation
                ))

    # --- 5. Canned agent verdicts based on findings ---
    n_flags = len(collection_bias_flags)
    avg_underrep = (
        sum(abs(g.underrepresentation_pct) for g in underrepresented_groups) / len(underrepresented_groups)
        if underrepresented_groups else 0
    )

    if n_flags >= 3 or avg_underrep > 30:
        agent_verdicts = {"regulator": "BLOCK", "data_scientist": "CONDITIONAL", "community": "BLOCK"}
        unresolved_conflicts = ["demographic_parity_vs_equalized_odds: regulator BLOCK vs data_scientist CONDITIONAL"]
    elif n_flags >= 1 or avg_underrep > 15:
        agent_verdicts = {"regulator": "CONDITIONAL", "data_scientist": "PASS", "community": "FLAG"}
        unresolved_conflicts = []
    else:
        agent_verdicts = {"regulator": "PASS", "data_scientist": "PASS", "community": "PASS"}
        unresolved_conflicts = []

    # --- 6. Risk score & gate ---
    block_count = list(agent_verdicts.values()).count("BLOCK")
    flag_count = list(agent_verdicts.values()).count("FLAG")
    risk_score = round(
        min((block_count * 0.25) + (flag_count * 0.1) + (avg_underrep / 200), 1.0), 2
    )
    gate_decision, gate_reasoning = determine_gate(risk_score, list(agent_verdicts.values()))

    # --- 7. Mitigations ---
    mitigations = []
    for group in at_risk_groups:
        if "rural" in group or "low_income" in group:
            mitigations.append(f"Oversample underrepresented group: {group}")
        else:
            mitigations.append(f"Apply stratified sampling for: {group}")
    for p in proxy_risks_found:
        mitigations.append(f"Remove or encode proxy feature '{p.feature}' — proxies for {p.proxy_for}")
    for flag in outcome_flags:
        mitigations.append("Investigate outcome disparity — consider reweighting or fairness constraints")

    charter_id = f"justicia-scan-{datetime.now().strftime('%Y%m%d')}-{str(uuid.uuid4())[:8]}"

    charter = Charter(
        charter_id=charter_id,
        objective=use_case,
        domain=domain,
        at_risk_groups=list(set(at_risk_groups)),
        collection_bias_flags=list(set(collection_bias_flags)),
        simulation_results={
            "underrepresented_groups": [g.model_dump() for g in underrepresented_groups],
            "proxy_risks": [p.model_dump() for p in proxy_risks_found],
            "source": "retrospective_dataset_scan"
        },
        agent_verdicts=agent_verdicts,
        unresolved_conflicts=unresolved_conflicts,
        risk_score=risk_score,
        mitigations=list(set(mitigations)),
        gate_decision=gate_decision,
        gate_reasoning=gate_reasoning,
        created_at=datetime.utcnow().isoformat()
    )

    charter_store[charter_id] = charter
    return charter
