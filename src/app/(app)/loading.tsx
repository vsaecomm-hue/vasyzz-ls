import { Skeleton } from "@/components/ui/empty-state";

export default function Loading() {
  return (
    <div className="pt-2" aria-busy aria-label="Cargando">
      <Skeleton className="mb-2 h-4 w-32" />
      <Skeleton className="mb-6 h-8 w-56" />
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="col-span-2 h-64" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
        <Skeleton className="col-span-2 h-40" />
      </div>
    </div>
  );
}
