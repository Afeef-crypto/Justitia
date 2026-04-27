"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useStore, AuditData } from "@/lib/store";
import { submitAudit, runSimulation } from "@/lib/api";
import styles from "./QuestionnaireForm.module.css";

const DEMO_SCENARIO: AuditData = {
  use_case: "Predict 30-day hospital readmission risk for patients in Hyderabad",
  domain: "healthcare",
  target_population: "Hospital inpatients across Telangana",
  sampling_plan: "5 urban private hospitals in Hyderabad",
  data_sources: ["EHR records", "discharge summaries", "lab reports"],
  features_planned: ["age", "diagnosis_code", "zip_code", "hospital_name", "insurance_type", "distance_from_hospital"],
  ground_truth_definition: "30-day readmission to same hospital",
  labeler_description: "Hospital administrative staff",
  exclusion_criteria: "Patients without insurance",
  historical_data_used: true,
  sensitive_attributes: ["age", "gender", "income_bracket", "rural_urban"],
  deployment_context: "Deployed by hospital discharge planning teams to flag high-risk patients",
};

const DATA_SOURCES_OPTIONS = ["EHR records", "discharge summaries", "lab reports", "claims data", "social determinants", "survey data"];
const FEATURES_OPTIONS = ["age", "gender", "diagnosis_code", "zip_code", "hospital_name", "insurance_type", "distance_from_hospital", "income", "race_ethnicity", "prior_admissions"];
const SENSITIVE_OPTIONS = ["age", "gender", "race_ethnicity", "income_bracket", "rural_urban", "disability_status", "religion"];
const SECTION_TITLES = ["Use-Case Definition", "Data Collection Plan", "Ground Truth & Labels", "Context & Deployment"];

function Chips({ options, selected, onChange }: { options: string[]; selected: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className={styles.chipGrid}>
      {options.map((opt) => {
        const active = selected.includes(opt);
        return (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(active ? selected.filter((s) => s !== opt) : [...selected, opt])}
            className={`${styles.chip} ${active ? styles.chipActive : ""}`}
          >
            {opt}
          </button>
        );
      })}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className={styles.field}>
      <label className={styles.label}>{label}</label>
      {children}
    </div>
  );
}

