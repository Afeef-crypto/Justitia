"use client";

import { AgentResult, ConflictItem } from "@/lib/store";
import styles from "./ConflictGraph.module.css";

interface Props {
  agents: AgentResult[];
  conflicts: ConflictItem[];
  unresolvedConflicts: string[];
}

const AGENT_LABELS: Record<string, string> = {
  regulator: "Regulator",
  data_scientist: "Data Scientist",
  community: "Community",
};

function verdictCardClass(verdict: string) {
  if (verdict === "BLOCK") return styles.cardBlock;
  if (verdict === "PASS")  return styles.cardPass;
  return styles.cardCond;
}

function verdictPillClass(verdict: string) {
  if (verdict === "BLOCK") return styles.verdictBlock;
  if (verdict === "PASS")  return styles.verdictPass;
  if (verdict === "FLAG")  return styles.verdictFlag;
  return styles.verdictCond;
}

export default function ConflictGraph({ agents, conflicts, unresolvedConflicts }: Props) {
  const hardConflicts = conflicts.filter((c) => c.conflict_type === "hard_conflict");
  const isHard = hardConflicts.length > 0;

  return (
    <div>
      <div className={styles.grid}>
        {agents.map((agent) => (
          <div key={agent.agent} className={`${styles.card} ${verdictCardClass(agent.verdict)}`}>
            <div className={styles.cardHeader}>
              <div className={styles.agentMeta}>
                <div className={styles.agentRole}>Agent</div>
                <div className={styles.agentName}>{AGENT_LABELS[agent.agent] ?? agent.agent}</div>
              </div>
              <span className={`${styles.verdict} ${verdictPillClass(agent.verdict)}`}>
                {agent.verdict}
              </span>
            </div>

            <div className={styles.fairnessDef}>{agent.fairness_definition}</div>

            <p className={styles.reasoning}>{agent.reasoning}</p>

            <div className={styles.flags}>
              {agent.specific_flags.map((flag) => (
                <span key={flag} className={styles.flag}>{flag}</span>
              ))}
            </div>
          </div>
        ))}
      </div>

      {conflicts.length > 0 && (
        <div className={`${styles.conflictPanel} ${isHard ? styles.conflictPanelHard : styles.conflictPanelSoft}`}>
          <div className={`${styles.conflictTitle} ${isHard ? styles.conflictTitleHard : styles.conflictTitleSoft}`}>
            {isHard ? "Unresolved conflict — human judgment required" : "Soft conflicts detected"}
          </div>

          {conflicts.map((c, i) => (
            <div
              key={i}
              className={`${styles.conflictItem} ${
                c.conflict_type === "hard_conflict" ? styles.conflictItemHard : styles.conflictItemSoft
              }`}
            >
              <span className={styles.conflictAgents}>
                [{c.agent_a.toUpperCase()} ↔ {c.agent_b.toUpperCase()}]
              </span>
              <span>{c.description}</span>
            </div>
          ))}

          {unresolvedConflicts.length > 0 && (
            <div className={styles.unresolvedNote}>
              {unresolvedConflicts.length} hard conflict{unresolvedConflicts.length > 1 ? "s" : ""} cannot be auto-resolved.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
