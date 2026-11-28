"use client";

import { useState, type ReactNode } from "react";
import { Button } from "./button";
import { Sheet } from "./sheet";

/** A button that opens a bottom sheet; children receive `close`. */
export function SheetButton({
  label,
  title,
  icon,
  variant = "secondary",
  size = "sm",
  className,
  ariaLabel,
  children,
}: {
  label: ReactNode;
  title: string;
  icon?: ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "md" | "sm" | "icon";
  className?: string;
  ariaLabel?: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <Button type="button" variant={variant} size={size} className={className} onClick={() => setOpen(true)} aria-label={ariaLabel}>
        {icon}
        {label}
      </Button>
      <Sheet open={open} onClose={close} title={title}>
        {open && children(close)}
      </Sheet>
    </>
  );
}

/** Same, but the trigger is any element (e.g. a whole list row). */
export function SheetTrigger({ trigger, title, children, className, ariaLabel }: { trigger: ReactNode; title: string; children: (close: () => void) => ReactNode; className?: string; ariaLabel?: string }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className} aria-label={ariaLabel}>
        {trigger}
      </button>
      <Sheet open={open} onClose={close} title={title}>
        {open && children(close)}
      </Sheet>
    </>
  );
}
