"""FEC: free search over federal campaign finance records. Itemized
individual contributions are genuinely public record and often the only free
nationwide source that ties a name to a self-reported address, employer, and
occupation.
https://api.open.fec.gov/developers/
"""
import os

NAME = "fec"
LABEL = "FEC (campaign contributions)"

API_URL = "https://api.open.fec.gov/v1/schedules/schedule_a/"


async def search(client, query: str) -> list[dict]:
    api_key = os.environ.get("FEC_API_KEY", "DEMO_KEY")
    params = {
        "contributor_name": query,
        "api_key": api_key,
        "per_page": 10,
        "sort": "-contribution_receipt_date",
    }

    resp = await client.get(API_URL, params=params, timeout=15)
    resp.raise_for_status()
    data = resp.json()

    results = []
    for item in data.get("results", []):
        name = item.get("contributor_name")
        city = item.get("contributor_city")
        state = item.get("contributor_state")
        amount = item.get("contribution_receipt_amount")
        recipient = item.get("committee", {}).get("name")
        results.append(
            {
                "title": f"{name} → {recipient}" if recipient else name,
                "url": "https://www.fec.gov/data/receipts/?contributor_name="
                + query.replace(" ", "+"),
                "snippet": (
                    f"${amount:,.2f} on {item.get('contribution_receipt_date', 'unknown date')} · "
                    f"{item.get('contributor_employer') or 'employer unknown'} · "
                    f"{item.get('contributor_occupation') or 'occupation unknown'} · "
                    f"{city}, {state}"
                    if amount is not None
                    else f"{city}, {state}"
                ),
                "meta": {
                    "employer": item.get("contributor_employer"),
                    "occupation": item.get("contributor_occupation"),
                    "zip": item.get("contributor_zip"),
                },
            }
        )
    return results
