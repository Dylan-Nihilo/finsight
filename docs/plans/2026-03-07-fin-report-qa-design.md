# Enterprise Financial Report Intelligent QA System

## Overview
An intelligent QA system for Chinese A-share listed company annual reports, supporting natural language queries with data visualization and source citation.

## Target
- Technical PoC + Client-facing Demo
- Initial data: SD Gold (600547) + iFlytek (002230) 2024 annual reports

## Tech Stack
- **Frontend**: Next.js + Vercel AI SDK + ECharts/Recharts + PDF viewer
- **Backend**: FastAPI (Python)
- **LLMs**: Claude API (vision parsing, complex analysis) + OpenAI GPT-4o (quick queries, structured output)
- **Embedding**: OpenAI text-embedding-3-small
- **Vector Store**: Chroma (local, good for PoC)
- **PDF Parsing**: PyMuPDF (text) + pdfplumber (tables) + Claude Vision (cross-page tables)

## Architecture

```
Next.js Frontend (Chat UI + Charts + PDF Viewer)
        │ REST / SSE Stream
FastAPI Backend (RAG Pipeline + LLM Router + Chart Generator)
        │
Data Layer (Chroma Vector DB + SQLite Doc Store + Page Image Cache)
```

## PDF Processing Strategy (Hybrid)
1. **Narrative text** → PyMuPDF extract → semantic chunking by section headers
2. **Single-page tables** → pdfplumber structured extraction → JSON + Markdown
3. **Cross-page tables** → page screenshots → Claude Vision → merged structured table

## Chunk Metadata Schema
```json
{
  "content": "...",
  "metadata": {
    "company": "山东黄金",
    "year": 2024,
    "section": "第二节 公司简介和主要财务指标",
    "page_numbers": [7, 8],
    "content_type": "text|table",
    "keywords": ["营业收入", "净利润"]
  }
}
```

## Query Pipeline
1. Intent understanding (GPT-4o-mini) → extract company, metric, query type
2. Hybrid retrieval: metadata filter + semantic search + BM25 keyword search
3. Rerank top results
4. LLM generation → structured JSON output (answer + sources + chart_data)

## LLM Routing
| Task | Model | Reason |
|------|-------|--------|
| Table Vision parsing | Claude | 200K context, multi-page |
| Complex analysis QA | Claude | Long context for more chunks |
| Simple value queries | GPT-4o | Fast, stable structured output |
| Intent/Rerank | GPT-4o-mini | Cheap, sufficient |
| Embedding | OpenAI | text-embedding-3-small |

## Frontend Features
- Streaming chat with Vercel AI SDK
- Auto-generated charts (bar, line, pie) from structured response
- PDF viewer with page-level source citation links
- Multi-company comparison support
