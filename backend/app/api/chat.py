from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from app.models.schemas import ChatRequest
import json

router = APIRouter(prefix="/api", tags=["chat"])

# Initialized during app startup via lifespan
rag_service = None


@router.post("/chat")
async def chat(request: ChatRequest):
    """Chat endpoint with SSE streaming response."""
    if rag_service is None:
        return {"error": "Service not initialized. Please wait for PDF processing to complete."}

    history = [{"role": h.role, "content": h.content} for h in request.history]
    stream, sources = rag_service.query(
        question=request.question,
        company_filter=request.company,
        history=history,
    )

    def event_stream():
        for text in stream:
            yield f"data: {json.dumps({'type': 'text', 'content': text}, ensure_ascii=False)}\n\n"

        # Send sources at the end
        source_data = []
        for c in sources:
            pages = c["metadata"].get("page_numbers", [0])
            source_data.append({
                "company": c["metadata"].get("company", ""),
                "page": pages[0] + 1 if pages else 0,
            })
        yield f"data: {json.dumps({'type': 'sources', 'content': source_data}, ensure_ascii=False)}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")
