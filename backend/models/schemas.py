from pydantic import BaseModel, Field
from typing import List, Dict, Optional, Any

class SimulationResult(BaseModel):
    rural_underrep: float
    gender_gap: float
    at_risk_groups_impact: Dict[str, float]

class AgentVerdict(BaseModel):
    agent_id: str
    perspective: str
    verdict: str # PASS, BLOCK, FLAG
    reasoning: str
    fairness_definition: str

class BiasRiskCharter(BaseModel):
    charter_id: str
    objective: str
    domain: str
    at_risk_groups: List[str]
    collection_bias_flags: List[str]
    simulation_results: Optional[Dict[str, Any]] = None
    agent_verdicts: Dict[str, AgentVerdict]
    unresolved_conflicts: List[str]
    risk_score: float
    mitigations: List[str]
    gate_decision: str

class AuditQuestionnaire(BaseModel):
    use_case: str
    domain: str
    target_population: str
    sampling_plan: str
    data_sources: List[str]
    features: List[str]
    ground_truth_definition: str
