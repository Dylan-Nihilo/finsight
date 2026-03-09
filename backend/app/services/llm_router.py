import openai
import json
from typing import Generator


class LLMRouter:
    def __init__(self, api_key: str, base_url: str):
        self.client = openai.OpenAI(api_key=api_key, base_url=base_url)
        self.model_main = "gpt-5"
        self.model_fast = "gpt-5.1-codex-mini"

    @staticmethod
    def _build_history_messages(history: list[dict], max_turns: int = 5) -> list[dict]:
        """Convert recent history into OpenAI message format, capped at max_turns."""
        msgs = [{"role": h["role"], "content": h["content"]} for h in history]
        # Keep only the last max_turns * 2 messages (each turn = user + assistant)
        return msgs[-(max_turns * 2):]

    def extract_intent(self, question: str) -> dict:
        """Use a fast model to extract query intent. Must use stream=True."""
        stream = self.client.chat.completions.create(
            model=self.model_fast,
            messages=[
                {"role": "system", "content": """分析用户的输入，提取以下信息并返回纯JSON（不要markdown包裹）:
{
  "companies": ["公司名称列表"],
  "metrics": ["涉及的财务指标"],
  "query_type": "factual|comparison|trend|analysis|chitchat"
}
规则：
- 公司名称只允许 "山东黄金" 和 "科大讯飞"。如果问题未指定公司，返回空列表。
- 如果用户的输入不是关于财报/公司/财务的问题（比如打招呼、闲聊、测试），query_type 设为 "chitchat"。"""},
                {"role": "user", "content": question},
            ],
            max_tokens=200,
            stream=True,
        )

        # Collect streamed response
        full_text = ""
        for chunk in stream:
            delta = chunk.choices[0].delta
            if delta.content:
                full_text += delta.content

        # Parse JSON from response
        full_text = full_text.strip()
        if full_text.startswith("```"):
            full_text = full_text.split("\n", 1)[1].rsplit("```", 1)[0].strip()

        try:
            return json.loads(full_text)
        except json.JSONDecodeError:
            return {"companies": [], "metrics": [], "query_type": "factual"}

    def generate_chitchat_stream(self, question: str, doc_summary: str = "", history: list[dict] | None = None) -> Generator[str, None, None]:
        """Handle non-document queries like greetings or chitchat."""
        system = f"""你是 FinSight 财报智能助手。友好简短地回复用户，并在合适时提示你可以帮助分析财报数据。用中文回复。

当前系统文档概况：
{doc_summary}"""
        history_msgs = self._build_history_messages(history or [])
        stream = self.client.chat.completions.create(
            model=self.model_fast,
            messages=[
                {"role": "system", "content": system},
                *history_msgs,
                {"role": "user", "content": question},
            ],
            max_tokens=256,
            stream=True,
        )
        for chunk in stream:
            delta = chunk.choices[0].delta
            if delta.content:
                yield delta.content

    def generate_answer_stream(self, question: str, context: str, doc_summary: str = "", history: list[dict] | None = None) -> Generator[str, None, None]:
        """Stream answer generation using main model. Yields text chunks."""
        system = f"""你是一个专业的财务分析助手。基于提供的年报原文回答问题。

当前系统文档概况：
{doc_summary}

规则:
1. 只基于提供的原文回答，不要编造数据
2. 每个数据必须标注其所在的来源文档编号和页码，格式如 [公司名，第X页]
3. 重要：数据和页码必须来自同一个文档片段，不要把一个片段的数字配上另一个片段的页码
4. 如果原文不包含答案，明确说明
5. 回答简洁专业，用中文
6. 可使用 Markdown 格式（加粗、表格、列表）让回答更清晰"""
        history_msgs = self._build_history_messages(history or [])
        stream = self.client.chat.completions.create(
            model=self.model_main,
            messages=[
                {"role": "system", "content": system},
                *history_msgs,
                {"role": "user", "content": f"参考资料:\n{context}\n\n问题: {question}"},
            ],
            max_tokens=2048,
            stream=True,
        )

        for chunk in stream:
            delta = chunk.choices[0].delta
            if delta.content:
                yield delta.content
