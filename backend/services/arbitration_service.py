from typing import List, Dict
from models.schemas import AgentVerdict

class ArbitrationService:
    def __init__(self):
        self.agents = {
            "regulator": {
                "perspective": "Legal compliance, GDPR / EU AI Act alignment",
                "fairness_definition": "Demographic parity — equal outcomes across groups"
            },
            "data_scientist": {
                "perspective": "Statistical validity, model performance",
                "fairness_definition": "Equalized odds — equal error rates"
            },
            "community": {
                "perspective": "Lived impact on affected populations",
                "fairness_definition": "Individual fairness — similar people treated similarly"
            }
        }

    async def arbitrate(self, simulation_results: Dict, domain_risks: Dict) -> List[AgentVerdict]:
        verdicts = []
        
        # Regulator logic: If underrepresentation is high, BLOCK
        if simulation_results["rural_underrep"] > 30:
            verdicts.append(AgentVerdict(
                agent_id="regulator",
                perspective=self.agents["regulator"]["perspective"],
                verdict="BLOCK",
                reasoning="High rural underrepresentation violates demographic parity requirements under current regulations.",
                fairness_definition=self.agents["regulator"]["fairness_definition"]
            ))
        else:
            verdicts.append(AgentVerdict(
                agent_id="regulator",
                perspective=self.agents["regulator"]["perspective"],
                verdict="PASS",
                reasoning="Demographic parity appears maintained within acceptable bounds.",
                fairness_definition=self.agents["regulator"]["fairness_definition"]
            ))

        # Data Scientist logic: Cares about data quality/validity
        verdicts.append(AgentVerdict(
            agent_id="data_scientist",
            perspective=self.agents["data_scientist"]["perspective"],
            verdict="PASS" if simulation_results["rural_underrep"] < 50 else "FLAG",
            reasoning="Data is statistically valid for the targeted urban cohort, though generalization is limited.",
            fairness_definition=self.agents["data_scientist"]["fairness_definition"]
        ))

        # Community logic: Sensitive to proxy harms
        if domain_risks.get("proxies"):
            verdicts.append(AgentVerdict(
                agent_id="community",
                perspective=self.agents["community"]["perspective"],
                verdict="BLOCK",
                reasoning=f"Potential proxy harms detected: {', '.join(domain_risks['proxies'])}. Vulnerable groups may be indirectly discriminated against.",
                fairness_definition=self.agents["community"]["fairness_definition"]
            ))
        else:
            verdicts.append(AgentVerdict(
                agent_id="community",
                perspective=self.agents["community"]["perspective"],
                verdict="FLAG",
                reasoning="Lived impact assessment suggests monitoring for intersectional bias is necessary.",
                fairness_definition=self.agents["community"]["fairness_definition"]
            ))

        return verdicts
