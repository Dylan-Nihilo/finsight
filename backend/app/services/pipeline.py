import re
import json
from pathlib import Path
from .pdf_parser import PDFParser
from .chunker import DocumentChunker
from .vector_store import VectorStore


class ProcessingPipeline:
    def __init__(self, vector_store: VectorStore, parsed_data_dir: str = "data/parsed"):
        self.vector_store = vector_store
        self.parsed_data_dir = Path(parsed_data_dir)
        self.parsed_data_dir.mkdir(parents=True, exist_ok=True)

    def _detect_company(self, filename: str) -> str:
        match = re.match(r"(.+?)(\d{4})年", filename)
        return match.group(1) if match else "Unknown"

    def _detect_year(self, filename: str) -> int:
        match = re.search(r"(\d{4})年", filename)
        return int(match.group(1)) if match else 0

    def _extract_table_title(self, page_text: str, table: list, page_num: int, table_idx: int) -> str:
        """Try to extract a meaningful title from the page text near the table."""
        lines = [l.strip() for l in page_text.split("\n") if l.strip()]
        # Look for lines that look like table titles (short, often end with certain patterns)
        candidates = []
        for line in lines:
            # Skip very long or very short lines
            if len(line) < 4 or len(line) > 60:
                continue
            # Skip lines that are pure numbers
            if re.match(r'^[\d,.\s%]+$', line):
                continue
            # Good title patterns: contain Chinese, end with punctuation-free text
            if re.search(r'[\u4e00-\u9fff]', line):
                candidates.append(line)

        # Try to find a title that contains keywords related to table headers
        if table and table[0]:
            first_header = str(table[0][0] or "")
            for c in candidates:
                if first_header and first_header in c:
                    return c

        # Use the last short candidate before the table data would appear
        if candidates:
            # Pick the most title-like candidate (often contains structural markers)
            for c in candidates:
                if any(kw in c for kw in ["情况", "构成", "变动", "明细", "主要", "分析", "对比", "项目"]):
                    return c
            return candidates[0]

        return f"第{page_num + 1}页 表格{table_idx + 1}"

    def process_pdf(self, pdf_path: str) -> dict:
        """Process a complete PDF: extract text page by page, group into chunks, store."""
        filename = Path(pdf_path).name
        company = self._detect_company(filename)
        year = self._detect_year(filename)

        parser = PDFParser(pdf_path)
        chunker = DocumentChunker(company=company, year=year, chunk_pages=2)
        metadata = parser.get_metadata()
        total_pages = metadata["total_pages"]

        # Extract all pages text
        pages_text = []
        for page_num in range(total_pages):
            text = parser.extract_page_text(page_num)
            if text.strip():
                pages_text.append((page_num, text))

        # Chunk by grouping pages (2 pages per chunk keeps financial tables intact)
        all_chunks = chunker.chunk_pages_text(pages_text)

        # Also extract structured tables separately, with context from page text
        for page_num in range(total_pages):
            tables = parser.extract_page_tables(page_num)
            if not tables:
                continue
            # Get page text to find table titles/context
            page_text = parser.extract_page_text(page_num)
            for i, table in enumerate(tables):
                if table and len(table) >= 2:
                    title = self._extract_table_title(page_text, table, page_num, i)
                    table_chunk = chunker.chunk_table(table, title=title, page=page_num)
                    if table_chunk["content"]:
                        # Prepend page context so embedding captures semantics
                        context_lines = [l.strip() for l in page_text.split("\n") if l.strip() and len(l.strip()) > 4]
                        context_prefix = " | ".join(context_lines[:5])  # First 5 meaningful lines
                        table_chunk["content"] = f"[{company} {year}年报 第{page_num+1}页] {context_prefix}\n\n{table_chunk['content']}"
                        all_chunks.append(table_chunk)

        parser.close()

        # Store in vector DB
        self.vector_store.add_chunks(all_chunks)

        # Save summary
        save_path = self.parsed_data_dir / f"{company}_{year}_summary.json"
        with open(save_path, "w", encoding="utf-8") as f:
            json.dump({
                "company": company,
                "year": year,
                "total_pages": total_pages,
                "chunk_count": len(all_chunks),
            }, f, ensure_ascii=False, indent=2)

        return {
            "company": company,
            "year": year,
            "total_pages": total_pages,
            "chunks_created": len(all_chunks),
        }
