# backend/main.py
import os
import re
import numpy as np
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, model_validator
from sentence_transformers import SentenceTransformer  # type: ignore

from parent_child import (
    DEFAULT_SEPARATORS,
    build_parent_child_index,
    retrieve_parent_contexts,
)

DEFAULT_CORS_ORIGINS = (
    "http://localhost:3000,"
    "http://127.0.0.1:3000,"
    "http://localhost:5173,"
    "http://127.0.0.1:5173"
)


def get_cors_origins() -> list[str]:
    """Parse comma-separated CORS origins from the CORS_ORIGINS env var."""
    raw = os.getenv("CORS_ORIGINS", DEFAULT_CORS_ORIGINS)
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


app = FastAPI(title="Semantic Chunking API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_origins(),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Chargement unique du modèle au démarrage du serveur (évite de le recharger à chaque requête)
model = SentenceTransformer("all-MiniLM-L6-v2")


# --- Modèles existants (/api/chunk) ---


class ChunkRequest(BaseModel):
    text: str = Field(..., min_length=10)
    percentile_threshold: int = Field(default=85, ge=50, le=99)
    buffer_size: int = Field(default=1, ge=0, le=3)


# --- Modèles pour les nouveaux endpoints ---


class FixedChunkRequest(BaseModel):
    text: str = Field(..., min_length=1)
    chunk_size: int = Field(default=200, ge=20, le=10000)
    overlap: int = Field(default=20, ge=0, le=9999)

    @model_validator(mode="after")
    def check_overlap_lt_chunk_size(self) -> "FixedChunkRequest":
        if self.overlap >= self.chunk_size:
            raise ValueError("overlap must be strictly less than chunk_size")
        return self


class FixedChunkItem(BaseModel):
    id: int
    text: str
    start: int
    end: int


class FixedChunkResponse(BaseModel):
    chunks: list[FixedChunkItem]
    total_chunks: int


class RecursiveChunkRequest(BaseModel):
    text: str = Field(..., min_length=1)
    chunk_size: int = Field(default=200, ge=20, le=10000)
    overlap: int = Field(default=20, ge=0, le=9999)
    separators: list[str] = Field(
        default_factory=lambda: list(DEFAULT_SEPARATORS), min_length=1
    )

    @model_validator(mode="after")
    def check_overlap_lt_chunk_size(self) -> "RecursiveChunkRequest":
        if self.overlap >= self.chunk_size:
            raise ValueError("overlap must be strictly less than chunk_size")
        return self


class RecursiveChunkItem(BaseModel):
    id: int
    text: str
    separator_used: str
    separator_level: int


class RecursiveChunkResponse(BaseModel):
    chunks: list[RecursiveChunkItem]
    total_chunks: int
    max_separator_level: int


class ParentChildRequest(BaseModel):
    markdown: str = Field(..., min_length=1)
    child_size: int = Field(default=120, ge=20, le=4000)
    child_overlap: int = Field(default=25, ge=0, le=3999)
    use_breadcrumb: bool = Field(default=True)

    @model_validator(mode="after")
    def check_overlap_lt_child_size(self) -> "ParentChildRequest":
        if self.child_overlap >= self.child_size:
            raise ValueError("child_overlap must be strictly less than child_size")
        return self


class ParentChunkItem(BaseModel):
    parent_id: str
    content: str
    metadata: dict[str, str]


class ChildChunkItem(BaseModel):
    child_id: str
    parent_id: str
    text: str
    text_for_embedding: str
    metadata: dict[str, str]


class ParentChildResponse(BaseModel):
    parents: list[ParentChunkItem]
    children: list[ChildChunkItem]
    total_parents: int
    total_children: int


class SmallToBigRequest(ParentChildRequest):
    query: str = Field(..., min_length=1)
    top_k: int = Field(default=3, ge=1, le=50)


class ScoredChildItem(ChildChunkItem):
    score: float


class SmallToBigResponse(BaseModel):
    top_children: list[ScoredChildItem]
    parents: list[ParentChunkItem]
    total_parents: int
    total_children: int


# --- Helpers ---


def _recursive_split_with_levels(
    text: str,
    chunk_size: int,
    overlap: int,
    separators: list[str],
    base_level: int = 0,
) -> list[tuple[str, str, int]]:
    """Recursively split text and record the separator and level used per chunk."""
    if len(text) <= chunk_size:
        return [(text, "", -1)]

    chosen_idx = len(separators) - 1
    for idx, sep in enumerate(separators):
        if sep == "" or sep in text:
            chosen_idx = idx
            break

    sep = separators[chosen_idx]
    level = base_level + chosen_idx

    if sep == "":
        step = chunk_size - overlap
        results: list[tuple[str, str, int]] = []
        start = 0
        while start < len(text):
            end = min(start + chunk_size, len(text))
            results.append((text[start:end], sep, level))
            if end == len(text):
                break
            start += step
        return results

    parts = [p for p in text.split(sep) if p]
    merged: list[str] = []
    current = ""
    for part in parts:
        candidate = f"{current}{sep}{part}" if current else part
        if len(candidate) <= chunk_size:
            current = candidate
        else:
            if current:
                merged.append(current)
                if overlap > 0 and len(current) > overlap:
                    overlap_tail = current[-overlap:]
                    current = (
                        f"{overlap_tail}{sep}{part}"
                        if len(f"{overlap_tail}{sep}{part}") <= chunk_size
                        else part
                    )
                else:
                    current = part
            else:
                merged.append(part)
                current = ""
    if current:
        merged.append(current)

    final_chunks: list[tuple[str, str, int]] = []
    remaining_seps = separators[chosen_idx + 1 :]
    for segment in merged:
        if len(segment) <= chunk_size:
            final_chunks.append((segment, sep, level))
        elif remaining_seps:
            final_chunks.extend(
                _recursive_split_with_levels(
                    segment,
                    chunk_size,
                    overlap,
                    remaining_seps,
                    base_level=level + 1,
                )
            )
        else:
            final_chunks.append((segment, sep, level))

    return final_chunks


# --- Endpoints ---


@app.post("/api/chunk")
def compute_semantic_chunks(req: ChunkRequest):
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", req.text) if s.strip()]

    if len(sentences) <= 2:
        return {
            "chunks": [{"id": 1, "text": req.text, "sentence_count": len(sentences)}],
            "distances": [],
            "threshold_value": 0.0,
            "sentences": sentences,
        }

    # Fenêtres locales paramétrables
    buffered_sentences = [
        " ".join(
            sentences[max(0, i - req.buffer_size) : min(len(sentences), i + req.buffer_size + 1)]
        )
        for i in range(len(sentences))
    ]

    embeddings = model.encode(buffered_sentences, normalize_embeddings=True)

    distances = [
        round(1.0 - float(np.dot(embeddings[i], embeddings[i + 1])), 4)
        for i in range(len(embeddings) - 1)
    ]

    breakpoint_threshold = round(
        float(np.percentile(distances, req.percentile_threshold)), 4
    )

    chunks = []
    current_chunk = [sentences[0]]

    for i, dist in enumerate(distances):
        if dist > breakpoint_threshold:
            chunks.append(
                {
                    "id": len(chunks) + 1,
                    "text": " ".join(current_chunk),
                    "sentence_count": len(current_chunk),
                }
            )
            current_chunk = [sentences[i + 1]]
        else:
            current_chunk.append(sentences[i + 1])

    if current_chunk:
        chunks.append(
            {
                "id": len(chunks) + 1,
                "text": " ".join(current_chunk),
                "sentence_count": len(current_chunk),
            }
        )

    return {
        "chunks": chunks,
        "distances": distances,
        "threshold_value": breakpoint_threshold,
        "sentences": sentences,
    }


@app.post("/api/chunk/fixed", response_model=FixedChunkResponse)
def chunk_fixed(req: FixedChunkRequest):
    step = req.chunk_size - req.overlap
    chunks: list[FixedChunkItem] = []
    start = 0
    text_len = len(req.text)

    while start < text_len:
        end = min(start + req.chunk_size, text_len)
        chunks.append(
            FixedChunkItem(
                id=len(chunks) + 1,
                text=req.text[start:end],
                start=start,
                end=end,
            )
        )
        if end == text_len:
            break
        start += step

    return FixedChunkResponse(chunks=chunks, total_chunks=len(chunks))


@app.post("/api/chunk/recursive", response_model=RecursiveChunkResponse)
def chunk_recursive(req: RecursiveChunkRequest):
    raw_chunks = _recursive_split_with_levels(
        req.text,
        req.chunk_size,
        req.overlap,
        req.separators,
    )
    items = [
        RecursiveChunkItem(
            id=idx + 1,
            text=chunk_text,
            separator_used=sep_used,
            separator_level=sep_level,
        )
        for idx, (chunk_text, sep_used, sep_level) in enumerate(raw_chunks)
    ]
    max_level = max((item.separator_level for item in items), default=-1)
    return RecursiveChunkResponse(
        chunks=items,
        total_chunks=len(items),
        max_separator_level=max_level,
    )


@app.post("/api/chunk/parent-child", response_model=ParentChildResponse)
def chunk_parent_child(req: ParentChildRequest):
    parents, children = build_parent_child_index(
        markdown=req.markdown,
        child_size=req.child_size,
        child_overlap=req.child_overlap,
        use_breadcrumb=req.use_breadcrumb,
    )
    return ParentChildResponse(
        parents=[ParentChunkItem(**p) for p in parents],
        children=[ChildChunkItem(**c) for c in children],
        total_parents=len(parents),
        total_children=len(children),
    )


@app.post("/api/retrieve/small-to-big", response_model=SmallToBigResponse)
def retrieve_small_to_big(req: SmallToBigRequest):
    parents, children = build_parent_child_index(
        markdown=req.markdown,
        child_size=req.child_size,
        child_overlap=req.child_overlap,
        use_breadcrumb=req.use_breadcrumb,
    )

    if not children:
        return SmallToBigResponse(
            top_children=[],
            parents=[],
            total_parents=len(parents),
            total_children=0,
        )

    child_texts = [c["text_for_embedding"] for c in children]
    child_embeddings = model.encode(child_texts, normalize_embeddings=True)
    query_embedding = model.encode([req.query], normalize_embeddings=True)[0]

    scores = np.dot(child_embeddings, query_embedding)
    top_indices = np.argsort(scores)[::-1][: req.top_k]

    matched_children: list[dict] = []
    scored_children: list[ScoredChildItem] = []
    for idx in top_indices:
        child = children[int(idx)]
        score = round(float(scores[int(idx)]), 4)
        matched_children.append(child)
        scored_children.append(ScoredChildItem(**child, score=score))

    parent_store = {p["parent_id"]: p for p in parents}
    deduped_parents = retrieve_parent_contexts(matched_children, parent_store)

    return SmallToBigResponse(
        top_children=scored_children,
        parents=[ParentChunkItem(**p) for p in deduped_parents],
        total_parents=len(parents),
        total_children=len(children),
    )
