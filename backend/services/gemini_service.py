import google.generativeai as genai
import os
import json

genai.configure(api_key=os.getenv("GEMINI_API_KEY", ""))
model = genai.GenerativeModel("gemini-1.5-flash")


async def get_risk_patterns(submission) -> list[str]:
    if os.getenv("DEMO_MODE") == "true":
        return ["urban_sampling_bias", "survivorship_bias", "proxy_feature_risk"]
    prompt = f"""Domain: {submission.domain}. Use case: {submission.use_case}.
    List 3-5 known bias patterns for this domain as a JSON array of strings. Return ONLY JSON."""
    r = model.generate_content(prompt)
    return json.loads(r.text.strip())
