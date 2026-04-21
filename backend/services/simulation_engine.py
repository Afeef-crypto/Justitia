import numpy as np

class SimulationEngine:
    def __init__(self):
        # Base rates for demo (Healthcare India)
        self.population_stats = {
            "rural": 0.65, # 65% rural
            "urban": 0.35,
            "low_income": 0.40,
            "high_income": 0.60,
            "gender_split": {"male": 0.52, "female": 0.48}
        }

    def run_monte_carlo(self, sampling_plan: str, n_iterations: int = 1000):
        # Logic to simulate demographic distribution based on sampling plan
        # For demo purposes, we simulate underrepresentation
        
        # Example: If sampling urban hospitals in Hyderabad
        if "urban" in sampling_plan.lower() or "hyderabad" in sampling_plan.lower():
            simulated_rural = np.random.normal(0.20, 0.05, n_iterations) # Urban hospitals have only 20% rural patients
            simulated_low_income = np.random.normal(0.25, 0.05, n_iterations)
        else:
            simulated_rural = np.random.normal(0.60, 0.05, n_iterations)
            simulated_low_income = np.random.normal(0.40, 0.05, n_iterations)

        return {
            "rural_underrep": (self.population_stats["rural"] - np.mean(simulated_rural)) * 100,
            "low_income_underrep": (self.population_stats["low_income"] - np.mean(simulated_low_income)) * 100,
            "confidence_interval": [np.percentile(simulated_rural, 5), np.percentile(simulated_rural, 95)]
        }
