import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface AuditData {
  use_case: string;
  domain: string;
  target_population: string;
  sampling_plan: string;
  data_sources: string[];
  features_planned: string[];
  ground_truth_definition: string;
  labeler_description: string;
  exclusion_criteria: string;
  historical_data_used: boolean;
  sensitive_attributes: string[];
  deployment_context: string;
}

export interface AuditResult {
  audit_id: string;
  domain: string;
  risk_patterns: string[];
  initial_flags: string[];
  use_case_profile: Record<string, unknown>;
}

export interface GroupUnderrepresentation {
  group: string;
  underrepresentation_pct: number;
  confidence: number;
}

export interface ProxyRisk {
  feature: string;
  proxy_for: string;
  correlation: number;
}

export interface SimulationResult {
  audit_id: string;
  underrepresented_groups: GroupUnderrepresentation[];
  proxy_risks: ProxyRisk[];
  overall_representation_score: number;
  simulation_confidence: number;
  n_simulations: number;
}

export interface AgentResult {
  agent: string;
  verdict: "PASS" | "BLOCK" | "FLAG" | "CONDITIONAL";
  fairness_definition: string;
  reasoning: string;
  specific_flags: string[];
}

export interface ConflictItem {
  agent_a: string;
  agent_b: string;
  conflict_type: string;
  description: string;
}

export interface ArbitrationResult {
  audit_id: string;
  agent_results: AgentResult[];
  conflicts: ConflictItem[];
  unresolved_conflicts: string[];
  overall_tension_level: string;
}

export interface Charter {
  charter_id: string;
  objective: string;
  domain: string;
  at_risk_groups: string[];
  collection_bias_flags: string[];
  simulation_results: Record<string, unknown>;
  agent_verdicts: Record<string, string>;
  unresolved_conflicts: string[];
  risk_score: number;
  mitigations: string[];
  gate_decision: "PASS" | "BLOCK" | "CONDITIONAL";
  gate_reasoning: string;
  created_at: string;
}

export interface GateResult {
  charter_id: string;
  risk_score: number;
  decision: "PASS" | "BLOCK" | "CONDITIONAL";
  blocking_reasons: string[];
  required_mitigations: string[];
  can_proceed: boolean;
}

export interface FetchedGroup {
  group: string;
  population_share: number;
  source_note: string;
}

export interface FormSuggestions {
  use_case: string;
  target_population: string;
  sampling_plan: string;
  data_sources: string[];
  features_planned: string[];
  ground_truth_definition: string;
  labeler_description: string;
  exclusion_criteria: string;
  historical_data_used: boolean;
  sensitive_attributes: string[];
  deployment_context: string;
}

interface JusticiaStore {
  auditData: AuditData | null;
  auditResult: AuditResult | null;
  simulationResult: SimulationResult | null;
  arbitrationResult: ArbitrationResult | null;
  charter: Charter | null;
  gateResult: GateResult | null;
  currentStep: number;
  fetchedGroups: FetchedGroup[] | null;
  fetchedGeography: string | null;
  fetchedDomain: string | null;
  formSuggestions: FormSuggestions | null;

  setAuditData: (data: AuditData) => void;
  setAuditResult: (result: AuditResult) => void;
  setSimulationResult: (result: SimulationResult) => void;
  setArbitrationResult: (result: ArbitrationResult) => void;
  setCharter: (charter: Charter) => void;
  setGateResult: (result: GateResult) => void;
  setCurrentStep: (step: number) => void;
  setFetchedGroups: (groups: FetchedGroup[] | null) => void;
  setFetchedGeography: (geography: string | null, domain: string | null) => void;
  setFormSuggestions: (suggestions: FormSuggestions | null) => void;
  reset: () => void;
}

export const useStore = create<JusticiaStore>()(persist((set) => ({
  auditData: null,
  auditResult: null,
  simulationResult: null,
  arbitrationResult: null,
  charter: null,
  gateResult: null,
  currentStep: 0,
  fetchedGroups: null,
  fetchedGeography: null,
  fetchedDomain: null,
  formSuggestions: null,

  setAuditData: (data) => set({ auditData: data }),
  setAuditResult: (result) => set({ auditResult: result }),
  setSimulationResult: (result) => set({ simulationResult: result }),
  setArbitrationResult: (result) => set({ arbitrationResult: result }),
  setCharter: (charter) => set({ charter }),
  setGateResult: (result) => set({ gateResult: result }),
  setCurrentStep: (step) => set({ currentStep: step }),
  setFetchedGroups: (groups) => set({ fetchedGroups: groups }),
  setFetchedGeography: (geography, domain) => set({ fetchedGeography: geography, fetchedDomain: domain }),
  setFormSuggestions: (suggestions) => set({ formSuggestions: suggestions }),
  reset: () => set({
    auditData: null, auditResult: null, simulationResult: null,
    arbitrationResult: null, charter: null, gateResult: null,
    currentStep: 0, fetchedGroups: null, fetchedGeography: null,
    fetchedDomain: null, formSuggestions: null,
  }),
}), { name: "justicia-store" }));

export const useJusticiaStore = useStore;
