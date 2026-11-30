import { useState } from "react"
import { Layers, Loader2, Scissors } from "lucide-react"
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
import { fetchFixedChunks } from "@/lib/api"
import type { FixedChunkResponse } from "@/types/chunking"

const DEFAULT_FIXED_TEXT = `Les bases de données vectorielles utilisent des index HNSW pour accélérer la recherche de plus proches voisins. L'algorithme HNSW construit un graphe navigable hiérarchique à plusieurs niveaux, ce qui permet d'atteindre une complexité logarithmique lors des requêtes de similarité.`

const CHUNK_BORDER_COLORS = [
  "border-l-4 border-l-emerald-500",
  "border-l-4 border-l-sky-500",
  "border-l-4 border-l-violet-500",
  "border-l-4 border-l-amber-500",
  "border-l-4 border-l-rose-500",
]

export function FixedTab() {
  const [text, setText] = useState<string>(DEFAULT_FIXED_TEXT)
  const [chunkSize, setChunkSize] = useState<number>(100)
  const [overlap, setOverlap] = useState<number>(20)
  const [loading, setLoading] = useState<boolean>(false)
  const [result, setResult] = useState<FixedChunkResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleChunkSizeChange = (nextSize: number) => {
    setChunkSize(nextSize)
    if (overlap >= nextSize) {
      setOverlap(Math.max(0, nextSize - 1))
    }
  }

  const handleRun = async () => {
    if (!text.trim()) {
      setError("Veuillez saisir un texte à découper.")
      return
    }
    setLoading(true)
    setError(null)
    try {
      const data = await fetchFixedChunks({
        text,
        chunk_size: chunkSize,
        overlap,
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

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-5">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">1. Découpage à taille fixe</CardTitle>
            <CardDescription>
              Découpe le texte en fenêtres de taille constante avec un
              recouvrement (overlap) paramétrable.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <label htmlFor="fixed-text" className="text-sm font-medium">
                Document source
              </label>
              <Textarea
                id="fixed-text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={7}
                placeholder="Entrez votre texte ici..."
                className="resize-none leading-relaxed"
              />
            </div>

            <ParamSlider
              id="fixed-chunk-size"
              label="Taille du chunk (caractères)"
              value={chunkSize}
              min={20}
              max={600}
              step={10}
              badgeText={`${chunkSize} car.`}
              onChange={handleChunkSizeChange}
            />

            <ParamSlider
              id="fixed-overlap"
              label="Recouvrement (Overlap)"
              value={overlap}
              min={0}
              max={Math.max(0, chunkSize - 1)}
              step={5}
              badgeText={`${overlap} car.`}
              helperText="Nombre de caractères partagés entre deux chunks consécutifs."
              onChange={setOverlap}
            />

            <Button
              type="button"
              onClick={handleRun}
              disabled={loading || !text.trim()}
              className="w-full gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Découpage en cours…</span>
                </>
              ) : (
                <>
                  <Scissors className="h-4 w-4" aria-hidden="true" />
                  <span>Découper (Taille fixe)</span>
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
                <Layers className="h-5 w-5 text-primary" aria-hidden="true" />
                <CardTitle className="text-lg">
                  Chunks Générés &amp; Zones d&apos;Overlap
                </CardTitle>
              </div>
              {result && (
                <Badge variant="outline">
                  {result.total_chunks} chunk(s)
                </Badge>
              )}
            </div>
            <CardDescription>
              La zone surlignée en ambre au début d&apos;un chunk correspond aux
              caractères repris du chunk précédent.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!result ? (
              <div className="flex h-40 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
                Lancez le découpage pour visualiser les offsets et l&apos;overlap.
              </div>
            ) : result.chunks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Aucun chunk généré.
              </p>
            ) : (
              result.chunks.map((chunk, idx) => {
                const prev = idx > 0 ? result.chunks[idx - 1] : null
                const overlapLen =
                  prev && prev.end > chunk.start ? prev.end - chunk.start : 0
                const overlapPart =
                  overlapLen > 0 ? chunk.text.slice(0, overlapLen) : ""
                const mainPart =
                  overlapLen > 0 ? chunk.text.slice(overlapLen) : chunk.text

                return (
                  <ChunkCard
                    key={chunk.id}
                    title={`Chunk #${chunk.id}`}
                    accentClassName={
                      CHUNK_BORDER_COLORS[idx % CHUNK_BORDER_COLORS.length]
                    }
                    meta={
                      <>
                        <span className="font-mono">
                          [{chunk.start}..{chunk.end}]
                        </span>
                        <span>•</span>
                        <span>{chunk.text.length} car.</span>
                        {overlapLen > 0 && (
                          <Badge
                            variant="secondary"
                            className="bg-amber-500/15 text-amber-600 dark:text-amber-300"
                          >
                            Overlap : {overlapLen} car.
                          </Badge>
                        )}
                      </>
                    }
                  >
                    <p className="whitespace-pre-wrap">
                      {overlapPart && (
                        <mark className="rounded-xs border-b-2 border-amber-500 bg-amber-500/20 px-0.5 text-foreground">
                          {overlapPart}
                        </mark>
                      )}
                      <span>{mainPart}</span>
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
