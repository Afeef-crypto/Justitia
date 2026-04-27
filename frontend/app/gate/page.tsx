"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { submitAudit, runSimulation, runArbitration, generateCharter, checkGate } from "@/lib/api";
import styles from "./page.module.css";

const DECISION_CONFIG = {
  BLOCK:       { cls: styles.decisionBlock, label: "Blocked",     sub: "Dataset creation cannot proceed." },
  PASS:        { cls: styles.decisionPass,  label: "Approved",    sub: "Dataset creation cleared." },
  CONDITIONAL: { cls: styles.decisionCond,  label: "Conditional", sub: "Mitigations required before proceeding." },
};

function riskBarColor(score: number) {
  if (score >= 0.7) return "var(--red)";
  if (score >= 0.4) return "var(--amber)";
  return "var(--teal)";
}

function riskColor(score: number) {
  if (score >= 0.7) return styles.riskValueRed;
  if (score >= 0.4) return styles.riskValueAmber;
  return styles.riskValueTeal;
}

export default function GatePage() {
  const {
    gateResult, setGateResult,
    charter, setCharter,
    auditData, setAuditData,
    auditResult, setAuditResult,
    setSimulationResult,
    setArbitrationResult,
    fetchedGroups,
    reset,
  } = useStore();
  const [loading, setLoading] = useState(false);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [revisedPlan, setRevisedPlan] = useState("");
  const [rerunStep, setRerunStep] = useState("");
  const barRef = useRef<HTMLDivElement>(null);

  const mitigations = gateResult?.required_mitigations ?? [];
  const allChecked = mitigations.length > 0 && mitigations.every((m) => checked[m]);

  useEffect(() => {
    const el = barRef.current;
    if (!el || !gateResult) return;
    el.style.setProperty("--bar-w", `${gateResult.risk_score * 100}%`);
    el.style.setProperty("--bar-color", riskBarColor(gateResult.risk_score));
  }, [gateResult]);

  const handleRerun = async () => {
    if (!auditData || !auditResult || !revisedPlan.trim()) return;
    setLoading(true);
    try {
      const updatedAudit = { ...auditData, sampling_plan: revisedPlan };

      setRerunStep("Re-submitting audit…");
      const newAuditResult = await submitAudit(updatedAudit);
      setAuditData(updatedAudit);
      setAuditResult(newAuditResult);

      setRerunStep("Running simulation…");
      const newSimResult = await runSimulation({
        audit_id: newAuditResult.audit_id,
        sampling_plan: revisedPlan,
        domain: updatedAudit.domain,
        sensitive_attributes: updatedAudit.sensitive_attributes,
        ...(fetchedGroups ? { fetched_groups: fetchedGroups } : {}),
      });
      setSimulationResult(newSimResult);

      setRerunStep("Running agent arbitration…");
      const newArbitration = await runArbitration({
        audit_id: newAuditResult.audit_id,
        use_case_profile: newAuditResult.use_case_profile,
        simulation_results: newSimResult,
      });
      setArbitrationResult(newArbitration);

      setRerunStep("Generating charter…");
      const newCharter = await generateCharter({
        audit_id: newAuditResult.audit_id,
        use_case_profile: newAuditResult.use_case_profile,
        simulation_results: newSimResult,
        arbitration_results: newArbitration,
      });
      setCharter(newCharter);

      setRerunStep("Evaluating gate…");
      const newGate = await checkGate(newCharter.charter_id);
      setGateResult(newGate);
      setChecked({});
      setRevisedPlan("");
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setRerunStep("");
    }
  };

  if (!gateResult) {
    return (
      <div className={styles.page}>
        <div className={styles.empty}>No gate result yet. Complete the charter first.</div>
      </div>
    );
  }

  const cfg = DECISION_CONFIG[gateResult.decision];

  return (
    <div className={styles.page}>
      <div className={styles.eyebrow}>Step 5 of 5 — Gate Decision</div>

      <div className={styles.badgeWrap}>
        <div className={styles.decisionLabel}>Decision</div>
        <div className={`${styles.decisionText} ${cfg.cls}`}>{cfg.label}</div>
        <div className={styles.decisionSub}>{cfg.sub}</div>
        {gateResult.can_proceed && (
          <div className={styles.passNote}>Ready for dataset collection.</div>
        )}
      </div>

      <div className={styles.panel}>
        <div className={styles.panelTitle}>Risk Score</div>
        <div className={styles.riskRow}>
          <span className={styles.riskLabel}>Overall risk</span>
          <span className={`${styles.riskValue} ${riskColor(gateResult.risk_score)}`}>
            {gateResult.risk_score.toFixed(2)}
          </span>
        </div>
        <div className={styles.riskBarTrack}>
          <div ref={barRef} className={styles.riskBarFill} />
        </div>
        <div className={styles.riskThreshold}>Block threshold: 0.60</div>
      </div>

      {gateResult.blocking_reasons.length > 0 && (
        <div className={styles.panel}>
          <div className={styles.panelTitle}>Blocking Reasons</div>
          <div className={styles.blockList}>
            {gateResult.blocking_reasons.map((r) => (
              <div key={r} className={styles.blockItem}>
                <span className={styles.blockIcon}>×</span>
                <span>{r}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {gateResult.can_proceed && (
        <div className={styles.nextPanel}>
          <div className={styles.panelTitle}>What&apos;s next</div>
          <p className={styles.nextHint}>
            Your dataset collection plan is cleared. Take the charter to your data engineering team and begin collection according to the approved sampling spec.
          </p>
          <div className={styles.nextActions}>
            <Link href="/audit" onClick={reset} className={styles.nextBtnPrimary}>
              New Audit
            </Link>
            <Link href="/upload" className={styles.nextBtnSecondary}>
              Scan a Dataset
            </Link>
            <Link href="/" className={styles.nextBtnGhost}>
              Home
            </Link>
          </div>
        </div>
      )}

      {mitigations.length > 0 && !gateResult.can_proceed && (
        <div className={styles.panel}>
          <div className={styles.panelTitle}>Required Mitigations</div>
          <p className={styles.mitigationHint}>
            Check each mitigation you have addressed in your revised sampling plan, then describe the changes below.
          </p>
          <div className={styles.mitigationList}>
            {mitigations.map((m) => (
              <label key={m} className={styles.mitigationItem}>
                <input
                  type="checkbox"
                  className={styles.mitigationCheck}
                  checked={!!checked[m]}
                  onChange={(e) =>
                    setChecked((prev) => ({ ...prev, [m]: e.target.checked }))
                  }
                />
                <span>{m}</span>
              </label>
            ))}
          </div>

          {allChecked && (
            <div className={styles.revisedSection}>
              <label className={styles.revisedLabel}>REVISED SAMPLING PLAN</label>
              <p className={styles.revisedHint}>
                Describe your updated data collection approach. Be specific — this replaces your original sampling plan and will be re-simulated.
              </p>
              <textarea
                className={styles.revisedTextarea}
                value={revisedPlan}
                onChange={(e) => setRevisedPlan(e.target.value)}
                placeholder="e.g. Expanded to 12 hospitals across Telangana including 4 rural district hospitals. Applied stratified sampling targeting 40% rural patients. Removed zip_code and hospital_name from feature set. Added community health worker referrals to capture low-income patients."
                rows={5}
              />
              <button
                type="button"
                className={styles.applyBtn}
                disabled={loading || !revisedPlan.trim()}
                onClick={handleRerun}
              >
                {loading ? rerunStep || "Re-evaluating…" : "Re-run Full Audit with Revised Plan"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
