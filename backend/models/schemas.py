from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from enum import Enum


class Domain(str, Enum):
    healthcare = "healthcare"
    hiring = "hiring"
    lending = "lending"
    criminal_justice = "criminal_justice"
    education = "education"


class GateDecision(str, Enum):
    PASS = "PASS"
    BLOCK = "BLOCK"
    CONDITIONAL = "CONDITIONAL"


class AgentVerdict(str, Enum):
    PASS = "PASS"
    BLOCK = "BLOCK"
    FLAG = "FLAG"
    CONDITIONAL = "CONDITIONAL"


# --- Audit ---
class AuditSubmission(BaseModel):
    use_case: str
    domain: Domain
    target_population: str
    sampling_plan: str
    data_sources: List[str]
    features_planned: List[str]
    ground_truth_definition: str
    labeler_description: str
    exclusion_criteria: Optional[str] = None
    historical_data_used: bool
    sensitive_attributes: List[str]
    deployment_context: str


class AuditResponse(BaseModel):
    audit_id: str
    domain: Domain
    risk_patterns: List[str]
    initial_flags: List[str]
    use_case_profile: Dict[str, Any]


# --- Simulation ---
class SimulationRequest(BaseModel):
    audit_id: str
    sampling_plan: str
    domain: Domain
    sensitive_attributes: List[str]
    fetched_groups: Optional[List[Dict[str, Any]]] = None


class GroupUnderrepresentation(BaseModel):
    group: str
    underrepresentation_pct: float
    confidence: float


class ProxyRisk(BaseModel):
    feature: str
    proxy_for: str
    correlation: float


class SimulationResponse(BaseModel):
    audit_id: str
    underrepresented_groups: List[GroupUnderrepresentation]
    proxy_risks: List[ProxyRisk]
    overall_representation_score: float
    simulation_confidence: float
    n_simulations: int


# --- Arbitration ---
class ArbitrationRequest(BaseModel):
    audit_id: str
    simulation_results: SimulationResponse
    use_case_profile: Dict[str, Any]


class AgentResult(BaseModel):
    agent: str
    verdict: AgentVerdict
    fairness_definition: str
    reasoning: str
    specific_flags: List[str]


class ConflictItem(BaseModel):
    agent_a: str
    agent_b: str
    conflict_type: str
    description: str


class ArbitrationResponse(BaseModel):
    audit_id: str
    agent_results: List[AgentResult]
    conflicts: List[ConflictItem]
    unresolved_conflicts: List[str]
    overall_tension_level: str


# --- Charter ---
class CharterRequest(BaseModel):
    audit_id: str
    audit_data: AuditSubmission
    simulation_results: SimulationResponse
    arbitration_results: ArbitrationResponse


class Charter(BaseModel):
    charter_id: str
    objective: str
    domain: str
    at_risk_groups: List[str]
    collection_bias_flags: List[str]
    simulation_results: Dict[str, Any]
    agent_verdicts: Dict[str, str]
    unresolved_conflicts: List[str]
    risk_score: float
    mitigations: List[str]
    gate_decision: GateDecision
    gate_reasoning: str
    created_at: str


# --- Gate ---
class GateCheckRequest(BaseModel):
    charter_id: str
    risk_threshold: float = 0.6
    mitigations_applied: bool = False


class GateCheckResponse(BaseModel):
    charter_id: str
    risk_score: float
    decision: GateDecision
    blocking_reasons: List[str]
    required_mitigations: List[str]
    can_proceed: bool
