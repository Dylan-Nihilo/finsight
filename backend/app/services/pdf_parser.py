import fitz  # PyMuPDF
import pdfplumber
from pathlib import Path


class PDFParser:
    def __init__(self, pdf_path: str):
        self.pdf_path = Path(pdf_path)
        self.doc = fitz.open(str(self.pdf_path))
        self.plumber = pdfplumber.open(str(self.pdf_path))

    def get_metadata(self) -> dict:
        return {
            "filename": self.pdf_path.name,
            "total_pages": len(self.doc),
        }

    def extract_page_text(self, page_num: int) -> str:
        """Extract text from a specific page (0-indexed)."""
        page = self.doc[page_num]
        return page.get_text()

    def extract_page_tables(self, page_num: int) -> list[list[list[str]]]:
        """Extract tables from a page using pdfplumber. Returns list of tables."""
        page = self.plumber.pages[page_num]
        tables = page.extract_tables()
        return tables if tables else []

    def has_table(self, page_num: int) -> bool:
        """Check if a page contains a table."""
        page = self.plumber.pages[page_num]
        tables = page.extract_tables()
        return bool(tables)

    def page_to_image(self, page_num: int, dpi: int = 200) -> bytes:
        """Render a page to PNG image bytes for Vision model."""
        page = self.doc[page_num]
        pix = page.get_pixmap(dpi=dpi)
        return pix.tobytes("png")

    def close(self):
        self.doc.close()
        self.plumber.close()

    def __enter__(self):
        return self

    def __exit__(self, *args):
        self.close()
