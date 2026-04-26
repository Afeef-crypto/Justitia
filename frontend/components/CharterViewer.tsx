"use client";

import { useEffect, useRef, useState } from "react";
import { Charter } from "@/lib/store";
import { getPdfUrl } from "@/lib/api";
import styles from "./CharterViewer.module.css";

interface Props {
  charter: Charter;
}

function meterColor(score: number) {
  if (score >= 0.7) return "var(--red)";
  if (score >= 0.4) return "var(--amber)";
  return "var(--teal)";
}

function riskNumClass(score: number, s: typeof styles) {
  if (score >= 0.7) return s.riskNumRed;
  if (score >= 0.4) return s.riskNumAmber;
  return s.riskNumTeal;
}

function gatePillClass(decision: string, s: typeof styles) {
  if (decision === "BLOCK") return s.gateBlock;
  if (decision === "PASS")  return s.gatePass;
  return s.gateCond;
}

export default function CharterViewer({ charter }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const meterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = meterRef.current;
    if (!el) return;
    el.style.setProperty("--meter-w", `${charter.risk_score * 100}%`);
    el.style.setProperty("--meter-color", meterColor(charter.risk_score));
  }, [charter.risk_score]);

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(charter, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${charter.charter_id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={styles.layout}>
      {/* JSON panel */}
      <div className={styles.jsonPanel}>
        <div className={styles.jsonHeader}>
          <span className={styles.charterId}>{charter.charter_id}</span>
          <button type="button" className={styles.collapseBtn} onClick={() => setCollapsed((c) => !c)}>
            {collapsed ? "Expand" : "Collapse"}
          </button>
        </div>
        {!collapsed && (
          <pre className={styles.jsonBody}>
            {JSON.stringify(charter, null, 2)}
          </pre>
        )}
      </div>

      {/* Summary panel */}
      <div className={styles.summary}>
        {/* Risk meter */}
        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>Risk Score</div>
          <div className={styles.riskRow}>
            <span className={styles.riskScoreLabel}>Overall</span>
            <span className={`${styles.riskNum} ${riskNumClass(charter.risk_score, styles)}`}>
              {charter.risk_score.toFixed(2)}
            </span>
          </div>
          <div className={styles.meterTrack}>
            <div ref={meterRef} className={styles.meterFill} />
          </div>
          <div className={styles.meterLabels}>
            <span>0 — Safe</span>
            <span>0.6 — Threshold</span>
            <span>1.0 — Critical</span>
          </div>
        </div>

        {/* Gate decision */}
        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>Gate Decision</div>
          <div className={`${styles.gatePill} ${gatePillClass(charter.gate_decision, styles)}`}>
            {charter.gate_decision}
          </div>
          <p className={styles.gateReasoning}>{charter.gate_reasoning}</p>
        </div>

        {/* At-risk groups */}
        {charter.at_risk_groups.length > 0 && (
          <div className={styles.summaryCard}>
            <div className={styles.summaryLabel}>At-Risk Groups</div>
            <div className={styles.riskGroupList}>
              {charter.at_risk_groups.map((g) => (
                <div key={g} className={styles.riskGroupItem}>
                  <div className={styles.riskDot} />
                  {g}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Mitigations */}
        {charter.mitigations.length > 0 && (
          <div className={styles.summaryCard}>
            <div className={styles.summaryLabel}>Required Mitigations</div>
            <div className={styles.mitigationList}>
              {charter.mitigations.map((m) => (
                <div key={m} className={styles.mitigationItem}>
                  <span className={styles.mitigationArrow}>→</span>
                  <span>{m}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Downloads */}
        <div className={styles.downloadRow}>
          <button onClick={handleDownloadJson} className={`${styles.btnDownload} ${styles.btnJson}`}>
            Download JSON
          </button>
          <a
            href={getPdfUrl(charter.charter_id)}
            target="_blank"
            rel="noopener noreferrer"
            className={`${styles.btnDownload} ${styles.btnPdf}`}
          >
            Download PDF
          </a>
        </div>
      </div>
    </div>
  );
}
