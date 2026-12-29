"""
main.py — FastAPI application entrypoint for Battle Tanks.

Serves:
  - REST API at /api/...
  - WebSocket at /ws/game
  - Static frontend files at /
"""

from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles

from .api import router as api_router
from .ws import ws_router

app = FastAPI(
    title="Battle Tanks",
    description="Battle City recreation — Construction + Play mode",
    version="1.0.0",
)

# CORS — allow all origins for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Game files (HTML, JS, CSS, sounds) change often while the games are worked on.
# "no-cache" makes the browser ask every time whether a file changed (a quick
# check with its ETag), so a normal reload always shows the newest version.
@app.middleware("http")
async def no_cache_game_files(request, call_next):
    response = await call_next(request)
    if not request.url.path.startswith("/api"):
        response.headers["Cache-Control"] = "no-cache"
    return response


# Mount API and WebSocket routers
app.include_router(api_router)
app.include_router(ws_router)

_project_root = Path(__file__).resolve().parent.parent
_ext_sprites_dir = _project_root / "ext_sprites"
_ext_sprites_dir.mkdir(parents=True, exist_ok=True)
app.mount(
    "/assets/custom_tiles",
    StaticFiles(directory=str(_ext_sprites_dir)),
    name="custom_tiles",
)

# The address with nothing after it opens Mega Monsters (V2). The first game,
# Mega Tanks, is still at /index.html.
@app.get("/", include_in_schema=False)
async def open_v2():
    return RedirectResponse("/v2/")


# Serve frontend static files — must be last so API routes take priority
_frontend_dir = _project_root / "frontend"
if _frontend_dir.exists():
    app.mount("/", StaticFiles(directory=str(_frontend_dir), html=True), name="frontend")

if __name__ == "__main__":
    import os
    import uvicorn
    # NOTE: Chrome blocks some ports (including 6666) as unsafe.
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run("backend.main:app", host="0.0.0.0", port=port, reload=True)
