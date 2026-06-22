import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

function Skeleton({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'skeleton-shimmer rounded-2xl bg-stone-200/80',
        className,
      )}
      {...props}
    />
  )
}

export { Skeleton }
