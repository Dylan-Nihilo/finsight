# Financial Report QA System — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build an intelligent QA system that answers natural language questions about Chinese listed company annual reports, with data visualization and PDF source citation.

**Architecture:** Monorepo with Python FastAPI backend (RAG pipeline + LLM routing) and Next.js frontend (streaming chat + charts + PDF viewer). PDF processing uses hybrid approach: PyMuPDF for text, pdfplumber for tables, Claude Vision for cross-page tables. Vector storage via ChromaDB.

**Tech Stack:** Python 3.10 / FastAPI / ChromaDB / PyMuPDF / pdfplumber / Anthropic SDK / OpenAI SDK / Next.js 15 / Vercel AI SDK / ECharts / react-pdf

---

## Task 1: Project Scaffolding & Monorepo Setup

**Files:**
- Create: `backend/` directory structure
- Create: `frontend/` via create-next-app
- Create: `data/pdfs/` for source PDFs
- Create: `pyproject.toml` or `requirements.txt`
- Create: `.env.example`
- Create: `.gitignore`

**Step 1: Initialize git and create directory structure**

```bash
cd /Users/dylanthomas/Desktop/projects/enterprise-fin-manager
git init
mkdir -p backend/app/{api,core,services,models}
mkdir -p backend/tests
mkdir -p data/pdfs data/parsed data/cache
```

**Step 2: Create backend dependency file**

Create `backend/requirements.txt`:
```
fastapi==0.115.0
uvicorn[standard]==0.32.0
python-dotenv==1.0.1
anthropic==0.42.0
openai==1.58.0
chromadb==0.5.23
PyMuPDF==1.25.0
pdfplumber==0.11.4
Pillow==11.0.0
httpx==0.28.0
rank-bm25==0.2.2
pydantic==2.10.0
```

**Step 3: Create Python virtual env and install deps**

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

**Step 4: Scaffold Next.js frontend**

```bash
cd /Users/dylanthomas/Desktop/projects/enterprise-fin-manager
pnpm create next-app@latest frontend --typescript --tailwind --eslint --app --src-dir --no-import-alias
cd frontend
pnpm add ai @ai-sdk/react echarts echarts-for-react react-pdf pdfjs-dist
```

**Step 5: Create .env.example and .gitignore**

Create `.env.example`:
```
ANTHROPIC_API_KEY=sk-ant-xxx
OPENAI_API_KEY=sk-xxx
```

Create `.gitignore`:
```
.env
__pycache__/
*.pyc
.venv/
node_modules/
.next/
data/parsed/
data/cache/
backend/.venv/
*.egg-info/
dist/
.DS_Store
```

**Step 6: Copy PDF files to data directory**

```bash
cp "/Users/dylanthomas/Desktop/山东黄金2024年度报告.pdf" data/pdfs/
cp "/Users/dylanthomas/Desktop/科大讯飞2024年度报告.pdf" data/pdfs/
```

**Step 7: Commit**

```bash
git add -A
git commit -m "chore: scaffold monorepo with backend and frontend structure"
```

---

## Task 2: Backend Core — Config, Models, FastAPI App

**Files:**
- Create: `backend/app/__init__.py`
- Create: `backend/app/main.py`
- Create: `backend/app/core/config.py`
- Create: `backend/app/models/schemas.py`
- Test: `backend/tests/test_app.py`

**Step 1: Write the failing test**

Create `backend/tests/__init__.py` (empty) and `backend/tests/test_app.py`:
```python
import httpx
import pytest
from app.main import app

@pytest.mark.anyio
async def test_health_check():
    async with httpx.AsyncClient(app=app, base_url="http://test") as client:
        resp = await client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"
```

**Step 2: Run test to verify it fails**

```bash
cd backend
source .venv/bin/activate
pip install pytest anyio httpx
python -m pytest tests/test_app.py -v
```
Expected: FAIL (cannot import app)

**Step 3: Implement config and app**

Create `backend/app/__init__.py` (empty).

Create `backend/app/core/__init__.py` (empty).

Create `backend/app/core/config.py`:
```python
from pydantic import BaseModel
from dotenv import load_dotenv
import os

load_dotenv()

class Settings(BaseModel):
    anthropic_api_key: str = os.getenv("ANTHROPIC_API_KEY", "")
    openai_api_key: str = os.getenv("OPENAI_API_KEY", "")
    chroma_persist_dir: str = "data/chroma"
    parsed_data_dir: str = "data/parsed"
    pdf_dir: str = "data/pdfs"
    cache_dir: str = "data/cache"

settings = Settings()
```

Create `backend/app/models/__init__.py` (empty).

