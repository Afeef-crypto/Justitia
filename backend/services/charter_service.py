import uuid
from datetime import datetime
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from reportlab.lib import colors
from models.schemas import Charter, GateDecision


def calculate_risk_score(simulation_data: dict, arbitration_data: dict) -> float:
    verdicts = [r["verdict"] for r in arbitration_data.get("agent_results", [])]
    block_count = verdicts.count("BLOCK")
    flag_count = verdicts.count("FLAG")

    avg_underrep = 0
    groups = simulation_data.get("underrepresented_groups", [])
    if groups:
        avg_underrep = sum(abs(g["underrepresentation_pct"]) for g in groups) / len(groups)

    score = (block_count * 0.25) + (flag_count * 0.1) + (avg_underrep / 200)
    return round(min(score, 1.0), 2)


def determine_gate(risk_score: float, verdicts: list) -> tuple[GateDecision, str]:
    block_count = verdicts.count("BLOCK")
    if risk_score >= 0.7 or block_count >= 2:
        return GateDecision.BLOCK, f"Risk score {risk_score} exceeds threshold. {block_count} agents issued BLOCK verdict."
    elif risk_score >= 0.4 or block_count >= 1:
        return GateDecision.CONDITIONAL, f"Risk score {risk_score}. Mitigations required before dataset creation."
    else:
        return GateDecision.PASS, f"Risk score {risk_score} within acceptable range."


def generate_charter(audit_data: dict, simulation_data: dict, arbitration_data: dict) -> Charter:
    charter_id = f"justicia-{datetime.now().strftime('%Y%m%d')}-{str(uuid.uuid4())[:8]}"

    risk_score = calculate_risk_score(simulation_data, arbitration_data)
    verdicts = [r["verdict"] for r in arbitration_data.get("agent_results", [])]
    gate_decision, gate_reasoning = determine_gate(risk_score, verdicts)

    at_risk = [
        g["group"]
        for g in simulation_data.get("underrepresented_groups", [])
        if g["underrepresentation_pct"] < -20
    ]

    agent_verdicts_map = {r["agent"]: r["verdict"] for r in arbitration_data.get("agent_results", [])}

    mitigations = []
    for group in at_risk:
        if "rural" in group:
            mitigations.append("Add rural hospital sampling sites")
        if "low income" in group or "low_income" in group:
            mitigations.append("Include government/public hospital data")
        if "elderly" in group:
            mitigations.append("Oversample elderly patient cohort")

    proxy_risks = simulation_data.get("proxy_risks", [])
    for p in proxy_risks:
        mitigations.append(f"Remove or encode '{p['feature']}' — proxy for {p['proxy_for']}")

    return Charter(
        charter_id=charter_id,
        objective=audit_data.get("use_case", ""),
        domain=audit_data.get("domain", ""),
        at_risk_groups=at_risk,
        collection_bias_flags=["urban_sampling_bias", "survivorship_bias"] if at_risk else [],
        simulation_results={
            "underrepresented_groups": simulation_data.get("underrepresented_groups", []),
            "proxy_risks": proxy_risks,
        },
        agent_verdicts=agent_verdicts_map,
        unresolved_conflicts=[
            c["description"]
            for c in arbitration_data.get("conflicts", [])
            if c["conflict_type"] == "hard_conflict"
        ],
        risk_score=risk_score,
        mitigations=list(set(mitigations)),
        gate_decision=gate_decision,
        gate_reasoning=gate_reasoning,
        created_at=datetime.utcnow().isoformat(),
    )


def generate_pdf(charter: Charter, output_path: str):
    doc = SimpleDocTemplate(output_path, pagesize=A4)
    styles = getSampleStyleSheet()
    story = []

    story.append(Paragraph("JUSTICIA — Bias Risk Charter", styles["Title"]))
    story.append(Paragraph(f"Charter ID: {charter.charter_id}", styles["Normal"]))
    story.append(Spacer(1, 12))

    story.append(Paragraph(f"Gate Decision: {charter.gate_decision.value}", styles["Heading1"]))
    story.append(Paragraph(f"Risk Score: {charter.risk_score}", styles["Normal"]))
    story.append(Paragraph(charter.gate_reasoning, styles["Normal"]))
    story.append(Spacer(1, 12))

    story.append(Paragraph("Objective", styles["Heading2"]))
    story.append(Paragraph(charter.objective, styles["Normal"]))
    story.append(Spacer(1, 8))

    story.append(Paragraph("At-Risk Groups", styles["Heading2"]))
    for group in charter.at_risk_groups:
        story.append(Paragraph(f"• {group}", styles["Normal"]))
    story.append(Spacer(1, 8))

    story.append(Paragraph("Agent Verdicts", styles["Heading2"]))
    for agent, verdict in charter.agent_verdicts.items():
        story.append(Paragraph(f"• {agent.title()}: {verdict}", styles["Normal"]))
    story.append(Spacer(1, 8))

    story.append(Paragraph("Unresolved Conflicts", styles["Heading2"]))
    for conflict in charter.unresolved_conflicts:
        story.append(Paragraph(f"⚠ {conflict}", styles["Normal"]))
    story.append(Spacer(1, 8))

    story.append(Paragraph("Required Mitigations", styles["Heading2"]))
    for m in charter.mitigations:
        story.append(Paragraph(f"• {m}", styles["Normal"]))

    doc.build(story)