export default function QuestionnaireForm() {
  const router = useRouter();
  const { setAuditData, setAuditResult, setSimulationResult, setCurrentStep, fetchedGroups, formSuggestions, fetchedDomain } = useStore();
  const [section, setSection] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState<AuditData>({
    use_case: "", domain: "healthcare", target_population: "",
    sampling_plan: "", data_sources: [], features_planned: [],
    ground_truth_definition: "", labeler_description: "",
    exclusion_criteria: "", historical_data_used: false,
    sensitive_attributes: [], deployment_context: "",
  });

  const update = (key: keyof AuditData, val: AuditData[keyof AuditData]) =>
    setForm((f) => ({ ...f, [key]: val }));

  useEffect(() => {
    if (formSuggestions) {
      setForm((f) => ({
        ...f,
        ...(fetchedDomain ? { domain: fetchedDomain } : {}),
        use_case: formSuggestions.use_case,
        target_population: formSuggestions.target_population,
        sampling_plan: formSuggestions.sampling_plan,
        data_sources: formSuggestions.data_sources,
        features_planned: formSuggestions.features_planned,
        ground_truth_definition: formSuggestions.ground_truth_definition,
        labeler_description: formSuggestions.labeler_description,
        exclusion_criteria: formSuggestions.exclusion_criteria,
        historical_data_used: formSuggestions.historical_data_used,
        sensitive_attributes: formSuggestions.sensitive_attributes,
        deployment_context: formSuggestions.deployment_context,
      }));
    }
  }, [formSuggestions, fetchedDomain]);

  const handleSubmit = async () => {
    setLoading(true);
    setError("");
    try {
      const auditResult = await submitAudit(form);
      setAuditData(form);
      setAuditResult(auditResult);
      const simResult = await runSimulation({
        audit_id: auditResult.audit_id,
        sampling_plan: form.sampling_plan,
        domain: form.domain,
        sensitive_attributes: form.sensitive_attributes,
        ...(fetchedGroups ? { fetched_groups: fetchedGroups } : {}),
      });
      setSimulationResult(simResult);
      setCurrentStep(2);
      router.push("/simulation");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setLoading(false);
    }
  };

  const sections = [
    <div key={0} className={styles.fields}>
      <Field label="Use Case">
        <textarea className={styles.textarea} value={form.use_case}
          onChange={(e) => update("use_case", e.target.value)}
          placeholder="Describe what AI system you're building and what it will predict or decide…" />
      </Field>
      <Field label="Domain">
        <select
          className={styles.select}
          aria-label="Domain"
          value={form.domain}
          onChange={(e) => update("domain", e.target.value)}
        >
          {["healthcare", "hiring", "lending", "criminal_justice", "education"].map((d) => (
            <option key={d} value={d}>{d.replace("_", " ")}</option>
          ))}
        </select>
      </Field>
      <Field label="Target Population">
        <input className={styles.input} value={form.target_population}
          onChange={(e) => update("target_population", e.target.value)}
          placeholder="Who will be affected by this AI system?" />
      </Field>
    </div>,

    <div key={1} className={styles.fields}>
      <Field label="Sampling Plan">
        <textarea className={styles.textarea} value={form.sampling_plan}
          onChange={(e) => update("sampling_plan", e.target.value)}
          placeholder="Where and how will you collect data? Which hospitals, cities, demographics?" />
      </Field>
      <Field label="Data Sources">
        <Chips options={DATA_SOURCES_OPTIONS} selected={form.data_sources}
          onChange={(v) => update("data_sources", v)} />
      </Field>
      <Field label="Planned Features">
        <Chips options={FEATURES_OPTIONS} selected={form.features_planned}
          onChange={(v) => update("features_planned", v)} />
      </Field>
    </div>,

    <div key={2} className={styles.fields}>
      <Field label="Ground Truth Definition">
        <input className={styles.input} value={form.ground_truth_definition}
          onChange={(e) => update("ground_truth_definition", e.target.value)}
          placeholder="How will you define a positive label / correct outcome?" />
      </Field>
      <Field label="Labeler Description">
        <input className={styles.input} value={form.labeler_description}
          onChange={(e) => update("labeler_description", e.target.value)}
          placeholder="Who will label the data / verify ground truth?" />
      </Field>
      <Field label="Historical Data Used">
        <div className={styles.toggleRow}>
          <button
            type="button"
            aria-label={form.historical_data_used ? "Disable historical data" : "Enable historical data"}
            aria-pressed={form.historical_data_used}
            onClick={() => update("historical_data_used", !form.historical_data_used)}
            className={`${styles.toggle} ${form.historical_data_used ? styles.toggleOn : styles.toggleOff}`}
          >
            <div className={`${styles.toggleThumb} ${form.historical_data_used ? styles.thumbOn : styles.thumbOff}`} />
          </button>
          <span className={styles.toggleLabel}>
            {form.historical_data_used ? "Yes — using historical data" : "No — collecting fresh data"}
          </span>
        </div>
      </Field>
    </div>,

    <div key={3} className={styles.fields}>
      <Field label="Exclusion Criteria">
        <input className={styles.input} value={form.exclusion_criteria}
          onChange={(e) => update("exclusion_criteria", e.target.value)}
          placeholder="Which individuals or groups will be excluded?" />
      </Field>
      <Field label="Sensitive Attributes">
        <Chips options={SENSITIVE_OPTIONS} selected={form.sensitive_attributes}
          onChange={(v) => update("sensitive_attributes", v)} />
      </Field>
      <Field label="Deployment Context">
        <textarea className={styles.textarea} value={form.deployment_context}
          onChange={(e) => update("deployment_context", e.target.value)}
          placeholder="Where and by whom will this model be deployed?" />
      </Field>
    </div>,
  ];

  return (
    <div>
      <div className={styles.sectionTabs}>
        {SECTION_TITLES.map((title, i) => (
          <button key={i} type="button" onClick={() => setSection(i)}
            className={`${styles.tabBtn} ${section === i ? styles.tabActive : ""}`}>
            {i + 1}. {title}
          </button>
        ))}
      </div>

      {sections[section]}

      {error && <div className={styles.error}>{error}</div>}

      <div className={styles.actions}>
        <button type="button" onClick={() => { setForm(DEMO_SCENARIO); setSection(3); }} className={styles.btnDemo}>
          Load Demo Scenario
        </button>
        <div className={styles.actionsRight}>
          {section > 0 && (
            <button type="button" onClick={() => setSection((s) => s - 1)} className={styles.btnBack}>
              ← Back
            </button>
          )}
          {section < 3 ? (
            <button type="button" onClick={() => setSection((s) => s + 1)} className={styles.btnNext}>
              Next →
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading}
              className={`${styles.btnSubmit} ${loading ? styles.btnSubmitDisabled : ""}`}
            >
              {loading ? "Analysing…" : "Submit Audit"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