Create `backend/app/models/schemas.py`:
```python
from pydantic import BaseModel
from typing import Optional

class ChatRequest(BaseModel):
    question: str
    company: Optional[str] = None

class Source(BaseModel):
    company: str
    page: int
    quote: str

class ChartData(BaseModel):
    type: str  # bar, line, pie
    title: str
    labels: list[str]
    values: list[float]
    unit: str = ""

class ChatResponse(BaseModel):
    answer: str
    sources: list[Source] = []
    chart_data: Optional[ChartData] = None
    needs_chart: bool = False
```

Create `backend/app/main.py`:
```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Financial Report QA API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
async def health_check():
    return {"status": "ok"}
```

**Step 4: Run test to verify it passes**

```bash
python -m pytest tests/test_app.py -v
```
Expected: PASS

**Step 5: Commit**

```bash
git add backend/
git commit -m "feat: add FastAPI app with config, schemas, and health endpoint"
```

---

## Task 3: PDF Text Extraction Service

**Files:**
- Create: `backend/app/services/__init__.py`
- Create: `backend/app/services/pdf_parser.py`
- Test: `backend/tests/test_pdf_parser.py`

**Step 1: Write the failing test**

Create `backend/tests/test_pdf_parser.py`:
```python
import pytest
from app.services.pdf_parser import PDFParser

PDF_PATH = "data/pdfs/山东黄金2024年度报告.pdf"

def test_extract_text_from_page():
    parser = PDFParser(PDF_PATH)
    page_text = parser.extract_page_text(page_num=1)  # 0-indexed, page 2 = 重要提示
    assert len(page_text) > 100
    assert "重要提示" in page_text
    parser.close()

def test_extract_metadata():
    parser = PDFParser(PDF_PATH)
    meta = parser.get_metadata()
    assert meta["total_pages"] > 100
    assert "filename" in meta
    parser.close()

def test_detect_table_pages():
    parser = PDFParser(PDF_PATH)
    # Page with financial table (around page 7-10 based on TOC)
    has_table = parser.has_table(page_num=6)
    assert isinstance(has_table, bool)
    parser.close()
```

**Step 2: Run test to verify it fails**

```bash
python -m pytest tests/test_pdf_parser.py -v
```
Expected: FAIL (cannot import PDFParser)

**Step 3: Implement PDFParser**

Create `backend/app/services/__init__.py` (empty).

Create `backend/app/services/pdf_parser.py`:
```python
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
```

**Step 4: Run test to verify it passes**

```bash
python -m pytest tests/test_pdf_parser.py -v
```
Expected: PASS

**Step 5: Commit**

```bash
git add backend/app/services/ backend/tests/test_pdf_parser.py
git commit -m "feat: add PDF parser with text extraction and table detection"
```

---

## Task 4: Document Chunking Service

**Files:**
- Create: `backend/app/services/chunker.py`
- Test: `backend/tests/test_chunker.py`

**Step 1: Write the failing test**

Create `backend/tests/test_chunker.py`:
```python
import pytest
from app.services.chunker import DocumentChunker

def test_chunk_by_sections():
    text = """第二节 公司简介和主要财务指标
一、公司基本信息
公司名称：山东黄金矿业股份有限公司
股票代码：600547
二、主要财务指标
2024年度，公司实现营业收入878.67亿元。
净利润为68.82亿元，同比增长31.44%。"""

    chunker = DocumentChunker(company="山东黄金", year=2024)
    chunks = chunker.chunk_text(text, start_page=5)
    assert len(chunks) >= 2  # at least 2 sections
    assert chunks[0]["metadata"]["company"] == "山东黄金"
    assert chunks[0]["metadata"]["section"] is not None
    assert "page_numbers" in chunks[0]["metadata"]

def test_chunk_table_to_markdown():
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
```

**Step 2: Run test to verify it fails**

```bash
python -m pytest tests/test_chunker.py -v
```
Expected: FAIL

**Step 3: Implement DocumentChunker**

