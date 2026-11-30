import { useState } from "react"
import { Activity, Layers, Loader2, Sparkles } from "lucide-react"
import { ChunkCard } from "@/components/chunk-card"
import { ParamSlider } from "@/components/param-slider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { fetchSemanticChunks } from "@/lib/api"
import type { SemanticChunkResponse } from "@/types/chunking"

const DEFAULT_SEMANTIC_TEXT = `Les bases de données vectorielles utilisent des index HNSW pour accélérer la recherche. L'algorithme HNSW construit un graphe navigable à plusieurs niveaux. Cela permet d'atteindre une complexité logarithmique lors des requêtes. Par ailleurs, la cuisson du pain au levain nécessite une fermentation lente. La température idéale de pousse se situe autour de 24 degrés Celsius.`

const SENTENCE_HIGHLIGHT_CLASSES = [
  "bg-primary/15 text-foreground",
  "bg-sky-500/15 text-foreground",
  "bg-amber-500/15 text-foreground",
]

function splitSentencesForDisplay(
  chunkText: string,
  allSentences: string[]
): string[] {
  const matched = allSentences.filter((s) => chunkText.includes(s))
  if (matched.length > 0 && matched.join(" ") === chunkText) {
    return matched
  }
  return chunkText
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export function SemanticTab() {
  const [text, setText] = useState<string>(DEFAULT_SEMANTIC_TEXT)
  const [percentile, setPercentile] = useState<number>(80)
  const [bufferSize, setBufferSize] = useState<number>(1)
  const [loading, setLoading] = useState<boolean>(false)
  const [result, setResult] = useState<SemanticChunkResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleAnalyze = async () => {
    if (!text.trim() || text.trim().length < 10) {
      setError("Le texte doit contenir au moins 10 caractères.")
      return
    }
    setLoading(true)
    setError(null)
    try {
      const data = await fetchSemanticChunks({
        text,
        percentile_threshold: percentile,
        buffer_size: bufferSize,
      })
      setResult(data)
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Une erreur est survenue."
      )
    } finally {
      setLoading(false)
    }
  }

  const maxDistance = result?.distances.length
    ? Math.max(...result.distances, result.threshold_value)
    : 1

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-5">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">1. Document Source</CardTitle>
            <CardDescription>
              Collez un texte contenant plusieurs changements de sujets.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="semantic-text" className="text-sm font-medium">
                Texte à analyser
              </label>
              <Textarea
                id="semantic-text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={8}
                placeholder="Entrez votre texte ici..."
                className="resize-none leading-relaxed"
              />
            </div>

            <div className="space-y-4 pt-2">
              <div className="space-y-2">
                <ParamSlider
                  id="semantic-percentile"
                  label="Seuil de Percentile"
                  value={percentile}
                  min={50}
                  max={99}
                  step={1}
                  badgeText={`${percentile}e percentile`}
                  onChange={setPercentile}
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    Préréglage recommandé :
                  </span>
                  <Button
                    type="button"
                    variant={percentile === 95 ? "default" : "outline"}
                    size="xs"
                    onClick={() => setPercentile(95)}
                  >
                    95e percentile (cours)
                  </Button>
                </div>
              </div>

              <ParamSlider
                id="semantic-buffer"
                label="Fenêtre de contexte (Buffer)"
                value={bufferSize}
                min={0}
                max={3}
                step={1}
                badgeText={`±${bufferSize} phrase(s)`}
                helperText="Lisse le bruit local en concaténant les phrases voisines avant l'embedding."
                onChange={setBufferSize}
              />
            </div>

            <Button
              type="button"
              onClick={handleAnalyze}
              disabled={loading || text.trim().length < 10}
              className="w-full gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Calcul des embeddings…</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Analyser &amp; Découper</span>
                </>
              )}
            </Button>

            {error && (
              <p
                role="alert"
                className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {error}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6 lg:col-span-7">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-primary" aria-hidden="true" />
                <CardTitle className="text-lg">
                  Distances Cosinus Inter-Phrases
                </CardTitle>
              </div>
              {result && (
                <Badge variant="destructive">
                  Seuil de coupure : {result.threshold_value}
                </Badge>
              )}
            </div>
            <CardDescription>
              Les barres dépassant le seuil déclenchent une nouvelle frontière de
              chunk.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!result ? (
              <div className="flex h-40 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
                Lancez l&apos;analyse pour visualiser les sauts sémantiques.
              </div>
            ) : result.distances.length === 0 ? (
              <div className="flex h-32 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
                Trop peu de phrases pour calculer des distances inter-phrases.
              </div>
            ) : (
              <div className="relative flex h-44 items-end gap-3 rounded-lg border bg-muted/20 px-4 pt-6 pb-2">
                <div
                  className="pointer-events-none absolute right-0 left-0 z-10 border-t-2 border-dashed border-destructive"
                  style={{
                    bottom: `${(result.threshold_value / maxDistance) * 80 + 10}%`,
                  }}
                />

                {result.distances.map((dist, idx) => {
                  const isBreakpoint = dist > result.threshold_value
                  const heightPct = Math.max((dist / maxDistance) * 80, 8)
                  return (
                    <div
                      key={idx}
                      className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                    >
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {dist.toFixed(2)}
                      </span>
                      <div
                        className={`w-full max-w-[44px] rounded-t-md transition-all ${
                          isBreakpoint ? "bg-destructive" : "bg-primary/75"
                        }`}
                        style={{ height: `${heightPct}%` }}
                        title={`Transition P${idx + 1} -> P${idx + 2} : ${dist}`}
                      />
                      <span className="text-[10px] text-muted-foreground">
                        P{idx + 1}→P{idx + 2}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="h-5 w-5 text-primary" aria-hidden="true" />
                <CardTitle className="text-lg">
                  Chunks Sémantiques Générés
                </CardTitle>
              </div>
              {result && (
                <Badge variant="outline">{result.chunks.length} chunk(s)</Badge>
              )}
            </div>
            <CardDescription>
              Chaque phrase est mise en évidence individuellement au sein de son
              chunk.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!result ? (
              <p className="text-sm text-muted-foreground">
                Aucun chunk généré pour le moment.
              </p>
            ) : (
              result.chunks.map((chunk) => {
                const sentences = splitSentencesForDisplay(
                  chunk.text,
                  result.sentences
                )
                return (
                  <ChunkCard
                    key={chunk.id}
                    title={`Chunk #${chunk.id}`}
                    meta={
                      <>
                        <span>{chunk.sentence_count} phrase(s)</span>
                        <span>•</span>
                        <span>{chunk.text.length} caractères</span>
                      </>
                    }
                  >
                    <p className="flex flex-wrap gap-1.5">
                      {sentences.map((sentence, sIdx) => (
                        <span
                          key={sIdx}
                          className={`rounded-sm px-1.5 py-0.5 ${
                            SENTENCE_HIGHLIGHT_CLASSES[
                              sIdx % SENTENCE_HIGHLIGHT_CLASSES.length
                            ]
                          }`}
                        >
                          {sentence}
                        </span>
                      ))}
                    </p>
                  </ChunkCard>
                )
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
