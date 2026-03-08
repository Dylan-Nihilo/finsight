from fastapi import APIRouter
from pathlib import Path
from app.core.config import settings

router = APIRouter(prefix="/api/documents", tags=["documents"])


@router.get("")
async def list_documents():
    """List available PDF documents."""
    pdf_dir = Path(settings.pdf_dir)
    if not pdf_dir.exists():
        return []
    docs = []
    for f in pdf_dir.glob("*.pdf"):
        docs.append({
            "filename": f.name,
            "size_mb": round(f.stat().st_size / 1024 / 1024, 1),
        })
    return docs
