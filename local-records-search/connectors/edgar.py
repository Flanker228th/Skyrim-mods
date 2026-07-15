"""SEC EDGAR: free full-text + company search. Useful for due diligence on
anyone tied to a public company (executives, insiders, filers).
https://www.sec.gov/edgar/search-index
"""
import xml.etree.ElementTree as ET

NAME = "edgar"
LABEL = "SEC EDGAR (public company filings)"

# Official, long-standing EDGAR company-search endpoint with an Atom output
# mode. No API key, but SEC requires a descriptive User-Agent on all requests.
API_URL = "https://www.sec.gov/cgi-bin/browse-edgar"

ATOM_NS = {"a": "http://www.w3.org/2005/Atom"}


async def search(client, query: str) -> list[dict]:
    params = {
        "action": "getcompany",
        "company": query,
        "type": "",
        "dateb": "",
        "owner": "include",
        "count": "10",
        "output": "atom",
    }
    headers = {"User-Agent": "local-records-search personal-use contact@example.com"}

    resp = await client.get(API_URL, params=params, headers=headers, timeout=15)
    resp.raise_for_status()

    try:
        root = ET.fromstring(resp.text)
    except ET.ParseError:
        return []

    results = []
    for entry in root.findall("a:entry", ATOM_NS)[:10]:
        title_el = entry.find("a:title", ATOM_NS)
        link_el = entry.find("a:link", ATOM_NS)
        summary_el = entry.find("a:summary", ATOM_NS)
        title = title_el.text if title_el is not None else None
        url = link_el.get("href") if link_el is not None else None
        summary = summary_el.text if summary_el is not None else ""
        results.append(
            {
                "title": title,
                "url": url,
                "snippet": (summary or "").strip()[:200],
                "meta": {},
            }
        )
    return results
