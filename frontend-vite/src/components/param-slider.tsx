import { Badge } from "@/components/ui/badge"
import { Slider } from "@/components/ui/slider"

interface ParamSliderProps {
  id: string
  label: string
  value: number
  min: number
  max: number
  step?: number
  badgeText: string
  helperText?: string
  onChange: (value: number) => void
}

export function ParamSlider({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  badgeText,
  helperText,
  onChange,
}: ParamSliderProps) {
  const safeMax = Math.max(min, max)
  const clampedValue = Math.min(Math.max(value, min), safeMax)

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 text-sm">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        <Badge variant="secondary" className="font-mono text-xs">
          {badgeText}
        </Badge>
      </div>
      <Slider
        id={id}
        aria-label={label}
        value={[clampedValue]}
        min={min}
        max={safeMax}
        step={step}
        onValueChange={(vals) => {
          const next = Array.isArray(vals) ? vals[0] : vals
          if (typeof next === "number") {
            onChange(next)
          }
        }}
      />
      {helperText && (
        <p className="text-xs text-muted-foreground">{helperText}</p>
      )}
    </div>
  )
}
