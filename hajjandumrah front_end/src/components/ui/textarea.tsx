import * as React from "react"

import { cn } from "@/lib/utils"

const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.ComponentProps<"textarea">
>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        "flex min-h-[96px] w-full rounded-xl border border-zinc-200 bg-white/95 px-3.5 py-2.5 text-base shadow-[0_10px_24px_-22px_rgba(15,23,42,0.3)] transition-[border-color,box-shadow,background-color] duration-200 placeholder:text-zinc-500 focus-visible:outline-none focus-visible:border-yellow-700 focus-visible:ring-2 focus-visible:ring-yellow-700/15 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm dark:border-zinc-800 dark:placeholder:text-zinc-400 dark:focus-visible:ring-zinc-300",
        className
      )}
      ref={ref}
      {...props}
    />
  )
})
Textarea.displayName = "Textarea"

export { Textarea }
