"use client";

import { useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { checkGate } from "@/lib/api";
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
  const { gateResult, setGateResult, charter } = useStore();
  const [loading, setLoading] = useState(false);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const barRef = useRef<HTMLDivElement>(null);

  const mitigations = gateResult?.required_mitigations ?? [];
  const allChecked = mitigations.length > 0 && mitigations.every((m) => checked[m]);

  useEffect(() => {
    const el = barRef.current;
    if (!el || !gateResult) return;
    el.style.setProperty("--bar-w", `${gateResult.risk_score * 100}%`);
    el.style.setProperty("--bar-color", riskBarColor(gateResult.risk_score));
  }, [gateResult]);

  const handleApplyMitigations = async () => {
    if (!charter) return;
    setLoading(true);
    try {
      const result = await checkGate(charter.charter_id, true);
      setGateResult(result);
    } finally {
      setLoading(false);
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

      {mitigations.length > 0 && !gateResult.can_proceed && (
        <div className={styles.panel}>
          <div className={styles.panelTitle}>Required Mitigations — check all to unlock</div>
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
          <button
            type="button"
            className={styles.applyBtn}
            disabled={!allChecked || loading}
            onClick={handleApplyMitigations}
          >
            {loading ? "Re-evaluating…" : "Apply Mitigations & Re-evaluate"}
          </button>
        </div>
      )}
    </div>
  );
}
