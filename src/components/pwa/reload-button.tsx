"use client";

import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ReloadButton() {
  return (
    <Button type="button" onClick={() => location.reload()}>
      <RotateCw className="size-4" aria-hidden /> Reintentar
    </Button>
  );
}
