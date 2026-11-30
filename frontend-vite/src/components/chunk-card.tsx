import type { ReactNode } from "react"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

interface ChunkCardProps {
  title: string
  meta?: ReactNode
  accentClassName?: string
  children: ReactNode
}

export function ChunkCard({
  title,
  meta,
  accentClassName,
  children,
}: ChunkCardProps) {
  return (
    <div
      className={cn(
        "space-y-2 rounded-lg border bg-card p-4 transition-colors hover:border-primary/50",
        accentClassName
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge>{title}</Badge>
        {meta && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {meta}
          </div>
        )}
      </div>
      <div className="text-sm leading-relaxed">{children}</div>
    </div>
  )
}
