from __future__ import annotations

import re
import uuid
from typing import Any

from langchain_text_splitters import (
    MarkdownHeaderTextSplitter,
    RecursiveCharacterTextSplitter,
)

DEFAULT_HEADERS_TO_SPLIT_ON: list[tuple[str, str]] = [
    ("#", "Domaine"),
    ("##", "Section"),
]
DEFAULT_SEPARATORS: list[str] = ["\n\n", "\n", ". ", " ", ""]

_TABLE_SEPARATOR_RE = re.compile(
    r"^\s*\|?(?:\s*:?-{3,}:?\s*\|)+\s*(?::?-{3,}:?\s*\|?)?\s*$"
)
_TABLE_ROW_RE = re.compile(r"^\s*\|.*\|\s*$")


def _is_table_row(line: str) -> bool:
    """Return True if a line looks like a Markdown pipe-table row."""
    stripped = line.strip()
    if not stripped or "|" not in stripped:
        return False
    return bool(_TABLE_ROW_RE.match(stripped) or stripped.startswith("|"))


def extract_markdown_table_blocks(text: str) -> list[tuple[bool, str]]:
    """Split text into alternating (is_table, content) segments.

    A Markdown table starts with a pipe row immediately followed by a
    separator row (e.g. ``| --- | --- |``) and continues through all
    consecutive table rows. Tables are returned with ``is_table=True`` so
    callers can treat them as atomic blocks.
    """
    lines = text.splitlines(keepends=True)
    segments: list[tuple[bool, str]] = []
    text_buf: list[str] = []
    i = 0
    n = len(lines)

    while i < n:
        if (
            i + 1 < n
            and _is_table_row(lines[i])
            and _TABLE_SEPARATOR_RE.match(lines[i + 1].rstrip("\r\n"))
        ):
            if text_buf:
                segments.append((False, "".join(text_buf)))
                text_buf.clear()

            table_buf = [lines[i], lines[i + 1]]
            i += 2
            while i < n and _is_table_row(lines[i]):
                table_buf.append(lines[i])
                i += 1
            segments.append((True, "".join(table_buf)))
        else:
            text_buf.append(lines[i])
            i += 1

    if text_buf:
        segments.append((False, "".join(text_buf)))

    return segments


def split_preserving_tables(
    text: str,
    child_size: int = 120,
    child_overlap: int = 25,
    separators: list[str] | None = None,
) -> list[str]:
    """Split text into child chunks while keeping Markdown tables atomic."""
    if not text or not text.strip():
        return []

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=child_size,
        chunk_overlap=child_overlap,
        separators=separators or DEFAULT_SEPARATORS,
    )

    chunks: list[str] = []
    for is_table, segment in extract_markdown_table_blocks(text):
        stripped = segment.strip()
        if not stripped:
            continue
        if is_table:
            chunks.append(stripped)
        else:
            chunks.extend(splitter.split_text(stripped))
    return chunks


def build_breadcrumb(metadata: dict[str, Any]) -> str:
    """Build a hierarchical breadcrumb string from header metadata."""
    return " > ".join(str(v) for v in metadata.values() if v)


def build_parent_child_index(
    markdown: str,
    child_size: int = 120,
    child_overlap: int = 25,
    use_breadcrumb: bool = True,
    headers_to_split_on: list[tuple[str, str]] | None = None,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Split a Markdown document into parent sections and child chunks.

    Returns ``(parents, children)`` where:
    - each parent has ``parent_id``, ``content``, ``metadata``
    - each child has ``child_id``, ``parent_id``, ``text``,
      ``text_for_embedding``, ``metadata``
    """
    parent_splitter = MarkdownHeaderTextSplitter(
        headers_to_split_on=headers_to_split_on or DEFAULT_HEADERS_TO_SPLIT_ON,
        strip_headers=False,
    )
    parent_docs = parent_splitter.split_text(markdown)

    parents: list[dict[str, Any]] = []
    children: list[dict[str, Any]] = []

    for p_doc in parent_docs:
        parent_id = str(uuid.uuid4())
        metadata = dict(p_doc.metadata)
        parents.append(
            {
                "parent_id": parent_id,
                "content": p_doc.page_content,
                "metadata": metadata,
            }
        )

        breadcrumb = build_breadcrumb(metadata)
        sub_chunks = split_preserving_tables(
            p_doc.page_content,
            child_size=child_size,
            child_overlap=child_overlap,
        )
        for sub in sub_chunks:
            if use_breadcrumb and breadcrumb:
                enriched_text = f"[{breadcrumb}] {sub}"
            else:
                enriched_text = sub
            children.append(
                {
                    "child_id": str(uuid.uuid4()),
                    "parent_id": parent_id,
                    "text": sub,
                    "text_for_embedding": enriched_text,
                    "metadata": metadata,
                }
            )

    return parents, children


def retrieve_parent_contexts(
    matched_children: list[dict[str, Any]],
    parent_store: dict[str, dict[str, Any]],
) -> list[dict[str, Any]]:
    """Deduplicate ``parent_id`` values in order and return parent records."""
    seen_parents: set[str] = set()
    final_contexts: list[dict[str, Any]] = []
    for child in matched_children:
        pid = child["parent_id"]
        if pid not in seen_parents and pid in parent_store:
            seen_parents.add(pid)
            final_contexts.append(parent_store[pid])
    return final_contexts
