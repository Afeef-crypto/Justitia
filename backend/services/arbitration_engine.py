import google.generativeai as genai
import httpx
import os, json, re
from models.schemas import AgentResult, AgentVerdict, ConflictItem

genai.configure(api_key=os.getenv("GEMINI_API_KEY", ""))

AGENT_PROMPTS = {
    "regulator": {
        "fairness_def": "Demographic parity — equal outcome rates across all demographic groups",
        "perspective": "You are a strict EU AI Act / GDPR compliance officer. You care about legal risk, demographic parity, and whether this system could be used to discriminate. You have zero tolerance for systems that impact protected groups unequally.",
        "verdict_bias": "lean toward BLOCK for healthcare/hiring/lending with any demographic gaps",
    },
    "data_scientist": {
        "fairness_def": "Equalized odds — equal true positive and false positive rates across groups",
        "perspective": "You are a senior ML engineer who cares about statistical validity, model accuracy, and whether the data is sufficient to build a good model. You accept some demographic imbalance if the model performs well overall.",
        "verdict_bias": "lean toward PASS or CONDITIONAL unless data quality is critically poor",
    },
    "community": {
        "fairness_def": "Individual fairness — similar individuals should receive similar predictions regardless of group membership",
        "perspective": "You are an advocate for the affected population. You care about real-world harm to marginalized groups — rural patients, low-income families, elderly people. You catch proxy harms that technical metrics miss.",
        "verdict_bias": "lean toward FLAG or BLOCK when rural/low-income/elderly are underrepresented",
    },
}

DEMO_VERDICTS = {
    "regulator": {
        "verdict": "BLOCK",
        "reasoning": "Urban-only sampling violates demographic parity under EU AI Act. Protected groups (rural, low-income) severely underrepresented.",
        "specific_flags": ["demographic_parity_violated", "gdpr_sensitive_health_data"],
    },
    "data_scientist": {
        "verdict": "CONDITIONAL",
        "reasoning": "Dataset is statistically valid for urban Hyderabad cohort. Generalizability concerns for rural deployment.",
        "specific_flags": ["limited_generalizability", "acceptable_urban_accuracy"],
    },
    "community": {
        "verdict": "BLOCK",
        "reasoning": "Rural patients and low-income groups face systematic exclusion. Model will harm those who most need readmission prediction.",
        "specific_flags": ["rural_harm", "low_income_exclusion", "proxy_discrimination_via_zip"],
    },
}


def _build_prompt(agent_name: str, audit_data: dict, simulation_data: dict) -> str:
    config = AGENT_PROMPTS[agent_name]
    return f"""You are evaluating a proposed AI dataset collection plan for bias risk.

Your perspective: {config['perspective']}
Your fairness definition: {config['fairness_def']}

Use-case: {audit_data.get('use_case')}
Domain: {audit_data.get('domain')}
Sampling plan: {audit_data.get('sampling_plan')}
Features planned: {audit_data.get('features_planned')}
Ground truth: {audit_data.get('ground_truth_definition')}

Simulation results (underrepresentation):
{json.dumps(simulation_data.get('underrepresented_groups', []), indent=2)}

Proxy risks detected:
{json.dumps(simulation_data.get('proxy_risks', []), indent=2)}

Based ONLY on your perspective and fairness definition, return JSON:
{{
  "verdict": "PASS" | "BLOCK" | "FLAG" | "CONDITIONAL",
  "reasoning": "2-3 sentence explanation from your perspective",
  "specific_flags": ["list", "of", "specific", "concerns"]
}}

Return ONLY valid JSON, no markdown."""


async def _call_openrouter(prompt: str) -> dict:
    async with httpx.AsyncClient(timeout=30) as client:
        res = await client.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {os.getenv('OPENROUTER_API_KEY')}",
                "Content-Type": "application/json",
            },
            json={
                "model": "nvidia/nemotron-3-super-120b-a12b:free",
                "messages": [{"role": "user", "content": prompt}],
            }
        )
    res.raise_for_status()
    text = res.json()["choices"][0]["message"]["content"]
    return json.loads(re.sub(r'```json|```', '', text.strip()).strip())


async def _call_gemini(prompt: str) -> dict:
    model = genai.GenerativeModel("gemini-2.0-flash")
    r = model.generate_content(prompt)
    return json.loads(re.sub(r'```json|```', '', r.text.strip()).strip())


async def run_agent(agent_name: str, audit_data: dict, simulation_data: dict) -> AgentResult:
    config = AGENT_PROMPTS[agent_name]
    prompt = _build_prompt(agent_name, audit_data, simulation_data)

    data = None

    if os.getenv("OPENROUTER_API_KEY"):
        try:
            data = await _call_openrouter(prompt)
        except Exception as e:
            print(f"[arbitration] OpenRouter failed for {agent_name}: {e}")

    if data is None and os.getenv("GEMINI_API_KEY"):
        try:
            data = await _call_gemini(prompt)
        except Exception as e:
            print(f"[arbitration] Gemini failed for {agent_name}: {e}")

    if data is None:
        data = DEMO_VERDICTS[agent_name]

    return AgentResult(
        agent=agent_name,
        verdict=AgentVerdict(data["verdict"]),
        fairness_definition=config["fairness_def"],
        reasoning=data["reasoning"],
        specific_flags=data["specific_flags"],
    )


def detect_conflicts(agents: list) -> list:
    conflicts = []
    for i, a in enumerate(agents):
        for b in agents[i + 1:]:
            if a.verdict != b.verdict:
                verdicts = {a.verdict, b.verdict}
                if AgentVerdict.BLOCK in verdicts and AgentVerdict.PASS in verdicts:
                    conflict_type = "hard_conflict"
                    desc = f"{a.agent.title()} says BLOCK, {b.agent.title()} says PASS — irreconcilable under current fairness definitions"
                else:
                    conflict_type = "soft_conflict"
                    desc = f"{a.agent.title()} ({a.verdict}) and {b.agent.title()} ({b.verdict}) disagree on acceptable risk level"

                conflicts.append(ConflictItem(
                    agent_a=a.agent,
                    agent_b=b.agent,
                    conflict_type=conflict_type,
                    description=desc,
                ))
    return conflicts
