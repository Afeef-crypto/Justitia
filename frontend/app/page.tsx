import Link from "next/link";
import styles from "./page.module.css";

const FEATURES = [
  {
    n: "01",
    title: "Simulate",
    desc: "Monte Carlo engine models demographic underrepresentation across 10,000 runs — before a single row is collected.",
  },
  {
    n: "02",
    title: "Arbitrate",
    desc: "Regulator, Data Scientist, and Community agents evaluate your plan from incompatible fairness perspectives. Conflicts surface explicitly.",
  },
  {
    n: "03",
    title: "Enforce",
    desc: "A machine-readable charter and gate decision — PASS, CONDITIONAL, or BLOCK — with required mitigations.",
  },
];

export default function Home() {
  return (
    <div className={styles.page}>
      <div className={`${styles.hero} fade-up`}>
        <div className={styles.eyebrow}>Google Solutions Challenge 2026</div>

        <h1 className={styles.headline}>
          Stop bias<br />
          <span className={styles.headlineAccent}>before it starts</span>
          <span className={styles.dot}>.</span>
        </h1>

        <p className={styles.subtext}>
          Justicia audits your AI dataset plan before any data is collected.
          Demographic gaps, proxy risks, and fairness conflicts — surfaced at design time.
        </p>

        <div className={styles.ctaRow}>
          <div className={styles.ctaItem}>
            <Link href="/audit" className={styles.cta}>
              Start Pre-Design Audit
            </Link>
            <span className={styles.ctaLabel}>Before you collect data</span>
          </div>
          <div className={styles.ctaItem}>
            <Link href="/upload" className={styles.ctaSecondary}>
              Scan Existing Dataset
            </Link>
            <span className={styles.ctaLabel}>Already have a CSV?</span>
          </div>
        </div>
      </div>

      <div className={`${styles.reframe} fade-up delay-1`}>
        <div className={styles.divider} />
        <p className={styles.reframeQuote}>
          &ldquo;Bias enters at collection, not at training.&rdquo;
        </p>
        <p className={styles.reframeSub}>
          Unlike AIF360 or Fairlearn, Justicia requires no trained model. It acts at the design stage.
        </p>
      </div>

      <div className={`${styles.features} fade-up delay-2`}>
        {FEATURES.map((f) => (
          <div key={f.n} className={styles.featureItem}>
            <div className={styles.featureNum}>{f.n}</div>
            <div className={styles.featureTitle}>{f.title}</div>
            <div className={styles.featureDesc}>{f.desc}</div>
          </div>
        ))}
      </div>

      <div className={`${styles.statsBar} fade-up delay-3`}>
        <div className={styles.statNum}>5</div>
        <div className={styles.statText}>
          <span className={styles.statLabel}>Audit steps. No data required. Decision in minutes.</span>
          <span className={styles.statSub}>Pre-design · Justicia · Google Solutions Challenge 2026</span>
        </div>
      </div>
    </div>
  );
}