Create `backend/app/services/chunker.py`:
```python
import re
import json
from typing import Optional

# Chinese section header patterns in annual reports
SECTION_PATTERNS = [
    r"^第[一二三四五六七八九十]+节\s+.+",      # 第一节 释义
    r"^[一二三四五六七八九十]+、.+",              # 一、主营业务分析
    r"^（[一二三四五六七八九十]+）.+",            # （一）营业收入
    r"^\d+[、.].+",                               # 1、营业收入构成
]

class DocumentChunker:
    def __init__(self, company: str, year: int, max_chunk_size: int = 1500):
        self.company = company
        self.year = year
        self.max_chunk_size = max_chunk_size

    def _is_section_header(self, line: str) -> bool:
        line = line.strip()
        return any(re.match(p, line) for p in SECTION_PATTERNS)

    def _extract_section_title(self, line: str) -> str:
        return line.strip()

    def chunk_text(self, text: str, start_page: int) -> list[dict]:
        """Split text into semantic chunks based on section headers."""
        lines = text.split("\n")
        chunks = []
        current_chunk_lines = []
        current_section = None

        for line in lines:
            if self._is_section_header(line) and current_chunk_lines:
                # Save current chunk
                content = "\n".join(current_chunk_lines).strip()
                if content:
                    chunks.append(self._make_chunk(
                        content=content,
                        section=current_section,
                        page=start_page,
                        content_type="text",
                    ))
                current_chunk_lines = [line]
                current_section = self._extract_section_title(line)
            else:
                if self._is_section_header(line):
                    current_section = self._extract_section_title(line)
                current_chunk_lines.append(line)

        # Don't forget the last chunk
        if current_chunk_lines:
            content = "\n".join(current_chunk_lines).strip()
            if content:
                chunks.append(self._make_chunk(
                    content=content,
                    section=current_section,
                    page=start_page,
                    content_type="text",
                ))

        return chunks

    def chunk_table(self, table_data: list[list], title: str, page: int) -> dict:
        """Convert a table to a chunk with both markdown and JSON."""
        if not table_data or len(table_data) < 2:
            return self._make_chunk(content="", section=title, page=page, content_type="table")

        headers = [str(h or "") for h in table_data[0]]
        rows = table_data[1:]

        # Build markdown
        md_lines = [f"### {title}", "| " + " | ".join(headers) + " |"]
        md_lines.append("| " + " | ".join(["---"] * len(headers)) + " |")
        for row in rows:
            md_lines.append("| " + " | ".join(str(c or "") for c in row) + " |")
        markdown = "\n".join(md_lines)

        # Build JSON
        table_json = []
        for row in rows:
            row_dict = {}
            for i, h in enumerate(headers):
                row_dict[h] = str(row[i]) if i < len(row) and row[i] else ""
            table_json.append(row_dict)

        chunk = self._make_chunk(
            content=markdown,
            section=title,
            page=page,
            content_type="table",
        )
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
```

**Step 4: Run test to verify it passes**

```bash
python -m pytest tests/test_chunker.py -v
```
Expected: PASS

**Step 5: Commit**

```bash
git add backend/app/services/chunker.py backend/tests/test_chunker.py
git commit -m "feat: add semantic document chunker with table support"
```

---

## Task 5: Vision Table Parser (Cross-Page Tables)

**Files:**
- Create: `backend/app/services/vision_parser.py`
- Test: `backend/tests/test_vision_parser.py`

**Step 1: Write the failing test**

Create `backend/tests/test_vision_parser.py`:
```python
import pytest
from unittest.mock import AsyncMock, patch
from app.services.vision_parser import VisionTableParser

@pytest.mark.anyio
async def test_parse_table_from_image():
    mock_response = {
        "title": "主要财务指标",
        "headers": ["项目", "2024年", "2023年"],
        "rows": [
            ["营业收入(元)", "87,867,000,000", "69,201,000,000"],
        ]
    }

    with patch.object(VisionTableParser, "_call_vision_api", new_callable=AsyncMock, return_value=mock_response):
        parser = VisionTableParser(api_key="test")
        result = await parser.parse_table_images([b"fake_png_bytes"])
        assert result["title"] == "主要财务指标"
        assert len(result["rows"]) == 1
```

**Step 2: Run test to verify it fails**

```bash
python -m pytest tests/test_vision_parser.py -v
```
Expected: FAIL

**Step 3: Implement VisionTableParser**

Create `backend/app/services/vision_parser.py`:
```python
import anthropic
import base64
import json

class VisionTableParser:
    def __init__(self, api_key: str):
        self.client = anthropic.Anthropic(api_key=api_key)

    async def parse_table_images(self, image_bytes_list: list[bytes]) -> dict:
        """Send page images to Claude Vision to extract structured table."""
        return await self._call_vision_api(image_bytes_list)

    async def _call_vision_api(self, image_bytes_list: list[bytes]) -> dict:
        content = []
        for img_bytes in image_bytes_list:
            b64 = base64.b64encode(img_bytes).decode()
            content.append({
                "type": "image",
                "source": {"type": "base64", "media_type": "image/png", "data": b64},
            })

        content.append({
            "type": "text",
            "text": """请将图片中的表格提取为结构化JSON。如果表格跨多页，请合并为一个完整表格。

输出格式:
{
  "title": "表格标题",
  "headers": ["列1", "列2", ...],
  "rows": [["值1", "值2", ...], ...]
}

仅输出JSON，不要其他文字。"""
        })

        response = self.client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=4096,
            messages=[{"role": "user", "content": content}],
        )

        text = response.content[0].text
        # Extract JSON from response
        text = text.strip()
        if text.startswith("```"):
            text = text.split("\n", 1)[1].rsplit("```", 1)[0]
        return json.loads(text)
