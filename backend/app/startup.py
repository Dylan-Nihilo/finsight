from pathlib import Path
from app.core.config import settings
from app.services.vector_store import VectorStore, OpenAIEmbeddingFunction
from app.services.pipeline import ProcessingPipeline
from app.services.llm_router import LLMRouter
from app.services.rag import RAGService


def initialize_services() -> RAGService:
    """Initialize all services and process PDFs if not already done."""
    embedding_fn = OpenAIEmbeddingFunction(
        api_key=settings.embedding_api_key,
        base_url=settings.embedding_base_url,
        model=settings.embedding_model,
    )
    vector_store = VectorStore(
        persist_dir=settings.chroma_persist_dir,
        embedding_fn=embedding_fn,
    )

    # Process PDFs if vector store is empty
    if vector_store.collection.count() == 0:
        print("[startup] Vector store empty, processing PDFs...")
        pipeline = ProcessingPipeline(
            vector_store=vector_store,
            parsed_data_dir=settings.parsed_data_dir,
        )
        pdf_dir = Path(settings.pdf_dir)
        for pdf_file in pdf_dir.glob("*.pdf"):
            print(f"[startup] Processing: {pdf_file.name}")
            result = pipeline.process_pdf(str(pdf_file))
            print(f"[startup]   -> {result['chunks_created']} chunks from {result['total_pages']} pages")
    else:
        print(f"[startup] Vector store has {vector_store.collection.count()} chunks, skipping processing.")

    llm = LLMRouter(
        api_key=settings.llm_api_key,
        base_url=settings.llm_base_url,
    )

    rag = RAGService(vector_store=vector_store, llm=llm)
    print("[startup] RAG service ready.")
    return rag
