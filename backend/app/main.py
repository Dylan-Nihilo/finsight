import os
import threading
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.documents import router as documents_router
from app.api import chat as chat_module

# Track initialization state
init_state = {"ready": False, "error": None}


def _init_worker():
    """Run heavy initialization (PDF processing, embeddings) in a background thread."""
    try:
        from app.startup import initialize_services
        rag_service = initialize_services()
        chat_module.rag_service = rag_service
        init_state["ready"] = True
    except Exception as e:
        init_state["error"] = str(e)
        print(f"[startup] ERROR: {e}")


@asynccontextmanager
async def lifespan(app: FastAPI):
    thread = threading.Thread(target=_init_worker, daemon=True)
    thread.start()
    yield


app = FastAPI(title="Financial Report QA API", lifespan=lifespan)

CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(documents_router)
app.include_router(chat_module.router)


@app.get("/health")
async def health_check():
    return {"status": "ok"}


@app.get("/api/status")
async def init_status():
    """Check if RAG service has finished initializing."""
    if init_state["error"]:
        return {"ready": False, "error": init_state["error"]}
    return {"ready": init_state["ready"]}
