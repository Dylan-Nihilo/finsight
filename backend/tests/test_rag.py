from app.services.rag import RAGService


def test_format_context():
    rag = RAGService.__new__(RAGService)
    chunks = [
        {"content": "营业收入878亿元", "metadata": {"company": "山东黄金", "page_numbers": [6]}},
        {"content": "净利润68亿元", "metadata": {"company": "山东黄金", "page_numbers": [7]}},
    ]
    context = rag._format_context(chunks)
    assert "营业收入878亿元" in context
    assert "山东黄金" in context
    assert "第7页" in context
    assert "===" in context
