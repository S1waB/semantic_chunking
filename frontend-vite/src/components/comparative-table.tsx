import { Scale } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

interface StrategyRow {
  strategy: string
  badge: string
  granularity: string
  indexingCost: string
  precision: string
  contextQuality: string
  useCase: string
}

const STRATEGIES: StrategyRow[] = [
  {
    strategy: "Taille fixe",
    badge: "Fixed",
    granularity: "Uniforme (N caractères)",
    indexingCost: "Très faible (O(n), sans modèle)",
    precision: "Moyenne (coupe souvent au milieu des phrases)",
    contextQuality: "Faible (risque de perte de sens aux frontières)",
    useCase: "Prototypage rapide, textes homogènes sans structure",
  },
  {
    strategy: "Récursif + Overlap",
    badge: "Recursive",
    granularity: "Adaptative (paragraphes → lignes → phrases)",
    indexingCost: "Faible (règles déterministes)",
    precision: "Bonne (respecte les frontières naturelles)",
    contextQuality: "Bonne grâce au recouvrement (overlap)",
    useCase: "RAG généraliste sur articles, docs techniques, PDF",
  },
  {
    strategy: "Sémantique",
    badge: "Embeddings",
    granularity: "Variable selon les ruptures thématiques",
    indexingCost: "Élevé (calcul d'embeddings par phrase)",
    precision: "Très bonne (regroupe les idées cohérentes)",
    contextQuality: "Élevée (chaque chunk porte un thème unique)",
    useCase: "Documents longs multi-sujets, transcriptions, essais",
  },
  {
    strategy: "Parent-Enfant (Small-to-Big)",
    badge: "Hiérarchique",
    granularity: "Double : enfants fins + parents complets",
    indexingCost: "Moyen (embeddings sur enfants + breadcrumbs)",
    precision: "Excellente (vecteurs ciblés sur petits segments)",
    contextQuality: "Maximale (section parente complète envoyée au LLM)",
    useCase: "Documentation structurée Markdown, politiques, tableaux",
  },
]

export function ComparativeTable() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Scale className="h-5 w-5 text-primary" aria-hidden="true" />
          <CardTitle className="text-lg">
            5. Comparatif des Stratégies de Chunking
          </CardTitle>
        </div>
        <CardDescription>
          Synthèse des compromis entre granularité, coût d&apos;indexation,
          précision de recherche et qualité du contexte fourni au LLM.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                <th scope="col" className="px-4 py-3 font-semibold">
                  Stratégie
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Granularité
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Coût d&apos;indexation
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Précision
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Qualité du contexte
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Cas d&apos;usage
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {STRATEGIES.map((row) => (
                <tr
                  key={row.strategy}
                  className="transition-colors hover:bg-muted/30"
                >
                  <th scope="row" className="px-4 py-3 font-medium">
                    <div className="flex flex-col gap-1">
                      <span>{row.strategy}</span>
                      <Badge variant="outline" className="w-fit text-[11px]">
                        {row.badge}
                      </Badge>
                    </div>
                  </th>
                  <td className="px-4 py-3 text-muted-foreground">
                    {row.granularity}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {row.indexingCost}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {row.precision}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {row.contextQuality}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {row.useCase}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}
