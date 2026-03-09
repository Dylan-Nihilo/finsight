# FinSight — 财报智能问答系统

基于 RAG（Retrieval-Augmented Generation）架构的企业年报问答系统。用户上传 PDF 年报后，系统自动解析、切片、向量化，然后通过自然语言对话精准提取财务数据，所有回答均标注来源页码。

## 技术栈

| 层 | 技术 |
|---|------|
| 后端框架 | FastAPI 0.115 + Uvicorn |
| 前端框架 | Next.js 16 + React 19 + TypeScript |
| 向量数据库 | ChromaDB (cosine / HNSW) |
| Embedding | text-embedding-3-large (OpenAI-compatible API) |
| LLM | gpt-5 (主模型) + gpt-5.1-codex-mini (快速模型) |
| PDF 解析 | PyMuPDF + pdfplumber |
| UI 样式 | Tailwind CSS 4 + CSS 变量设计系统 |

---

## 项目结构

```
enterprise-fin-manager/
├── backend/
│   └── app/
│       ├── main.py              # FastAPI 入口，lifespan 管理
│       ├── startup.py           # 服务初始化（PDF 处理 → 向量入库）
│       ├── core/config.py       # Pydantic Settings，环境变量
│       ├── api/
│       │   ├── chat.py          # POST /api/chat — SSE 流式响应
│       │   └── documents.py     # GET /api/documents — 文档列表
│       ├── models/schemas.py    # 请求/响应 schema
│       └── services/
│           ├── rag.py           # RAG 管线编排
│           ├── llm_router.py    # 双模型 LLM 路由
│           ├── vector_store.py  # ChromaDB 封装
│           ├── pipeline.py      # PDF 处理管线
│           ├── pdf_parser.py    # PDF 文本 + 表格提取
│           └── chunker.py       # 文档切片策略
├── frontend/
│   └── src/
│       ├── app/                 # Next.js App Router 页面
│       ├── components/
│       │   ├── chat/            # ChatMessage, ChatInput, MarkdownRenderer
│       │   ├── layout/          # AppShell, Sidebar, ChatHeader
│       │   └── shared/          # FinSightMark (logo)
│       ├── hooks/               # useChat, useConversations, useHealthCheck
│       └── lib/                 # api.ts, types.ts, animations.ts
├── data/
│   ├── pdfs/                    # 放入 PDF 年报
│   ├── chroma/                  # ChromaDB 持久化（自动生成）
│   └── parsed/                  # 文档元数据缓存（自动生成）
├── scripts/                     # 部署脚本（systemd, 健康检查）
└── docs/DEPLOYMENT.md           # 部署指南
```

---

## 系统架构

### 数据流全景

```
PDF 年报  ──→  pdf_parser  ──→  chunker  ──→  embedding API  ──→  ChromaDB
                (PyMuPDF +       (2页/片段,      (text-embedding      (cosine,
                pdfplumber)      表格单独切)     -3-large, batch=64)   HNSW)
```

```
用户提问  ──→  意图提取  ──→  向量检索  ──→  上下文拼装  ──→  LLM 生成  ──→  SSE 流式输出
              (快速模型)     (ChromaDB)    (带来源标注)     (主模型)       (前端实时渲染)
```

---

## 核心实现详解

### 1. PDF 处理管线

**入口：** `backend/app/services/pipeline.py`

启动时后台线程扫描 `data/pdfs/`，对每个 PDF 执行：

```python
# pdf_parser.py — 双引擎提取
PyMuPDF  →  逐页提取文本（page.get_text()）
pdfplumber →  检测并提取表格（page.extract_tables()）
```

```python
# chunker.py — 切片策略
class DocumentChunker:
    chunk_pages = 2  # 每 2 页合并为一个 chunk

    # 文本切片：按页分组，跟踪「第X节」section header
    def chunk_pages_text(pages_text) → list[dict]

    # 表格切片：转为 Markdown + JSON 双格式存储
    def chunk_table(table_data, title, page) → dict
```

**设计决策：** 选择 2 页/chunk 而非按段落切分——因为年报表格经常跨页，2 页分组能完整保留表格上下文。表格额外存 JSON 是为了未来图表生成预留结构化数据。

### 2. 向量存储

**文件：** `backend/app/services/vector_store.py`

