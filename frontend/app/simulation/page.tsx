"use client";

import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { runArbitration } from "@/lib/api";
import SimulationChart from "@/components/SimulationChart";
import styles from "./page.module.css";
import { useState } from "react";

export default function SimulationPage() {
  const router = useRouter();
  const { simulationResult, auditResult, setArbitrationResult, setCurrentStep } = useStore();
  const [loading, setLoading] = useState(false);

  const handleArbitration = async () => {
    if (!simulationResult || !auditResult) return;
    setLoading(true);
    try {
      const result = await runArbitration({
        audit_id: auditResult.audit_id,
        simulation_results: simulationResult,
        use_case_profile: auditResult.use_case_profile,
      });
      setArbitrationResult(result);
      setCurrentStep(3);
      router.push("/arbitration");
    } finally {
      setLoading(false);
    }
  };

  if (!simulationResult) {
    return (
      <div className={styles.page}>
        <div className={styles.empty}>No simulation results yet. Complete the audit first.</div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.eyebrow}>Step 2 of 5 — Simulation</div>
        <h1 className={styles.title}>Bias Simulation</h1>
        <p className={styles.subtitle}>
          Monte Carlo simulation across {simulationResult.n_simulations.toLocaleString()} runs · Confidence{" "}
          {(simulationResult.simulation_confidence * 100).toFixed(0)}% · Representation score{" "}
          {(simulationResult.overall_representation_score * 100).toFixed(0)}%
        </p>
      </div>

      <div className={styles.section}>
        <div className={styles.sectionTitle}>Demographic Underrepresentation</div>
        <div className={styles.legend}>
          <div className={styles.legendItem}>
            <div className={`${styles.legendDot} ${styles.legendRed}`} />
            <span>{"< −30% severely underrepresented"}</span>
          </div>
          <div className={styles.legendItem}>
            <div className={`${styles.legendDot} ${styles.legendAmber}`} />
            <span>{"−10% to −30% at risk"}</span>
          </div>
          <div className={styles.legendItem}>
            <div className={`${styles.legendDot} ${styles.legendTeal}`} />
            <span>{"> −10% acceptable"}</span>
          </div>
        </div>
        <SimulationChart groups={simulationResult.underrepresented_groups} />
      </div>

      {simulationResult.proxy_risks.length > 0 && (
        <div className={styles.section}>
          <div className={styles.sectionTitle}>Proxy Feature Risks</div>
          <div className={styles.proxyGrid}>
            {simulationResult.proxy_risks.map((p) => (
              <div key={p.feature} className={styles.proxyCard}>
                <div className={styles.proxyFeature}>{p.feature}</div>
                <div className={styles.proxyMeta}>
                  proxies for <strong>{p.proxy_for}</strong> · r = {p.correlation}
                </div>
                <div className={styles.proxyBar}>
                  <div
                    className={styles.proxyFill}
                    style={{ width: `${p.correlation * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className={styles.actions}>
        <button
          onClick={handleArbitration}
          disabled={loading}
          className={`${styles.btn} ${loading ? styles.btnDisabled : ""}`}
        >
          {loading ? "Running arbitration…" : "Run Arbitration →"}
        </button>
      </div>
    </div>
  );
}
