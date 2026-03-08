import re
import json
from typing import Optional

# Major section headers (节 level) — used to track which section we're in
MAJOR_SECTION = re.compile(r"^第[一二三四五六七八九十]+节\s+(.+)")


class DocumentChunker:
    def __init__(self, company: str, year: int, chunk_pages: int = 2):
        self.company = company
        self.year = year
        self.chunk_pages = chunk_pages  # group N pages per chunk

    def chunk_pages_text(self, pages_text: list[tuple[int, str]]) -> list[dict]:
        """Chunk by grouping consecutive pages. Each chunk = N pages of text.

        pages_text: list of (page_num, text) tuples
        """
        chunks = []
        current_section = None

        for i in range(0, len(pages_text), self.chunk_pages):
            group = pages_text[i:i + self.chunk_pages]
            combined_text = ""
            page_nums = []

            for page_num, text in group:
                # Track section headers
                for line in text.split("\n"):
                    m = MAJOR_SECTION.match(line.strip())
                    if m:
                        current_section = f"第{line.strip().split('第')[1]}" if "第" in line else line.strip()

                combined_text += text + "\n"
                page_nums.append(page_num)

            content = combined_text.strip()
            if len(content) < 20:  # skip near-empty pages
                continue

            chunks.append({
                "content": content,
                "metadata": {
                    "company": self.company,
                    "year": self.year,
                    "section": current_section,
                    "page_numbers": page_nums,
                    "content_type": "text",
                },
                "table_json": None,
            })

        return chunks

    def chunk_table(self, table_data: list[list], title: str, page: int) -> dict:
        """Convert a table to a chunk with both markdown and JSON."""
        if not table_data or len(table_data) < 2:
            return self._make_chunk(content="", section=title, page=page, content_type="table")

        headers = [str(h or "") for h in table_data[0]]
        rows = table_data[1:]

        md_lines = [f"### {title}", "| " + " | ".join(headers) + " |"]
        md_lines.append("| " + " | ".join(["---"] * len(headers)) + " |")
        for row in rows:
            md_lines.append("| " + " | ".join(str(c or "") for c in row) + " |")
        markdown = "\n".join(md_lines)

        table_json = []
        for row in rows:
            row_dict = {}
            for i, h in enumerate(headers):
                row_dict[h] = str(row[i]) if i < len(row) and row[i] else ""
            table_json.append(row_dict)

        chunk = self._make_chunk(content=markdown, section=title, page=page, content_type="table")
        chunk["table_json"] = table_json
        return chunk

    def _make_chunk(self, content: str, section: Optional[str], page: int, content_type: str) -> dict:
        return {
            "content": content,
            "metadata": {
                "company": self.company,
                "year": self.year,
                "section": section,
                "page_numbers": [page],
                "content_type": content_type,
            },
            "table_json": None,
        }