```python
class VectorStore:
    # ChromaDB 持久化，cosine 距离，HNSW 索引
    collection = client.get_or_create_collection(
        name="financial_reports",
        metadata={"hnsw:space": "cosine"}
    )

    # 自定义 embedding function，batch=64 防止 API 限流
    class OpenAIEmbeddingFunction:
        def __call__(self, input: list[str]) -> list[list[float]]:
            for i in range(0, len(input), 64):
                batch = input[i:i+64]
                resp = client.embeddings.create(input=batch, model=model)
```

每个 chunk 的 metadata 包含 `company`、`year`、`content_type`、`page_numbers`、`section`，检索时可按公司过滤。

### 3. RAG 管线

**文件：** `backend/app/services/rag.py`

整个 `query()` 方法是一条 5 步管线：

```
Step 1: 意图提取（快速模型，200 tokens）
        ↓ 解析出 companies, metrics, query_type
Step 2: 路由判断
        ├── chitchat → 直接 LLM 回复（跳过检索）
        └── factual/comparison/trend → 继续
Step 3: 向量检索
        ├── 有公司名 → 按公司过滤，每家取 12 条
        └── 无公司名 → 全局取 15 条
Step 4: 距离过滤
        保留至少 5 条，其余按 distance > 0.75 阈值裁剪
Step 5: 拼装上下文 → 流式生成
```

```python
# 上下文格式化 — 每个片段带完整来源标注
def _format_context(chunks):
    # 【文档1】公司: 山东黄金 | 页码: 第42页 | 类型: text
    # （原文内容...）
```

**关键决策：意图提取不带历史。** 因为它只需要从当前问题中抽取公司名和指标名，不需要对话上下文。这样保持低延迟（快速模型 + 200 token 上限）。

### 4. 双模型 LLM 路由

**文件：** `backend/app/services/llm_router.py`

```python
class LLMRouter:
    model_main = "gpt-5"              # 回答生成（2048 tokens）
    model_fast = "gpt-5.1-codex-mini" # 意图提取（200 tokens）+ 闲聊

    # 意图提取 → JSON 输出
    def extract_intent(question) → dict

    # 回答生成 → Python Generator，yield 文本片段
    def generate_answer_stream(question, context, doc_summary, history)

    # 闲聊 → 同样是 Generator
    def generate_chitchat_stream(question, doc_summary, history)
```

所有 LLM 调用都使用 `stream=True`，返回 Python Generator，由 API 层逐 chunk 通过 SSE 推送到前端。

### 5. 多轮对话记忆

历史消息的传递链：

```
前端 useChat.ts                    后端 chat.py
    ↓ messagesRef.current              ↓ request.history
    ↓ 过滤 streaming/error 消息        ↓ 转为 dict 列表
    ↓ 构建 history 数组                ↓
    ↓                                  ↓ rag.py — 透传
    ↓ streamChat(question,             ↓ llm_router.py — 注入到 messages 数组
    ↓   undefined, history)            ↓
    ↓                               [system, ...history, user]
```

```python
# llm_router.py — 历史截断
@staticmethod
def _build_history_messages(history, max_turns=5):
    msgs = [{"role": h["role"], "content": h["content"]} for h in history]
    return msgs[-(max_turns * 2):]  # 最多 5 轮 = 10 条消息
```

**前端侧的 ref 模式：** `messagesRef` 是一个 `useRef` 持续跟踪最新 messages 状态。这样 `send` 回调不需要把 `messages` 加入 dependency array（那会导致每次消息更新都重建回调），同时又能读到最新快照。

### 6. SSE 流式传输

**后端（chat.py）→ 前端（api.ts）**

```python
# chat.py — Server-Sent Events
def event_stream():
    for chunk in stream:          # LLM Generator
        yield f"data: {json.dumps({'type': 'text', 'content': chunk})}\n\n"
    yield f"data: {json.dumps({'type': 'sources', 'content': sources_list})}\n\n"
    yield "data: [DONE]\n\n"

return StreamingResponse(event_stream(), media_type="text/event-stream")
```

```typescript
// api.ts — Async Generator 解析 SSE
export async function* streamChat(question, company?, history?) {
  const reader = resp.body?.getReader();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";      // 保留不完整的行
    for (const line of lines) {
      if (line.startsWith("data: ")) {
        const data = line.slice(6);
        if (data === "[DONE]") return;
        yield JSON.parse(data);      // { type: "text"|"sources", content }
      }
    }
  }
}
```