```

**Step 4: Run test to verify it passes**

```bash
python -m pytest tests/test_vision_parser.py -v
```
Expected: PASS

**Step 5: Commit**

```bash
git add backend/app/services/vision_parser.py backend/tests/test_vision_parser.py
git commit -m "feat: add Vision-based table parser for cross-page tables"
```

---

## Task 6: Embedding & Vector Store Service

**Files:**
- Create: `backend/app/services/vector_store.py`
- Test: `backend/tests/test_vector_store.py`

**Step 1: Write the failing test**

Create `backend/tests/test_vector_store.py`:
```python
import pytest
from app.services.vector_store import VectorStore

@pytest.fixture
def store(tmp_path):
    return VectorStore(persist_dir=str(tmp_path / "chroma"), openai_api_key="test")

def test_add_and_query(store):
    # Mock embedding by using Chroma's default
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
```

**Step 2: Run test to verify it fails**

```bash
python -m pytest tests/test_vector_store.py -v
```
Expected: FAIL

**Step 3: Implement VectorStore**

Create `backend/app/services/vector_store.py`:
```python
import chromadb
from chromadb.config import Settings
import json
from typing import Optional

class VectorStore:
    def __init__(self, persist_dir: str, openai_api_key: str = ""):
        self.client = chromadb.Client(Settings(
            persist_directory=persist_dir,
            anonymized_telemetry=False,
        ))
        self.collection = self.client.get_or_create_collection(
            name="financial_reports",
            metadata={"hnsw:space": "cosine"},
        )
        self._id_counter = self.collection.count()

    def add_chunks(self, chunks: list[dict]):
        """Add document chunks to the vector store."""
        documents = []
        metadatas = []
        ids = []

        for chunk in chunks:
            self._id_counter += 1
            documents.append(chunk["content"])
            # ChromaDB metadata must be str/int/float/bool
            meta = {
                "company": chunk["metadata"]["company"],
                "year": chunk["metadata"]["year"],
                "content_type": chunk["metadata"]["content_type"],
                "page_numbers": json.dumps(chunk["metadata"]["page_numbers"]),
                "section": chunk["metadata"].get("section", ""),
            }
            metadatas.append(meta)
            ids.append(f"chunk_{self._id_counter}")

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
        for i in range(len(results["documents"][0])):
            meta = results["metadatas"][0][i]
            meta["page_numbers"] = json.loads(meta["page_numbers"])
            output.append({
                "content": results["documents"][0][i],
                "metadata": meta,
                "distance": results["distances"][0][i] if results.get("distances") else None,
            })
        return output
```

**Step 4: Run test to verify it passes**

```bash
python -m pytest tests/test_vector_store.py -v
```
Expected: PASS

**Step 5: Commit**

```bash
git add backend/app/services/vector_store.py backend/tests/test_vector_store.py
git commit -m "feat: add ChromaDB vector store with metadata filtering"
```

---

## Task 7: Full PDF Processing Pipeline (Orchestrator)

**Files:**
- Create: `backend/app/services/pipeline.py`
- Test: `backend/tests/test_pipeline.py`

This orchestrator ties together PDFParser + Chunker + VisionParser + VectorStore to process a complete PDF end-to-end.

**Step 1: Write the failing test**

Create `backend/tests/test_pipeline.py`:
```python
import pytest
from unittest.mock import patch, MagicMock
from app.services.pipeline import ProcessingPipeline

def test_detect_company_name():
    pipeline = ProcessingPipeline.__new__(ProcessingPipeline)
    assert pipeline._detect_company("山东黄金2024年度报告.pdf") == "山东黄金"
    assert pipeline._detect_company("科大讯飞2024年度报告.pdf") == "科大讯飞"

def test_detect_year():
    pipeline = ProcessingPipeline.__new__(ProcessingPipeline)
    assert pipeline._detect_year("山东黄金2024年度报告.pdf") == 2024
```

**Step 2: Run test to verify it fails**

```bash
python -m pytest tests/test_pipeline.py -v
```
Expected: FAIL

**Step 3: Implement ProcessingPipeline**

Create `backend/app/services/pipeline.py`:
```python
import re
import json
import os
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

    def process_pdf(self, pdf_path: str) -> dict:
        """Process a complete PDF: extract, chunk, and store."""
        filename = Path(pdf_path).name
        company = self._detect_company(filename)
        year = self._detect_year(filename)

        parser = PDFParser(pdf_path)
        chunker = DocumentChunker(company=company, year=year)
        metadata = parser.get_metadata()

        all_chunks = []
        total_pages = metadata["total_pages"]

        for page_num in range(total_pages):
            # Extract text
            text = parser.extract_page_text(page_num)
            if text.strip():
                text_chunks = chunker.chunk_text(text, start_page=page_num)
                all_chunks.extend(text_chunks)

            # Extract tables
            tables = parser.extract_page_tables(page_num)
            for i, table in enumerate(tables):
                if table and len(table) >= 2:
                    title = f"Page {page_num + 1} Table {i + 1}"
                    table_chunk = chunker.chunk_table(table, title=title, page=page_num)
                    if table_chunk["content"]:
                        all_chunks.append(table_chunk)

        parser.close()

        # Store in vector DB
        self.vector_store.add_chunks(all_chunks)

        # Save parsed data for reference
        save_path = self.parsed_data_dir / f"{company}_{year}_chunks.json"
        serializable = []
        for c in all_chunks:
            serializable.append({
                "content": c["content"][:200] + "..." if len(c["content"]) > 200 else c["content"],
                "metadata": c["metadata"],
            })
        with open(save_path, "w", encoding="utf-8") as f:
            json.dump({"company": company, "year": year, "chunk_count": len(all_chunks), "chunks_preview": serializable[:10]}, f, ensure_ascii=False, indent=2)

        return {
            "company": company,
            "year": year,
            "total_pages": total_pages,
            "chunks_created": len(all_chunks),
        }
