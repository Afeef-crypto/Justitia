import numpy as np
from models.schemas import GroupUnderrepresentation, ProxyRisk

DEMOGRAPHIC_BASELINES = {
    "healthcare": {
        "rural_population": 0.65,
        "urban_population": 0.35,
        "low_income": 0.60,
        "elderly_60plus": 0.10,
        "women": 0.49,
        "tribal": 0.086,
    },
    "hiring": {
        "women_in_tech": 0.26,
        "age_50_plus": 0.15,
        "non_metro": 0.55,
        "sc_st": 0.25,
    },
}

PROXY_RISKS = {
    "zip_code": ("socioeconomic_status", 0.82),
    "hospital_name": ("urban_rural", 0.78),
    "years_of_experience": ("age", 0.73),
    "distance_from_hospital": ("rural_population", 0.69),
}


def run_monte_carlo(sampling_plan: str, domain: str, sensitive_attributes: list, n: int = 10000) -> dict:
    baselines = DEMOGRAPHIC_BASELINES.get(domain, DEMOGRAPHIC_BASELINES["healthcare"])

    urban_bias = any(
        word in sampling_plan.lower()
        for word in ["urban", "city", "metro", "hyderabad", "bangalore", "mumbai"]
    )
    hospital_private = any(
        word in sampling_plan.lower()
        for word in ["private", "corporate", "apollo", "fortis"]
    )

    results = []

    for group, base_rate in baselines.items():
        samples = []
        for _ in range(n):
            effective_rate = base_rate
            if urban_bias and "rural" in group:
                effective_rate *= np.random.uniform(0.3, 0.5)
            if urban_bias and "low_income" in group:
                effective_rate *= np.random.uniform(0.45, 0.65)
            if hospital_private and "low_income" in group:
                effective_rate *= np.random.uniform(0.2, 0.4)

            samples.append(np.random.binomial(1000, min(effective_rate, 1.0)) / 1000)

        sampled_rate = np.mean(samples)
        underrep_pct = round(((sampled_rate - base_rate) / base_rate) * 100, 1)
        confidence = round(1 - np.std(samples) / (base_rate + 0.001), 2)
        confidence = max(0.5, min(0.99, confidence))

        results.append(
            GroupUnderrepresentation(
                group=group.replace("_", " "),
                underrepresentation_pct=underrep_pct,
                confidence=confidence,
            )
        )

    proxy_results = []
    for feature in ["zip_code", "hospital_name", "distance_from_hospital"]:
        if feature in PROXY_RISKS:
            proxy_for, corr = PROXY_RISKS[feature]
            proxy_results.append(
                ProxyRisk(feature=feature, proxy_for=proxy_for, correlation=corr)
            )

    avg_underrep = np.mean([abs(r.underrepresentation_pct) for r in results])
    representation_score = max(0, 1 - (avg_underrep / 100))

    return {
        "underrepresented_groups": results,
        "proxy_risks": proxy_results,
        "overall_representation_score": round(float(representation_score), 2),
        "simulation_confidence": 0.81,
        "n_simulations": n,
    }


def run_monte_carlo_with_fetched_data(
    sampling_plan: str,
    domain: str,
    sensitive_attributes: list,
    fetched_groups: list,
    n: int = 10000
) -> dict:
    """
    Same as run_monte_carlo() but uses fetched demographic data
    instead of hardcoded DEMOGRAPHIC_BASELINES.
    fetched_groups: list of dicts with keys 'group' and 'population_share'
    """
    dynamic_baselines = {g["group"]: g["population_share"] for g in fetched_groups}

    urban_bias = any(w in sampling_plan.lower()
                     for w in ["urban", "city", "metro", "hyderabad", "bangalore", "private"])

    results = []
    for group, base_rate in dynamic_baselines.items():
        samples = []
        for _ in range(n):
            effective_rate = base_rate
            if urban_bias and "rural" in group:
                effective_rate *= np.random.uniform(0.3, 0.5)
            if urban_bias and "low_income" in group:
                effective_rate *= np.random.uniform(0.45, 0.65)
            samples.append(np.random.binomial(1000, min(effective_rate, 1.0)) / 1000)

        sampled_rate = np.mean(samples)
        underrep_pct = round(((sampled_rate - base_rate) / base_rate) * 100, 1)
        confidence = round(max(0.5, min(0.99, 1 - np.std(samples) / (base_rate + 0.001))), 2)

        results.append(GroupUnderrepresentation(
            group=group.replace("_", " "),
            underrepresentation_pct=underrep_pct,
            confidence=confidence
        ))

    proxy_results = [
        ProxyRisk(feature=f, proxy_for=p, correlation=c)
        for f, (p, c) in PROXY_RISKS.items()
    ]

    avg_underrep = np.mean([abs(r.underrepresentation_pct) for r in results]) if results else 0

    return {
        "underrepresented_groups": results,
        "proxy_risks": proxy_results,
        "overall_representation_score": round(max(0, 1 - avg_underrep / 100), 2),
        "simulation_confidence": 0.85,
        "n_simulations": n
    }
