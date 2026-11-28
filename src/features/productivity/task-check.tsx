"use client";

import { useOptimistic, useTransition } from "react";
import { Check } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { setTaskDone } from "@/features/logging/actions";
import { cn } from "@/lib/cn";

/** Checkbox that marks a task done/undone with an optimistic update. */
export function TaskCheck({ id, done, title }: { id: string; done: boolean; title: string }) {
  const [optimistic, setOptimistic] = useOptimistic(done);
  const [pending, start] = useTransition();
  const toast = useToast();

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={optimistic}
      aria-label={`${optimistic ? "Reabrir" : "Completar"}: ${title}`}
      disabled={pending}
      onClick={() =>
        start(async () => {
          setOptimistic(!optimistic);
          const r = await setTaskDone(id, !optimistic);
          if (r && !r.ok) toast("error", r.message);
        })
      }
      className={cn(
        "grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors",
        optimistic ? "border-fg bg-fg text-bg" : "border-line-hi text-transparent hover:border-silver",
      )}
    >
      <Check className="size-3.5" strokeWidth={3} aria-hidden />
    </button>
  );
}