**为什么用 SSE 而非 WebSocket？** SSE 是单向推送，刚好匹配 LLM 流式输出的场景。比 WebSocket 简单得多——不需要心跳、重连逻辑，后端用标准 HTTP 响应即可。

### 7. Markdown 渲染 + 引用徽章

**文件：** `frontend/src/components/chat/MarkdownRenderer.tsx`

核心难题：`[山东黄金，第42页]` 这种引用标记看起来像 Markdown 链接 `[text](url)`，会被 `react-markdown` 误解析。

**解法：预处理 → HTML 注入**

```typescript
// 第一步：正则替换为 HTML 标签（在 Markdown 解析之前）
function preprocessCitations(text: string): string {
  return text.replace(
    /\[([^[\]]+?)[，,]\s*第(\d+)页\]/g,
    '<cite data-company="$1" data-page="$2"></cite>'
  );
}

// 第二步：react-markdown + rehype-raw 允许内联 HTML 通过
<ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw]}>

// 第三步：自定义组件映射，把 <cite> 渲染为样式化徽章
components = {
  cite: (props) => (
    <span className="rounded border ...">
      {props["data-company"]}
      <span>p.{props["data-page"]}</span>
    </span>
  ),
  table: ...,  // 带边框滚动容器
  code: ...,   // 区分行内/块级代码
}
```

### 8. 前端状态管理

没有 Redux/Zustand——纯 React hooks + localStorage：

```
useHealthCheck  →  轮询 /health → /api/status → /api/documents
                   状态机: connecting → indexing → loading-documents → ready

useConversations  →  localStorage CRUD
                     每个对话: { id, title, messages, createdAt, updatedAt }

useChat  →  消息状态 + 流式处理
            send() → streamChat() → 逐 chunk setState → onPersist → localStorage
```

**会话持久化是纯客户端的**——没有后端存储。刷新页面对话还在，换设备就没了。对于内部工具来说足够。

### 9. 设计系统

黑白极简风，通过 CSS 变量驱动，在 `globals.css` 中定义：

```css
--ink: #0A0A0B          /* 主文字 */
--ink-secondary          /* 副文字 */
--ink-muted / --ink-faint
--surface / --surface-raised / --surface-sunken
--border / --border-active
```

字体：Space Grotesk（标题/数字）+ Noto Sans SC（正文），兼顾中英文排版。

---

## 快速启动

### 前置条件

- Python 3.10+
- Node.js 18+ / pnpm
- OpenAI-compatible API key（用于 LLM 和 Embedding）

### 1. 环境变量

```bash
cp .env.example .env
# 编辑 .env，填入 API key
```

### 2. 后端

```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt

# 放入 PDF 年报
cp your-reports/*.pdf ../data/pdfs/

# 启动（首次启动会自动处理 PDF 并建立向量索引）
uvicorn app.main:app --reload --port 8000
```

### 3. 前端

```bash
cd frontend
pnpm install
pnpm dev
```

访问 `http://localhost:3000`，等待右上角状态变为 "Ready" 即可开始提问。

---

## API

| 端点 | 方法 | 说明 |
|------|------|------|
| `/health` | GET | 存活探针 |
| `/api/status` | GET | RAG 服务就绪状态 |
| `/api/documents` | GET | 已加载的 PDF 列表 |
| `/api/chat` | POST | 问答（SSE 流式响应） |

### POST /api/chat

```json
{
  "question": "山东黄金的短期借款是多少？",
  "company": null,
  "history": [
    { "role": "user", "content": "你好" },
    { "role": "assistant", "content": "你好！我是 FinSight..." }
  ]
}
```

SSE 响应格式：

```
data: {"type": "text", "content": "根据年报数据，"}
data: {"type": "text", "content": "山东黄金的短期借款为..."}
data: {"type": "sources", "content": [{"company": "山东黄金", "page": 42}]}
data: [DONE]
```

---

## 部署

详见 [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)，支持三种方式：

- **systemd 直接部署** — 适合单机
- **Docker Compose** — 开发/测试
- **Docker + Nginx** — 生产环境（SSL, 反向代理）
