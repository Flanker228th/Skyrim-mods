"""OpenCorporates: free search over business entity registrations worldwide.

Useful for due diligence: confirms a company is actually registered, who its
officers are, its status (active/dissolved), and registered address.
https://api.opencorporates.com/documentation/API-Reference
"""
import os

NAME = "opencorporates"
LABEL = "OpenCorporates (business registrations)"

API_URL = "https://api.opencorporates.com/v0.4/companies/search"


async def search(client, query: str) -> list[dict]:
    params = {"q": query, "format": "json", "per_page": 10}
    token = os.environ.get("OPENCORPORATES_TOKEN")
    if token:
        params["api_token"] = token

    resp = await client.get(API_URL, params=params, timeout=15)
    resp.raise_for_status()
    data = resp.json()

    results = []
    for item in data.get("results", {}).get("companies", []):
        c = item.get("company", {})
        officers = c.get("officers") or []
        officer_names = ", ".join(
            o.get("officer", {}).get("name", "") for o in officers if o.get("officer")
        )
        results.append(
            {
                "title": c.get("name"),
                "url": c.get("opencorporates_url"),
                "snippet": (
                    f"{c.get('company_type', 'Company')} · "
                    f"{c.get('jurisdiction_code', '').upper()} · "
                    f"status: {c.get('current_status', 'unknown')} · "
                    f"incorporated {c.get('incorporation_date', 'unknown')}"
                ),
                "meta": {
                    "company_number": c.get("company_number"),
                    "registered_address": c.get("registered_address_in_full"),
                    "officers": officer_names or None,
                },
            }
        )
    return results
