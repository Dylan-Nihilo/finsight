import pytest
from pathlib import Path
from app.services.pdf_parser import PDFParser

PDF_DIR = Path(__file__).resolve().parent.parent.parent / "data" / "pdfs"
SD_GOLD = str(PDF_DIR / "山东黄金2024年度报告.pdf")


@pytest.fixture
def parser():
    p = PDFParser(SD_GOLD)
    yield p
    p.close()


def test_metadata(parser):
    meta = parser.get_metadata()
    assert meta["total_pages"] > 100
    assert "山东黄金" in meta["filename"]


def test_extract_text(parser):
    # Page 2 (0-indexed=1) should have content
    text = parser.extract_page_text(1)
    assert len(text) > 50


def test_has_table(parser):
    result = parser.has_table(6)
    assert isinstance(result, bool)


def test_page_to_image(parser):
    img = parser.page_to_image(0, dpi=72)
    assert isinstance(img, bytes)
    assert len(img) > 1000  # should be a real PNG
    assert img[:4] == b'\x89PNG'


def test_context_manager():
    with PDFParser(SD_GOLD) as p:
        meta = p.get_metadata()
        assert meta["total_pages"] > 0
