import { useMemo, useState } from "react"
import {
  ArrowRight,
  FolderTree,
  Loader2,
  Search,
  Sparkles,
} from "lucide-react"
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
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import {
  fetchParentChildChunks,
  fetchSmallToBigRetrieval,
} from "@/lib/api"
import type {
  ChildChunkItem,
  ParentChildResponse,
  SmallToBigResponse,
} from "@/types/chunking"

const DEFAULT_MARKDOWN = `# Politique de Sécurité Informatique
## 1. Gestion des Mots de Passe
Les mots de passe doivent contenir au minimum 14 caractères, incluant des majuscules, des chiffres et des symboles. Le renouvellement est obligatoire tous les 90 jours pour les comptes administrateurs. En cas de compromission suspectée, la révocation est immédiate.

## 2. Accès Distant (VPN)
Tout accès depuis l'extérieur nécessite l'activation de l'authentification multifacteur (MFA) via une clé matérielle FIDO2. Les connexions depuis des réseaux publics non chiffrés sont bloquées par défaut.`

const PARENT_PALETTE = [
  {
    border: "border-l-4 border-l-emerald-500",
    badge: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  {
    border: "border-l-4 border-l-sky-500",
    badge: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  },
  {
    border: "border-l-4 border-l-violet-500",
    badge: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  },
  {
    border: "border-l-4 border-l-amber-500",
    badge: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  },
]

export function ParentChildTab() {
  const [markdown, setMarkdown] = useState<string>(DEFAULT_MARKDOWN)
  const [childSize, setChildSize] = useState<number>(120)
  const [childOverlap, setChildOverlap] = useState<number>(25)
  const [useBreadcrumb, setUseBreadcrumb] = useState<boolean>(true)

  const [indexLoading, setIndexLoading] = useState<boolean>(false)
  const [indexResult, setIndexResult] = useState<ParentChildResponse | null>(
    null
  )
  const [indexError, setIndexError] = useState<string | null>(null)

  const [query, setQuery] = useState<string>(
    "authentification multifacteur clé FIDO2 VPN"
  )
  const [topK, setTopK] = useState<number>(2)
  const [retrieveLoading, setRetrieveLoading] = useState<boolean>(false)
  const [retrieveResult, setRetrieveResult] =
    useState<SmallToBigResponse | null>(null)
  const [retrieveError, setRetrieveError] = useState<string | null>(null)

  const handleChildSizeChange = (nextSize: number) => {
    setChildSize(nextSize)
    if (childOverlap >= nextSize) {
      setChildOverlap(Math.max(0, nextSize - 1))
    }
  }

  const handleIndex = async () => {
    if (!markdown.trim()) {
      setIndexError("Veuillez saisir un document Markdown.")
      return
    }
    setIndexLoading(true)
    setIndexError(null)
    try {
      const data = await fetchParentChildChunks({
        markdown,
        child_size: childSize,
        child_overlap: childOverlap,
        use_breadcrumb: useBreadcrumb,
      })
      setIndexResult(data)
    } catch (err: unknown) {
      setIndexError(
        err instanceof Error ? err.message : "Une erreur est survenue."
      )
    } finally {
      setIndexLoading(false)
    }
  }

  const handleRetrieve = async () => {
    if (!markdown.trim() || !query.trim()) {
      setRetrieveError(
        "Veuillez renseigner le document Markdown et une requête."
      )
      return
    }
    setRetrieveLoading(true)
    setRetrieveError(null)
    try {
      const data = await fetchSmallToBigRetrieval({
        markdown,
        child_size: childSize,
        child_overlap: childOverlap,
        use_breadcrumb: useBreadcrumb,
        query,
        top_k: topK,
      })
      setRetrieveResult(data)
    } catch (err: unknown) {
      setRetrieveError(
        err instanceof Error ? err.message : "Une erreur est survenue."
      )
    } finally {
      setRetrieveLoading(false)
    }
  }

  const parentIndexMap = useMemo(() => {
    const map = new Map<string, number>()
    indexResult?.parents.forEach((p, idx) => map.set(p.parent_id, idx))
    retrieveResult?.parents.forEach((p, idx) => {
      if (!map.has(p.parent_id)) {
        map.set(p.parent_id, idx)
      }
    })
    return map
  }, [indexResult, retrieveResult])

  const childrenByParent = useMemo(() => {
    const grouped = new Map<string, ChildChunkItem[]>()
    if (!indexResult) return grouped
    for (const child of indexResult.children) {
      const list = grouped.get(child.parent_id) ?? []
      list.push(child)
      grouped.set(child.parent_id, list)
    }
    return grouped
  }, [indexResult])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Paramètres & Markdown */}
        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                4. Document Markdown &amp; Indexation
              </CardTitle>
              <CardDescription>
                Découpage hiérarchique par titres (#, ##) avec protection
                atomique des tableaux Markdown.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <label htmlFor="pc-markdown" className="text-sm font-medium">
                  Document Markdown
                </label>
                <Textarea
                  id="pc-markdown"
                  value={markdown}
                  onChange={(e) => setMarkdown(e.target.value)}
                  rows={10}
                  placeholder="# Titre..."
                  className="resize-none font-mono text-xs leading-relaxed"
                />
              </div>

              <ParamSlider
                id="pc-child-size"
                label="Taille des enfants (child_size)"
                value={childSize}
                min={20}
                max={500}
                step={10}
                badgeText={`${childSize} car.`}
                onChange={handleChildSizeChange}
              />

              <ParamSlider
                id="pc-child-overlap"
                label="Recouvrement enfants (child_overlap)"
                value={childOverlap}
                min={0}
                max={Math.max(0, childSize - 1)}
                step={5}
                badgeText={`${childOverlap} car.`}
                onChange={setChildOverlap}
              />

              <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2.5">
                <div className="space-y-0.5">
                  <span className="text-sm font-medium">
                    Fil d&apos;Ariane (Breadcrumb)
                  </span>
                  <p className="text-xs text-muted-foreground">
                    Préfixe chaque enfant avec{" "}
                    <code className="font-mono">[Domaine &gt; Section]</code>
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={useBreadcrumb ? "default" : "outline"}
                  aria-pressed={useBreadcrumb}
                  onClick={() => setUseBreadcrumb((prev) => !prev)}
                >
                  {useBreadcrumb ? "Activé" : "Désactivé"}
                </Button>
              </div>

              <Button
                type="button"
                onClick={handleIndex}
                disabled={indexLoading || !markdown.trim()}
                className="w-full gap-2"
              >
                {indexLoading ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Découpage Parent-Enfant…</span>
                  </>
                ) : (
                  <>
                    <FolderTree className="h-4 w-4" aria-hidden="true" />
                    <span>Générer l&apos;arbre Parent → Enfants</span>
                  </>
                )}
              </Button>

              {indexError && (
                <p
                  role="alert"
                  className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                >
                  {indexError}
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Vue en arbre Parent -> Enfants */}
        <div className="space-y-6 lg:col-span-7">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FolderTree
                    className="h-5 w-5 text-primary"
                    aria-hidden="true"
                  />
                  <CardTitle className="text-lg">
                    Arbre Parent → Enfants
                  </CardTitle>
                </div>
                {indexResult && (
                  <div className="flex gap-2">
                    <Badge variant="outline">
                      {indexResult.total_parents} parent(s)
                    </Badge>
                    <Badge variant="secondary">
                      {indexResult.total_children} enfant(s)
                    </Badge>
                  </div>
                )}
              </div>
              <CardDescription>
                Chaque parent possède une couleur dédiée partagée avec ses
                segments enfants.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!indexResult ? (
                <div className="flex h-48 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
                  Générez l&apos;index pour visualiser la hiérarchie Parent →
                  Enfants.
                </div>
              ) : (
                indexResult.parents.map((parent, pIdx) => {
                  const palette = PARENT_PALETTE[pIdx % PARENT_PALETTE.length]
                  const children =
                    childrenByParent.get(parent.parent_id) ?? []

                  return (
                    <div
                      key={parent.parent_id}
                      className={`space-y-3 rounded-lg border bg-card p-4 ${palette.border}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge className={palette.badge}>
                            Parent #{pIdx + 1}
                          </Badge>
                          {Object.entries(parent.metadata).map(([k, v]) => (
                            <Badge
                              key={k}
                              variant="outline"
                              className="text-xs"
                            >
                              {k} : {v}
                            </Badge>
                          ))}
                        </div>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {children.length} enfant(s)
                        </span>
                      </div>

                      <p className="whitespace-pre-wrap rounded-md bg-muted/30 p-2.5 text-xs leading-relaxed text-muted-foreground">
                        {parent.content}
                      </p>

                      <div className="space-y-2 border-l-2 border-muted pl-3">
                        {children.map((child, cIdx) => (
                          <div
                            key={child.child_id}
                            className="space-y-1 rounded-md border bg-background p-2.5 text-xs"
                          >
                            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                              <span className="font-semibold text-foreground">
                                Enfant #{cIdx + 1}
                              </span>
                              <span>{child.text.length} car.</span>
                            </div>
                            <p className="whitespace-pre-wrap leading-relaxed">
                              {child.text_for_embedding}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Separator />

      {/* Panneau Small-to-Big */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" aria-hidden="true" />
              <CardTitle className="text-lg">
                Panneau Small-to-Big Retrieval
              </CardTitle>
            </div>
            {retrieveResult && (
              <Badge variant="default" className="gap-1.5 text-xs">
                <span>{retrieveResult.top_children.length} enfant(s)</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
                <span>
                  {retrieveResult.parents.length} parent(s) dédupliqué(s)
                </span>
              </Badge>
            )}
          </div>
          <CardDescription>
            Recherche vectorielle sur les enfants enrichis (cosinus via
            all-MiniLM-L6-v2), puis remontée aux sections parentes dédupliquées
            pour le LLM.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
            <div className="space-y-2 md:col-span-6">
              <label htmlFor="s2b-query" className="text-sm font-medium">
                Requête utilisateur
              </label>
              <input
                id="s2b-query"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ex: clé matérielle FIDO2 MFA"
                className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              />
            </div>

            <div className="md:col-span-3">
              <ParamSlider
                id="s2b-topk"
                label="Top-K enfants"
                value={topK}
                min={1}
                max={10}
                step={1}
                badgeText={`k = ${topK}`}
                onChange={setTopK}
              />
            </div>

            <div className="md:col-span-3">
              <Button
                type="button"
                onClick={handleRetrieve}
                disabled={
                  retrieveLoading || !markdown.trim() || !query.trim()
                }
                className="w-full gap-2"
              >
                {retrieveLoading ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Recherche…</span>
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4" aria-hidden="true" />
                    <span>Rechercher</span>
                  </>
                )}
              </Button>
            </div>
          </div>

          {retrieveError && (
            <p
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {retrieveError}
            </p>
          )}

          {!retrieveResult ? (
            <div className="flex h-32 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
              Lancez une requête pour observer la sélection Small-to-Big et la
              déduplication des parents.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="space-y-3">
                <h3 className="text-sm font-semibold">
                  1. Top-{retrieveResult.top_children.length} Enfants matchés
                </h3>
                {retrieveResult.top_children.map((child, idx) => {
                  const pIdx = parentIndexMap.get(child.parent_id) ?? idx
                  const palette = PARENT_PALETTE[pIdx % PARENT_PALETTE.length]
                  return (
                    <div
                      key={child.child_id}
                      className={`space-y-1.5 rounded-lg border bg-card p-3 ${palette.border}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant="outline">Match #{idx + 1}</Badge>
                        <Badge variant="secondary" className="font-mono text-xs">
                          Score : {child.score.toFixed(4)}
                        </Badge>
                      </div>
                      <p className="text-xs leading-relaxed">
                        {child.text_for_embedding}
                      </p>
                    </div>
                  )
                })}
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold">
                  2. Parents dédupliqués injectés au LLM (
                  {retrieveResult.parents.length})
                </h3>
                {retrieveResult.parents.map((parent, idx) => {
                  const pIdx = parentIndexMap.get(parent.parent_id) ?? idx
                  const palette = PARENT_PALETTE[pIdx % PARENT_PALETTE.length]
                  return (
                    <div
                      key={parent.parent_id}
                      className={`space-y-2 rounded-lg border bg-card p-4 ${palette.border}`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className={palette.badge}>
                          Contexte Parent #{idx + 1}
                        </Badge>
                        {Object.entries(parent.metadata).map(([k, v]) => (
                          <Badge key={k} variant="outline" className="text-xs">
                            {k} : {v}
                          </Badge>
                        ))}
                      </div>
                      <p className="whitespace-pre-wrap text-sm leading-relaxed">
                        {parent.content}
                      </p>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
