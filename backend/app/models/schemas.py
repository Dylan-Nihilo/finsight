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
