import google.generativeai as genai
import httpx
import os, json, re

genai.configure(api_key=os.getenv("GEMINI_API_KEY", ""))


async def get_risk_patterns(submission) -> list:
    prompt = f"""Domain: {submission.domain}. Use case: {submission.use_case}.
List 3-5 known bias patterns for this domain as a JSON array of strings. Return ONLY a JSON array, no explanation."""

    if os.getenv("OPENROUTER_API_KEY"):
        try:
            async with httpx.AsyncClient(timeout=20) as client:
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
        except Exception as e:
            print(f"[gemini_service] OpenRouter failed: {e}")

    if os.getenv("GEMINI_API_KEY"):
        try:
            model = genai.GenerativeModel("gemini-2.0-flash")
            r = model.generate_content(prompt)
            return json.loads(re.sub(r'```json|```', '', r.text.strip()).strip())
        except Exception as e:
            print(f"[gemini_service] Gemini failed: {e}")

    return ["urban_sampling_bias", "survivorship_bias", "proxy_feature_risk"]