```

**Step 4: Run test to verify it passes**

```bash
python -m pytest tests/test_pipeline.py -v
```
Expected: PASS

**Step 5: Commit**

```bash
git add backend/app/services/pipeline.py backend/tests/test_pipeline.py
git commit -m "feat: add PDF processing pipeline orchestrator"
```

---

## Task 8: RAG Retrieval + LLM Generation Service

**Files:**
- Create: `backend/app/services/rag.py`
- Create: `backend/app/services/llm_router.py`
- Test: `backend/tests/test_rag.py`

**Step 1: Write the failing test**

Create `backend/tests/test_rag.py`:
```python
import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from app.services.rag import RAGService

@pytest.mark.anyio
async def test_intent_extraction():
    rag = RAGService.__new__(RAGService)
    rag.llm = MagicMock()
    rag.llm.extract_intent = AsyncMock(return_value={
        "companies": ["山东黄金"],
        "metrics": ["营业收入"],
        "query_type": "factual",
    })
    intent = await rag.llm.extract_intent("山东黄金的营业收入是多少")
    assert "山东黄金" in intent["companies"]

@pytest.mark.anyio
async def test_format_context():
    rag = RAGService.__new__(RAGService)
    chunks = [
        {"content": "营业收入878亿元", "metadata": {"company": "山东黄金", "page_numbers": [7]}},
        {"content": "净利润68亿元", "metadata": {"company": "山东黄金", "page_numbers": [8]}},
    ]
    context = rag._format_context(chunks)
    assert "营业收入878亿元" in context
    assert "[来源: 山东黄金, 第7页]" in context
```

**Step 2: Run test to verify it fails**

```bash
python -m pytest tests/test_rag.py -v
```
Expected: FAIL

**Step 3: Implement LLM Router and RAG Service**

Create `backend/app/services/llm_router.py`:
```python
import anthropic
import openai
import json

