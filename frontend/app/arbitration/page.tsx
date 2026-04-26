"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { generateCharter } from "@/lib/api";
import ConflictGraph from "@/components/ConflictGraph";
import styles from "./page.module.css";

export default function ArbitrationPage() {
  const router = useRouter();
  const { arbitrationResult, auditResult, auditData, simulationResult, setCharter, setCurrentStep } = useStore();
  const [loading, setLoading] = useState(false);

  const handleCharter = async () => {
    if (!arbitrationResult || !auditResult || !auditData || !simulationResult) return;
    setLoading(true);
    try {
      const result = await generateCharter({
        audit_id: auditResult.audit_id,
        audit_data: auditData,
        simulation_results: simulationResult,
        arbitration_results: arbitrationResult,
      });
      setCharter(result);
      setCurrentStep(4);
      router.push("/charter");
    } finally {
      setLoading(false);
    }
  };

  if (!arbitrationResult) {
    return (
      <div className={styles.page}>
        <div className={styles.empty}>No arbitration results yet. Complete the simulation first.</div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.eyebrow}>Step 3 of 5 — Arbitration</div>
        <h1 className={styles.title}>Fairness Arbitration</h1>
        <p className={styles.subtitle}>
          Three agents evaluate your plan from incompatible fairness perspectives.
          Tension level: <strong>{arbitrationResult.overall_tension_level.toUpperCase()}</strong>
        </p>
      </div>

      <ConflictGraph
        agents={arbitrationResult.agent_results}
        conflicts={arbitrationResult.conflicts}
        unresolvedConflicts={arbitrationResult.unresolved_conflicts}
      />

      <div className={styles.actions}>
        <button
          onClick={handleCharter}
          disabled={loading}
          className={`${styles.btn} ${loading ? styles.btnDisabled : ""}`}
        >
          {loading ? "Generating charter…" : "Generate Charter →"}
        </button>
      </div>
    </div>
  );
}
