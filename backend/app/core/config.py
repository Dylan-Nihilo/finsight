from pydantic import BaseModel
from dotenv import load_dotenv
from pathlib import Path
import os

load_dotenv()

# Project root is one level up from backend/
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent.parent


class Settings(BaseModel):
    llm_api_key: str = os.getenv("LLM_API_KEY", "")
    llm_base_url: str = os.getenv("LLM_BASE_URL", "https://api-vip.codex-for.me/v1")
    embedding_api_key: str = os.getenv("EMBEDDING_API_KEY", "")
    embedding_base_url: str = os.getenv("EMBEDDING_BASE_URL", "https://yunwu.ai/v1")
    embedding_model: str = os.getenv("EMBEDDING_MODEL", "text-embedding-3-large")
    chroma_persist_dir: str = str(PROJECT_ROOT / "data" / "chroma")
    parsed_data_dir: str = str(PROJECT_ROOT / "data" / "parsed")
    pdf_dir: str = str(PROJECT_ROOT / "data" / "pdfs")
    cache_dir: str = str(PROJECT_ROOT / "data" / "cache")


settings = Settings()
