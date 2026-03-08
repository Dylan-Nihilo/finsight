import pytest
from unittest.mock import MagicMock
from app.services.vector_store import VectorStore


class FakeEmbeddingFunction:
    """Simple deterministic embedding for tests — no API calls needed."""
    def __call__(self, input: list[str]) -> list[list[float]]:
        # Generate a simple hash-based 64-dim vector for each text
        result = []
        for text in input:
            h = hash(text)
            vec = [(h >> i & 0xFF) / 255.0 - 0.5 for i in range(64)]
            result.append(vec)
        return result


@pytest.fixture
def store(tmp_path):
    return VectorStore(persist_dir=str(tmp_path / "chroma"), embedding_fn=FakeEmbeddingFunction())


def test_add_and_query(store):
    chunks = [
        {
            "content": "山东黄金2024年营业收入878.67亿元",
            "metadata": {"company": "山东黄金", "year": 2024, "content_type": "text", "page_numbers": [7], "section": "财务指标"},
        },
        {
            "content": "科大讯飞2024年营业收入232.33亿元",
            "metadata": {"company": "科大讯飞", "year": 2024, "content_type": "text", "page_numbers": [6], "section": "财务指标"},
        },
    ]
    store.add_chunks(chunks)
    results = store.query("山东黄金营业收入", n_results=1)
    assert len(results) == 1
    assert "山东黄金" in results[0]["content"]


def test_query_with_filter(store):
    chunks = [
        {"content": "山东黄金净利润68亿", "metadata": {"company": "山东黄金", "year": 2024, "content_type": "text", "page_numbers": [7], "section": "s"}},
        {"content": "科大讯飞净利润6亿", "metadata": {"company": "科大讯飞", "year": 2024, "content_type": "text", "page_numbers": [6], "section": "s"}},
    ]
    store.add_chunks(chunks)
    results = store.query("净利润", n_results=2, company_filter="科大讯飞")
    assert all("科大讯飞" in r["metadata"]["company"] for r in results)


def test_empty_content_skipped(store):
    chunks = [
        {"content": "", "metadata": {"company": "Test", "year": 2024, "content_type": "text", "page_numbers": [0], "section": ""}},
        {"content": "有内容", "metadata": {"company": "Test", "year": 2024, "content_type": "text", "page_numbers": [0], "section": ""}},
    ]
    store.add_chunks(chunks)
    assert store.collection.count() == 1