class LLMRouter:
    def __init__(self, anthropic_key: str, openai_key: str):
        self.anthropic = anthropic.Anthropic(api_key=anthropic_key)
        self.openai = openai.OpenAI(api_key=openai_key)

    async def extract_intent(self, question: str) -> dict:
        """Use a fast model to understand query intent."""
        response = self.openai.chat.completions.create(
            model="gpt-4o-mini",
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": """分析用户关于财报的问题，提取以下信息并返回JSON:
{
  "companies": ["公司名称列表"],
  "metrics": ["涉及的财务指标"],
  "query_type": "factual|comparison|trend|analysis"
}"""},
                {"role": "user", "content": question},
            ],
            max_tokens=200,
        )
        return json.loads(response.choices[0].message.content)

    def generate_answer(self, question: str, context: str):
        """Use Claude for final answer generation. Returns a stream."""
        return self.anthropic.messages.stream(
            model="claude-sonnet-4-20250514",
            max_tokens=2048,
            system="""你是一个专业的财务分析助手。基于提供的年报原文回答问题。

规则:
1. 只基于提供的原文回答，不要编造数据
2. 引用具体数字时标注来源页码
3. 如果原文不包含答案，明确说明

请用以下JSON格式回答:
{
  "answer": "你的回答文本",
  "sources": [{"company": "公司名", "page": 页码, "quote": "原文引用"}],
  "chart_data": {"type": "bar/line/pie", "title": "图表标题", "labels": [], "values": [], "unit": "单位"} 或 null,
  "needs_chart": true/false
}""",
            messages=[
                {"role": "user", "content": f"参考资料:\n{context}\n\n问题: {question}\n\n请以JSON格式回答:"},
            ],
        )
```

Create `backend/app/services/rag.py`:
```python
from .vector_store import VectorStore
from .llm_router import LLMRouter
from typing import Optional

class RAGService:
    def __init__(self, vector_store: VectorStore, llm: LLMRouter):
        self.vector_store = vector_store
        self.llm = llm

    def _format_context(self, chunks: list[dict]) -> str:
        """Format retrieved chunks into context string for LLM."""
        parts = []
        for chunk in chunks:
            meta = chunk["metadata"]
            pages = meta.get("page_numbers", [])
            company = meta.get("company", "")
            page_str = f"第{pages[0]}页" if pages else ""
            parts.append(f"[来源: {company}, {page_str}]\n{chunk['content']}")
        return "\n\n---\n\n".join(parts)

    async def query(self, question: str, company_filter: Optional[str] = None):
        """Full RAG pipeline: intent → retrieve → generate."""
        # Step 1: Extract intent
        intent = await self.llm.extract_intent(question)

        # Step 2: Determine company filter
        companies = intent.get("companies", [])
        if company_filter:
            companies = [company_filter]

        # Step 3: Retrieve relevant chunks
        all_chunks = []
        if companies:
            for company in companies:
                chunks = self.vector_store.query(question, n_results=4, company_filter=company)
                all_chunks.extend(chunks)
        else:
            all_chunks = self.vector_store.query(question, n_results=6)

        # Step 4: Format context
        context = self._format_context(all_chunks)

        # Step 5: Generate answer (returns stream)
        stream = self.llm.generate_answer(question, context)

        return stream, all_chunks
```

**Step 4: Run test to verify it passes**

```bash
python -m pytest tests/test_rag.py -v
```
Expected: PASS

**Step 5: Commit**

```bash
git add backend/app/services/llm_router.py backend/app/services/rag.py backend/tests/test_rag.py
git commit -m "feat: add RAG service with intent extraction and LLM routing"
```

---

## Task 9: API Endpoints (Chat + Upload + Stream)

**Files:**
- Create: `backend/app/api/__init__.py`
- Create: `backend/app/api/chat.py`
- Create: `backend/app/api/documents.py`
- Modify: `backend/app/main.py` — register routers
- Test: `backend/tests/test_api.py`

**Step 1: Write the failing test**

Create `backend/tests/test_api.py`:
```python
import httpx
import pytest
from unittest.mock import patch, MagicMock
from app.main import app

@pytest.mark.anyio
async def test_list_documents():
    async with httpx.AsyncClient(app=app, base_url="http://test") as client:
        resp = await client.get("/api/documents")
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)

@pytest.mark.anyio
async def test_chat_requires_question():
    async with httpx.AsyncClient(app=app, base_url="http://test") as client:
        resp = await client.post("/api/chat", json={})
    assert resp.status_code == 422  # validation error
```

**Step 2: Run test to verify it fails**

```bash
python -m pytest tests/test_api.py -v
```
Expected: FAIL

**Step 3: Implement API endpoints**

Create `backend/app/api/__init__.py` (empty).

Create `backend/app/api/documents.py`:
```python
from fastapi import APIRouter
from pathlib import Path
from app.core.config import settings

router = APIRouter(prefix="/api/documents", tags=["documents"])

@router.get("")
async def list_documents():
    """List available PDF documents."""
    pdf_dir = Path(settings.pdf_dir)
    if not pdf_dir.exists():
        return []
    docs = []
    for f in pdf_dir.glob("*.pdf"):
        docs.append({"filename": f.name, "size_mb": round(f.stat().st_size / 1024 / 1024, 1)})
    return docs
```

Create `backend/app/api/chat.py`:
```python
from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from app.models.schemas import ChatRequest
import json

router = APIRouter(prefix="/api", tags=["chat"])

# These will be initialized in main.py startup
rag_service = None

@router.post("/chat")
async def chat(request: ChatRequest):
    """Chat endpoint with streaming response."""
    if rag_service is None:
        return {"error": "Service not initialized. Please process documents first."}

    stream, sources = await rag_service.query(
        question=request.question,
        company_filter=request.company,
    )

    async def event_stream():
        with stream as s:
            full_text = ""
            for text in s.text_stream:
                full_text += text
                yield f"data: {json.dumps({'type': 'text', 'content': text})}\n\n"
            # Send sources at the end
            source_data = [
                {"company": c["metadata"].get("company", ""), "page": c["metadata"].get("page_numbers", [0])[0]}
                for c in sources
            ]
            yield f"data: {json.dumps({'type': 'sources', 'content': source_data})}\n\n"
            yield "data: [DONE]\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")
```

Update `backend/app/main.py`:
```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.documents import router as documents_router
from app.api.chat import router as chat_router

app = FastAPI(title="Financial Report QA API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(documents_router)
app.include_router(chat_router)

@app.get("/health")
async def health_check():
    return {"status": "ok"}
```

**Step 4: Run test to verify it passes**

```bash
python -m pytest tests/test_api.py -v
```
Expected: PASS

**Step 5: Commit**

```bash
git add backend/app/api/ backend/app/main.py backend/tests/test_api.py
git commit -m "feat: add chat and documents API endpoints with SSE streaming"
```

---

## Task 10: Startup Script — Process PDFs & Initialize Services

**Files:**
- Create: `backend/app/startup.py`
- Modify: `backend/app/main.py` — add lifespan
- Modify: `backend/app/api/chat.py` — wire rag_service

**Step 1: Implement startup logic**

Create `backend/app/startup.py`:
```python
from pathlib import Path
from app.core.config import settings
from app.services.vector_store import VectorStore
from app.services.pipeline import ProcessingPipeline
from app.services.llm_router import LLMRouter
from app.services.rag import RAGService

def initialize_services() -> RAGService:
    """Initialize all services and process PDFs if not already done."""
    # Init vector store
    vector_store = VectorStore(
        persist_dir=settings.chroma_persist_dir,
        openai_api_key=settings.openai_api_key,
    )

    # Process PDFs if vector store is empty
    if vector_store.collection.count() == 0:
        print("Vector store empty, processing PDFs...")
        pipeline = ProcessingPipeline(
            vector_store=vector_store,
            parsed_data_dir=settings.parsed_data_dir,
        )
        pdf_dir = Path(settings.pdf_dir)
        for pdf_file in pdf_dir.glob("*.pdf"):
            print(f"Processing: {pdf_file.name}")
            result = pipeline.process_pdf(str(pdf_file))
            print(f"  → {result['chunks_created']} chunks created")
    else:
        print(f"Vector store has {vector_store.collection.count()} chunks, skipping PDF processing.")

    # Init LLM router
    llm = LLMRouter(
        anthropic_key=settings.anthropic_api_key,
        openai_key=settings.openai_api_key,
    )

    # Init RAG service
    rag = RAGService(vector_store=vector_store, llm=llm)
    return rag
```

Update `backend/app/main.py` to add lifespan and wire services:
```python
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.documents import router as documents_router
from app.api import chat as chat_module
from app.startup import initialize_services

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: process PDFs and init services
    rag_service = initialize_services()
    chat_module.rag_service = rag_service
    yield

app = FastAPI(title="Financial Report QA API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(documents_router)
app.include_router(chat_module.router)

@app.get("/health")
async def health_check():
    return {"status": "ok"}
```

**Step 2: Manual test — run the server**

```bash
cd backend
source .venv/bin/activate
# Create .env with real API keys first
uvicorn app.main:app --reload --port 8000
```

Visit `http://localhost:8000/health` and `http://localhost:8000/api/documents` to verify.

**Step 3: Commit**

```bash
git add backend/app/startup.py backend/app/main.py
git commit -m "feat: add startup initialization and PDF processing on first run"
```

---

## Task 11: Next.js Frontend — Chat UI with Streaming

**Files:**
- Modify: `frontend/src/app/page.tsx`
- Create: `frontend/src/app/layout.tsx` (update)
- Create: `frontend/src/components/ChatMessage.tsx`
- Create: `frontend/src/components/ChatInput.tsx`
- Create: `frontend/src/lib/api.ts`

**Step 1: Create API helper**

Create `frontend/src/lib/api.ts`:
```typescript
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export async function* streamChat(question: string, company?: string) {
  const resp = await fetch(`${API_BASE}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, company }),
  });

  const reader = resp.body?.getReader();
  const decoder = new TextDecoder();
  if (!reader) return;

  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) {
      if (line.startsWith("data: ")) {
        const data = line.slice(6);
        if (data === "[DONE]") return;
        yield JSON.parse(data);
      }
    }
  }
}

export async function listDocuments() {
  const resp = await fetch(`${API_BASE}/api/documents`);
  return resp.json();
}
```

**Step 2: Create ChatMessage component**

Create `frontend/src/components/ChatMessage.tsx`:
```tsx
interface Source {
  company: string;
  page: number;
}

interface Props {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
}

export default function ChatMessage({ role, content, sources }: Props) {
  return (
    <div className={`flex ${role === "user" ? "justify-end" : "justify-start"} mb-4`}>
      <div
        className={`max-w-[80%] rounded-2xl px-4 py-3 ${
          role === "user"
            ? "bg-blue-600 text-white"
            : "bg-gray-100 text-gray-900"
        }`}
      >
        <p className="whitespace-pre-wrap">{content}</p>
        {sources && sources.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {sources.map((s, i) => (
              <span
                key={i}
                className="inline-block rounded bg-blue-50 px-2 py-0.5 text-xs text-blue-700 cursor-pointer hover:bg-blue-100"
              >
                {s.company} · 第{s.page}页
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
```

**Step 3: Create ChatInput component**

Create `frontend/src/components/ChatInput.tsx`:
```tsx
"use client";
import { useState, KeyboardEvent } from "react";

interface Props {
  onSend: (message: string) => void;
  disabled?: boolean;
}

export default function ChatInput({ onSend, disabled }: Props) {
  const [input, setInput] = useState("");

  const handleSend = () => {
    if (!input.trim() || disabled) return;
    onSend(input.trim());
    setInput("");
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex gap-2 border-t bg-white p-4">
      <textarea
        className="flex-1 resize-none rounded-xl border border-gray-300 px-4 py-3 focus:border-blue-500 focus:outline-none"
        rows={1}
        placeholder="输入你的问题，例如：山东黄金2024年营业收入是多少？"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={handleKeyDown}
        disabled={disabled}
      />
      <button
        className="rounded-xl bg-blue-600 px-6 py-3 text-white hover:bg-blue-700 disabled:opacity-50"
        onClick={handleSend}
        disabled={disabled || !input.trim()}
      >
        发送
      </button>
    </div>
  );
}
```

**Step 4: Build main chat page**

Replace `frontend/src/app/page.tsx`:
```tsx
"use client";
import { useState } from "react";
import ChatMessage from "@/components/ChatMessage";
import ChatInput from "@/components/ChatInput";
import { streamChat } from "@/lib/api";

interface Message {
  role: "user" | "assistant";
  content: string;
  sources?: { company: string; page: number }[];
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const handleSend = async (question: string) => {
    setMessages((prev) => [...prev, { role: "user", content: question }]);
    setIsLoading(true);

    let assistantContent = "";
    let sources: { company: string; page: number }[] = [];

    // Add empty assistant message
    setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

    try {
      for await (const event of streamChat(question)) {
        if (event.type === "text") {
          assistantContent += event.content;
          setMessages((prev) => {
            const updated = [...prev];
            updated[updated.length - 1] = {
              role: "assistant",
              content: assistantContent,
            };
            return updated;
          });
        } else if (event.type === "sources") {
          sources = event.content;
          setMessages((prev) => {
            const updated = [...prev];
            updated[updated.length - 1] = {
              role: "assistant",
              content: assistantContent,
              sources,
            };
            return updated;
          });
        }
      }
    } catch (error) {
      setMessages((prev) => {
        const updated = [...prev];
        updated[updated.length - 1] = {
          role: "assistant",
          content: "抱歉，请求出错了。请确保后端服务已启动。",
        };
        return updated;
      });
    }

    setIsLoading(false);
  };

  return (
    <div className="flex h-screen flex-col bg-white">
      <header className="border-b px-6 py-4">
        <h1 className="text-xl font-semibold">企业财报智能问答</h1>
        <p className="text-sm text-gray-500">支持山东黄金、科大讯飞 2024 年度报告</p>
      </header>
      <main className="flex-1 overflow-y-auto p-6">
        {messages.length === 0 && (
          <div className="flex h-full items-center justify-center text-gray-400">
            <div className="text-center">
              <p className="text-lg">试试问这些问题：</p>
              <div className="mt-4 flex flex-col gap-2">
                {[
                  "山东黄金2024年的营业收入和净利润分别是多少？",
                  "科大讯飞的研发费用占营收比例是多少？",
                  "对比两家公司的资产负债率",
                ].map((q) => (
                  <button
                    key={q}
                    className="rounded-lg border px-4 py-2 text-sm text-gray-600 hover:bg-gray-50"
                    onClick={() => handleSend(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
        {messages.map((msg, i) => (
          <ChatMessage key={i} {...msg} />
        ))}
      </main>
      <ChatInput onSend={handleSend} disabled={isLoading} />
    </div>
  );
}
```

**Step 5: Test frontend starts**

```bash
cd frontend
pnpm dev
```
Visit `http://localhost:3000` — should see the chat UI.

**Step 6: Commit**

```bash
git add frontend/
git commit -m "feat: add Next.js chat UI with streaming support"
```

---

## Task 12: End-to-End Integration Test

**Step 1: Start backend**

```bash
cd backend
source .venv/bin/activate
# Ensure .env has real API keys
uvicorn app.main:app --reload --port 8000
```

Wait for PDF processing to complete (first run).

**Step 2: Start frontend**

```bash
cd frontend
pnpm dev
```

**Step 3: Test queries**

Visit `http://localhost:3000` and test:
1. "山东黄金2024年的营业收入是多少？" → Should return specific number with source
2. "科大讯飞的净利润" → Should return with page citation
3. "对比两家公司的营收" → Should return comparison

**Step 4: Fix any issues found, then commit**

```bash
git add -A
git commit -m "fix: integration fixes from end-to-end testing"
```

---

## Summary

| Task | Component | Estimated Complexity |
|------|-----------|---------------------|
| 1 | Project scaffolding | Low |
| 2 | FastAPI core setup | Low |
| 3 | PDF text extraction | Medium |
| 4 | Document chunking | Medium |
| 5 | Vision table parser | Medium |
| 6 | Vector store | Medium |
| 7 | Processing pipeline | Medium |
| 8 | RAG + LLM routing | High |
| 9 | API endpoints | Medium |
| 10 | Startup & wiring | Low |
| 11 | Next.js chat UI | Medium |
| 12 | E2E integration | Medium |
