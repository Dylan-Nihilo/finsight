import chromadb
import chromadb.utils.embedding_functions as ef
import json
import openai
from typing import Optional


class OpenAIEmbeddingFunction(ef.EmbeddingFunction):
    """Custom embedding function that calls an OpenAI-compatible API."""

    def __init__(self, api_key: str, base_url: str, model: str):
        self._client = openai.OpenAI(api_key=api_key, base_url=base_url)
        self._model = model

    def __call__(self, input: list[str]) -> list[list[float]]:
        # Batch in groups of 64 to avoid API limits
        all_embeddings = []
        for i in range(0, len(input), 64):
            batch = input[i:i + 64]
            resp = self._client.embeddings.create(input=batch, model=self._model)
            all_embeddings.extend([d.embedding for d in resp.data])
        return all_embeddings


class VectorStore:
    def __init__(self, persist_dir: str, embedding_fn: Optional[OpenAIEmbeddingFunction] = None):
        self.client = chromadb.PersistentClient(path=persist_dir)
        self._embedding_fn = embedding_fn
        self.collection = self.client.get_or_create_collection(
            name="financial_reports",
            metadata={"hnsw:space": "cosine"},
            embedding_function=self._embedding_fn,
        )
        self._id_counter = self.collection.count()

    def add_chunks(self, chunks: list[dict]):
        """Add document chunks to the vector store."""
        documents = []
        metadatas = []
        ids = []

        for chunk in chunks:
            if not chunk["content"].strip():
                continue
            self._id_counter += 1
            documents.append(chunk["content"])
            meta = {
                "company": chunk["metadata"]["company"],
                "year": chunk["metadata"]["year"],
                "content_type": chunk["metadata"]["content_type"],
                "page_numbers": json.dumps(chunk["metadata"]["page_numbers"]),
                "section": chunk["metadata"].get("section") or "",
            }
            metadatas.append(meta)
            ids.append(f"chunk_{self._id_counter}")

        if documents:
            self.collection.add(documents=documents, metadatas=metadatas, ids=ids)

    def query(
        self,
        query_text: str,
        n_results: int = 5,
        company_filter: Optional[str] = None,
    ) -> list[dict]:
        """Query the vector store with optional metadata filters."""
        where = None
        if company_filter:
            where = {"company": company_filter}

        results = self.collection.query(
            query_texts=[query_text],
            n_results=n_results,
            where=where,
        )

        output = []
        if not results["documents"] or not results["documents"][0]:
            return output

        for i in range(len(results["documents"][0])):
            meta = results["metadatas"][0][i]
            meta["page_numbers"] = json.loads(meta["page_numbers"])
            output.append({
                "content": results["documents"][0][i],
                "metadata": meta,
                "distance": results["distances"][0][i] if results.get("distances") else None,
            })
        return output
