"""CourtListener: free search over federal (and many state) court dockets
and opinions, backed by the RECAP archive. Good for checking if someone/some
business has federal litigation history.
https://www.courtlistener.com/help/api/rest/
"""
import os

NAME = "courtlistener"
LABEL = "CourtListener (court dockets & opinions)"

API_URL = "https://www.courtlistener.com/api/rest/v4/search/"


async def search(client, query: str) -> list[dict]:
    params = {"q": query, "type": "r", "order_by": "score desc"}
    headers = {}
    token = os.environ.get("COURTLISTENER_TOKEN")
    if token:
        headers["Authorization"] = f"Token {token}"

    resp = await client.get(API_URL, params=params, headers=headers, timeout=15)
    resp.raise_for_status()
    data = resp.json()

    results = []
    for item in data.get("results", [])[:10]:
        case_name = item.get("caseName") or item.get("case_name")
        url_path = item.get("absolute_url")
        results.append(
            {
                "title": case_name,
                "url": f"https://www.courtlistener.com{url_path}" if url_path else None,
                "snippet": (
                    f"{item.get('court', 'Unknown court')} · "
                    f"filed {item.get('dateFiled', item.get('date_filed', 'unknown'))} · "
                    f"docket #{item.get('docketNumber', item.get('docket_number', 'n/a'))}"
                ),
                "meta": {
                    "status": item.get("status"),
                    "judge": item.get("judge"),
                },
            }
        )
    return results
