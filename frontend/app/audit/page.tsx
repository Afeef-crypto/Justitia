import QuestionnaireForm from "@/components/QuestionnaireForm";
import GeographyFetchPanel from "@/components/GeographyFetchPanel";
import styles from "./page.module.css";

export default function AuditPage() {
  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.eyebrow}>Step 1 of 5 — Audit</div>
        <h1 className={styles.title}>Dataset Collection Audit</h1>
        <p className={styles.subtitle}>
          Answer 12 questions about your AI use-case and data collection plan.
          Justitia will simulate bias before any data exists.
        </p>
      </div>
      <div className={styles.card}>
        <GeographyFetchPanel />
        <QuestionnaireForm />
      </div>
    </div>
  );
}
