from pathlib import Path
from .vector_store import VectorStore
from .llm_router import LLMRouter
from app.core.config import settings
from typing import Optional


class RAGService:
    def __init__(self, vector_store: VectorStore, llm: LLMRouter):
        self.vector_store = vector_store
        self.llm = llm
        self.doc_summary = self._build_doc_summary()

    def _build_doc_summary(self) -> str:
        """Build a summary of all available documents for the LLM's awareness."""
        pdf_dir = Path(settings.pdf_dir)
        if not pdf_dir.exists():
            return "系统中暂无文档。"

        docs = []
        for f in sorted(pdf_dir.glob("*.pdf")):
            size_mb = round(f.stat().st_size / 1024 / 1024, 1)
            docs.append(f"- {f.name}（{size_mb} MB）")

        chunk_count = self.vector_store.collection.count()

        lines = [
            f"系统中共有 {len(docs)} 份文档，已建立 {chunk_count} 个检索片段：",
            *docs,
        ]
        return "\n".join(lines)

    def _filter_by_distance(self, chunks: list[dict], threshold: float, min_keep: int = 3) -> list[dict]:
        """Keep at least min_keep results; drop others beyond the distance threshold."""
        if not chunks:
            return chunks
        filtered = []
        for i, chunk in enumerate(chunks):
            if i < min_keep:
                filtered.append(chunk)
            elif chunk.get("distance") is not None and chunk["distance"] <= threshold:
                filtered.append(chunk)
        return filtered

    def _format_context(self, chunks: list[dict]) -> str:
        """Format retrieved chunks into context string for LLM."""
        parts = []
        for i, chunk in enumerate(chunks):
            meta = chunk["metadata"]
            pages = meta.get("page_numbers", [])
            company = meta.get("company", "")
            page_list = ", ".join(str(p + 1) for p in pages)
            content_type = meta.get("content_type", "text")
            header = f"【文档{i+1}】公司: {company} | 页码: 第{page_list}页 | 类型: {content_type}"
            parts.append(f"{header}\n{chunk['content']}")
        return "\n\n===\n\n".join(parts)

    def query(self, question: str, company_filter: Optional[str] = None, history: list[dict] | None = None):
        """Full RAG pipeline: intent → retrieve → generate."""
        # Step 1: Extract intent (no history — keep fast/cheap)
        intent = self.llm.extract_intent(question)

        # Short-circuit: chitchat doesn't need RAG
        if intent.get("query_type") == "chitchat":
            stream = self.llm.generate_chitchat_stream(question, self.doc_summary, history=history)
            return stream, []

        # Step 2: Determine company filter
        companies = intent.get("companies", [])
        if company_filter:
            companies = [company_filter]

        # Step 3: Retrieve relevant chunks (fetch more, filter later)
        all_chunks = []
        if companies:
            for company in companies:
                chunks = self.vector_store.query(question, n_results=12, company_filter=company)
                all_chunks.extend(chunks)
        else:
            all_chunks = self.vector_store.query(question, n_results=15)

        # Filter: keep top 5, drop the rest if distance > threshold
        all_chunks = self._filter_by_distance(all_chunks, threshold=0.75, min_keep=5)

        # Step 4: Format context
        context = self._format_context(all_chunks)

        # Step 5: Generate answer (returns stream)
        stream = self.llm.generate_answer_stream(question, context, self.doc_summary, history=history)

        return stream, all_chunks
