from app.services.chunker import DocumentChunker


def test_chunk_pages_text():
    pages = [
        (5, "第二节 公司简介和主要财务指标\n公司名称：山东黄金"),
        (6, "营业收入 82,517,993,538.30 元\n净利润 2,951,551,189.32 元"),
        (7, "第三节 管理层讨论与分析\n一、经营情况讨论"),
        (8, "公司黄金产量同比增长15%"),
    ]
    chunker = DocumentChunker(company="山东黄金", year=2024, chunk_pages=2)
    chunks = chunker.chunk_pages_text(pages)
    assert len(chunks) == 2  # 2 groups of 2 pages
    assert chunks[0]["metadata"]["company"] == "山东黄金"
    assert chunks[0]["metadata"]["page_numbers"] == [5, 6]
    assert "营业收入" in chunks[0]["content"]
    assert "82,517,993,538" in chunks[0]["content"]


def test_chunk_table():
    table_data = [
        ["项目", "2024年", "2023年"],
        ["营业收入", "878.67亿", "692.01亿"],
        ["净利润", "68.82亿", "52.36亿"],
    ]
    chunker = DocumentChunker(company="山东黄金", year=2024)
    chunk = chunker.chunk_table(table_data, title="主要财务指标", page=7)
    assert chunk["metadata"]["content_type"] == "table"
    assert "营业收入" in chunk["content"]
    assert chunk["table_json"] is not None
    assert len(chunk["table_json"]) == 2


def test_skip_short_pages():
    pages = [
        (0, ""),
        (1, "short"),  # < 20 chars
        (2, "这是一段有意义的内容，包含足够多的文字来通过最小长度检查"),
    ]
    chunker = DocumentChunker(company="Test", year=2024, chunk_pages=1)
    chunks = chunker.chunk_pages_text(pages)
    assert len(chunks) == 1
