"use client";

import { useOptimistic, useTransition } from "react";
import { Heart } from "lucide-react";
import { useRouter } from "next/navigation";
import { toggleFavoriteAction } from "@/features/courses/actions";
import { cn } from "@/lib/cn";

export function FavoriteButton({ courseId, initial, compact }: { courseId: string; initial: boolean; compact?: boolean }) {
  const [pending, start] = useTransition();
  const [fav, setFav] = useOptimistic(initial);
  const router = useRouter();
  const label = fav ? "Премахни от любими" : "Добави в любими";
  return (
    <button
      type="button"
      aria-pressed={fav}
      aria-label={label}
      title={label}
      disabled={pending}
      onClick={() =>
        start(async () => {
          setFav(!fav);
          const res = await toggleFavoriteAction(courseId);
          if (res.needsLogin) router.push(`/login?returnTo=${encodeURIComponent(location.pathname)}`);
        })
      }
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full border transition-colors duration-150",
        compact ? "h-9 w-9 border-white/60 bg-white/90 text-body shadow-sm hover:text-brand" : "h-11 border-line-strong bg-white px-4 text-[15px] font-semibold text-ink hover:border-brand",
        fav && "text-brand",
      )}
    >
      <Heart className={cn("h-4 w-4", fav && "fill-current")} aria-hidden />
      {!compact && (fav ? "В любими" : "Добави в любими")}
    </button>
  );
}
