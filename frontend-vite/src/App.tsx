import {
  FolderTree,
  GitBranch,
  Scissors,
  Sparkles,
} from "lucide-react"
import { ComparativeTable } from "@/components/comparative-table"
import { FixedTab } from "@/components/fixed-tab"
import { ParentChildTab } from "@/components/parent-child-tab"
import { RecursiveTab } from "@/components/recursive-tab"
import { SemanticTab } from "@/components/semantic-tab"
import { ThemeToggle } from "@/components/theme-toggle"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"

export function App() {
  return (
    <div className="min-h-screen bg-background p-6 text-foreground md:p-10">
      <main className="mx-auto max-w-6xl space-y-8">
        <header className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Scissors className="h-6 w-6 text-primary" aria-hidden="true" />
              <h1 className="text-3xl font-bold tracking-tight">
                Chunking Studio
              </h1>
            </div>
            <p className="mt-1 text-muted-foreground">
              Explorez et comparez 4 stratégies de découpage pour le RAG
              (all-MiniLM-L6-v2).
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="outline" className="w-fit px-3 py-1 text-sm">
              Module 2.2 • RAG Avancé
            </Badge>
            <ThemeToggle />
          </div>
        </header>

        <Separator />

        <Tabs defaultValue="fixed" className="space-y-6">
          <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-4">
            <TabsTrigger value="fixed" className="gap-2 py-2">
              <Scissors className="h-4 w-4" aria-hidden="true" />
              <span>1. Taille fixe</span>
            </TabsTrigger>
            <TabsTrigger value="recursive" className="gap-2 py-2">
              <GitBranch className="h-4 w-4" aria-hidden="true" />
              <span>2. Récursif + Overlap</span>
            </TabsTrigger>
            <TabsTrigger value="semantic" className="gap-2 py-2">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>3. Sémantique</span>
            </TabsTrigger>
            <TabsTrigger value="parent-child" className="gap-2 py-2">
              <FolderTree className="h-4 w-4" aria-hidden="true" />
              <span>4. Parent-Enfant</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="fixed">
            <FixedTab />
          </TabsContent>

          <TabsContent value="recursive">
            <RecursiveTab />
          </TabsContent>

          <TabsContent value="semantic">
            <SemanticTab />
          </TabsContent>

          <TabsContent value="parent-child">
            <ParentChildTab />
          </TabsContent>
        </Tabs>

        <Separator />

        <ComparativeTable />
      </main>
    </div>
  )
}

export default App
