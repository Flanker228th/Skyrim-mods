import asyncio
import json
from pathlib import Path

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, Query
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

import db
from connectors import ALL_CONNECTORS

load_dotenv()

BASE_DIR = Path(__file__).parent
DIRECTORY_PATH = BASE_DIR / "data" / "directory.json"

app = FastAPI(title="Local Records Search")
app.mount("/static", StaticFiles(directory=BASE_DIR / "static"), name="static")


@app.on_event("startup")
def on_startup():
    db.init_db()


@app.get("/")
def index():
    return FileResponse(BASE_DIR / "static" / "index.html")


async def _run_connector(connector, client, query: str) -> dict:
    cached = db.cache_get(connector.NAME, query)
    if cached is not None:
        return {"source": connector.NAME, "label": connector.LABEL, "status": "ok",
                "cached": True, "results": cached}
    try:
        results = await connector.search(client, query)
        db.cache_set(connector.NAME, query, results)
        return {"source": connector.NAME, "label": connector.LABEL, "status": "ok",
                "cached": False, "results": results}
    except httpx.HTTPStatusError as exc:
        return {"source": connector.NAME, "label": connector.LABEL, "status": "error",
                "cached": False, "results": [],
                "error": f"{exc.response.status_code} from source"}
    except Exception as exc:  # noqa: BLE001 - surface any connector failure, don't crash the whole search
        return {"source": connector.NAME, "label": connector.LABEL, "status": "error",
                "cached": False, "results": [], "error": str(exc)}


@app.get("/api/search")
async def search(q: str = Query(..., min_length=2)):
    db.log_search(q)
    async with httpx.AsyncClient() as client:
        tasks = [_run_connector(c, client, q) for c in ALL_CONNECTORS]
        sources = await asyncio.gather(*tasks)
    return JSONResponse({"query": q, "sources": sources})


@app.get("/api/directory")
def directory():
    return JSONResponse(json.loads(DIRECTORY_PATH.read_text()))


@app.get("/api/history")
def history():
    return JSONResponse(db.recent_searches())


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app:app", host="127.0.0.1", port=8420, reload=True)
