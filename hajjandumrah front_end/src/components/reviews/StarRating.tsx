import { useMemo, useState } from 'react'
import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'

interface StarRatingProps {
  value: number
  onChange?: (value: number) => void
  readOnly?: boolean
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const STAR_SIZE = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-6 w-6',
}

export default function StarRating({
  value,
  onChange,
  readOnly = false,
  size = 'md',
  className,
}: StarRatingProps) {
  const [hoverValue, setHoverValue] = useState<number | null>(null)

  const activeValue = useMemo(() => {
    return hoverValue ?? value
  }, [hoverValue, value])

  return (
    <div
      className={cn('flex items-center gap-1', className)}
      onMouseLeave={() => setHoverValue(null)}
    >
      {Array.from({ length: 5 }, (_, index) => {
        const starValue = index + 1
        const isActive = activeValue >= starValue

        if (readOnly || !onChange) {
          return (
            <Star
              key={starValue}
              className={cn(
                STAR_SIZE[size],
                isActive
                  ? 'fill-yellow-400 text-yellow-400'
                  : 'fill-transparent text-stone-300'
              )}
            />
          )
        }

        return (
          <button
            key={starValue}
            type="button"
            aria-label={`Rate ${starValue} star${starValue > 1 ? 's' : ''}`}
            onMouseEnter={() => setHoverValue(starValue)}
            onClick={() => onChange(starValue)}
            className="transition-transform hover:scale-105 focus:outline-none"
          >
            <Star
              className={cn(
                STAR_SIZE[size],
                isActive
                  ? 'fill-yellow-400 text-yellow-400'
                  : 'fill-transparent text-stone-300'
              )}
            />
          </button>
        )
      })}
    </div>
  )
}
