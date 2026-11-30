import type {
  FixedChunkResponse,
  ParentChildResponse,
  RecursiveChunkResponse,
  SemanticChunkResponse,
  SmallToBigResponse,
} from "@/types/chunking"

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:8000"
).replace(/\/+$/, "")

interface FastApiValidationDetail {
  msg?: string
}

interface FastApiErrorBody {
  detail?: string | FastApiValidationDetail[]
}

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = "ApiError"
    this.status = status
  }
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as FastApiErrorBody
    if (typeof body.detail === "string" && body.detail.trim()) {
      return body.detail
    }
    if (Array.isArray(body.detail) && body.detail.length > 0) {
      const messages = body.detail
        .map((item) => item.msg)
        .filter((msg): msg is string => Boolean(msg))
      if (messages.length > 0) {
        return messages.join(" • ")
      }
    }
  } catch {
    // Ignore JSON parse errors on non-JSON error responses
  }
  return `Erreur HTTP ${response.status} lors de la communication avec l'API.`
}

async function postJson<TRequest, TResponse>(
  path: string,
  payload: TRequest
): Promise<TResponse> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
  } catch (err: unknown) {
    const detail =
      err instanceof Error ? err.message : "Impossible de joindre le serveur."
    throw new ApiError(
      `Connexion à l'API impossible (${API_BASE_URL}) : ${detail}`,
      0
    )
  }

  if (!response.ok) {
    throw new ApiError(await parseErrorMessage(response), response.status)
  }

  return (await response.json()) as TResponse
}

export interface SemanticChunkRequestPayload {
  text: string
  percentile_threshold: number
  buffer_size: number
}

export interface FixedChunkRequestPayload {
  text: string
  chunk_size: number
  overlap: number
}

export interface RecursiveChunkRequestPayload {
  text: string
  chunk_size: number
  overlap: number
  separators?: string[]
}

export interface ParentChildRequestPayload {
  markdown: string
  child_size: number
  child_overlap: number
  use_breadcrumb: boolean
}

export interface SmallToBigRequestPayload extends ParentChildRequestPayload {
  query: string
  top_k: number
}

export function fetchSemanticChunks(
  payload: SemanticChunkRequestPayload
): Promise<SemanticChunkResponse> {
  return postJson<SemanticChunkRequestPayload, SemanticChunkResponse>(
    "/api/chunk",
    payload
  )
}

export function fetchFixedChunks(
  payload: FixedChunkRequestPayload
): Promise<FixedChunkResponse> {
  return postJson<FixedChunkRequestPayload, FixedChunkResponse>(
    "/api/chunk/fixed",
    payload
  )
}

export function fetchRecursiveChunks(
  payload: RecursiveChunkRequestPayload
): Promise<RecursiveChunkResponse> {
  return postJson<RecursiveChunkRequestPayload, RecursiveChunkResponse>(
    "/api/chunk/recursive",
    payload
  )
}

export function fetchParentChildChunks(
  payload: ParentChildRequestPayload
): Promise<ParentChildResponse> {
  return postJson<ParentChildRequestPayload, ParentChildResponse>(
    "/api/chunk/parent-child",
    payload
  )
}

export function fetchSmallToBigRetrieval(
  payload: SmallToBigRequestPayload
): Promise<SmallToBigResponse> {
  return postJson<SmallToBigRequestPayload, SmallToBigResponse>(
    "/api/retrieve/small-to-big",
    payload
  )
}
