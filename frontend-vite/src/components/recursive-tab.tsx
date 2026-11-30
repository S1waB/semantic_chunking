import { useState } from "react"
import { GitBranch, Layers, Loader2 } from "lucide-react"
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
import { fetchRecursiveChunks } from "@/lib/api"
import type { RecursiveChunkResponse } from "@/types/chunking"

const DEFAULT_RECURSIVE_TEXT = `# Architecture RAG Moderne

La recherche augmentée par génération (RAG) combine un moteur de recherche vectoriel avec un grand modèle de langage.

Le découpage récursif essaie d'abord de préserver les paragraphes complets. Si un paragraphe dépasse la taille cible, il se rabat sur les sauts de ligne, puis sur les phrases, et enfin sur les mots.`

function formatSeparatorLabel(sep: string, level: number): string {
  if (level < 0) return "Aucun découpage"
  if (sep === "\n\n") return "Paragraphe (\\n\\n)"
  if (sep === "\n") return "Ligne (\\n)"
  if (sep === ". ") return "Phrase (. )"
  if (sep === " ") return "Mot (espace)"
  if (sep === "") return "Caractère (\"\")"
  return JSON.stringify(sep)
}

export function RecursiveTab() {
  const [text, setText] = useState<string>(DEFAULT_RECURSIVE_TEXT)
  const [chunkSize, setChunkSize] = useState<number>(140)
  const [overlap, setOverlap] = useState<number>(20)
  const [loading, setLoading] = useState<boolean>(false)
  const [result, setResult] = useState<RecursiveChunkResponse | null>(null)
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
      const data = await fetchRecursiveChunks({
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
            <CardTitle className="text-lg">
              2. Découpage Récursif + Overlap
            </CardTitle>
            <CardDescription>
              Hiérarchie de séparateurs par défaut :{" "}
              <code className="font-mono text-xs">
                [&quot;\n\n&quot;, &quot;\n&quot;, &quot;. &quot;, &quot; &quot;, &quot;&quot;]
              </code>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <label htmlFor="recursive-text" className="text-sm font-medium">
                Document source
              </label>
              <Textarea
                id="recursive-text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={8}
                placeholder="Entrez votre texte structuré ici..."
                className="resize-none leading-relaxed"
              />
            </div>

            <ParamSlider
              id="recursive-chunk-size"
              label="Taille cible (caractères)"
              value={chunkSize}
              min={20}
              max={800}
              step={10}
              badgeText={`${chunkSize} car.`}
              onChange={handleChunkSizeChange}
            />

            <ParamSlider
              id="recursive-overlap"
              label="Recouvrement (Overlap)"
              value={overlap}
              min={0}
              max={Math.max(0, chunkSize - 1)}
              step={5}
              badgeText={`${overlap} car.`}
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
                  <span>Découpage récursif…</span>
                </>
              ) : (
                <>
                  <GitBranch className="h-4 w-4" aria-hidden="true" />
                  <span>Découper (Récursif)</span>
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
                  Chunks &amp; Séparateur Utilisé
                </CardTitle>
              </div>
              {result && (
                <div className="flex items-center gap-2">
                  <Badge variant="outline">
                    {result.total_chunks} chunk(s)
                  </Badge>
                  {result.max_separator_level >= 0 && (
                    <Badge variant="secondary">
                      Niveau max : {result.max_separator_level}
                    </Badge>
                  )}
                </div>
              )}
            </div>
            <CardDescription>
              Chaque chunk affiche le séparateur et le niveau hiérarchique ayant
              permis son découpage.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!result ? (
              <div className="flex h-40 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
                Lancez le découpage pour observer les niveaux de séparateurs.
              </div>
            ) : result.chunks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Aucun chunk généré.
              </p>
            ) : (
              result.chunks.map((chunk) => (
                <ChunkCard
                  key={chunk.id}
                  title={`Chunk #${chunk.id}`}
                  meta={
                    <>
                      <Badge variant="secondary">
                        {formatSeparatorLabel(
                          chunk.separator_used,
                          chunk.separator_level
                        )}
                      </Badge>
                      {chunk.separator_level >= 0 && (
                        <Badge variant="outline" className="font-mono text-[11px]">
                          Niveau {chunk.separator_level}
                        </Badge>
                      )}
                      <span>{chunk.text.length} car.</span>
                    </>
                  }
                >
                  <p className="whitespace-pre-wrap">{chunk.text}</p>
                </ChunkCard>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
