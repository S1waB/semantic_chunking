export interface SemanticChunk {
  id: number
  text: string
  sentence_count: number
}

export interface SemanticChunkResponse {
  chunks: SemanticChunk[]
  distances: number[]
  threshold_value: number
  sentences: string[]
}

export interface FixedChunkItem {
  id: number
  text: string
  start: number
  end: number
}

export interface FixedChunkResponse {
  chunks: FixedChunkItem[]
  total_chunks: number
}

export interface RecursiveChunkItem {
  id: number
  text: string
  separator_used: string
  separator_level: number
}

export interface RecursiveChunkResponse {
  chunks: RecursiveChunkItem[]
  total_chunks: number
  max_separator_level: number
}

export interface ParentChunkItem {
  parent_id: string
  content: string
  metadata: Record<string, string>
}

export interface ChildChunkItem {
  child_id: string
  parent_id: string
  text: string
  text_for_embedding: string
  metadata: Record<string, string>
}

export interface ParentChildResponse {
  parents: ParentChunkItem[]
  children: ChildChunkItem[]
  total_parents: number
  total_children: number
}

export interface ScoredChildItem extends ChildChunkItem {
  score: number
}

export interface SmallToBigResponse {
  top_children: ScoredChildItem[]
  parents: ParentChunkItem[]
  total_parents: number
  total_children: number
}
