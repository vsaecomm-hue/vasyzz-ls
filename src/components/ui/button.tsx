import type { ComponentProps } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "md" | "sm" | "icon";

const variants: Record<Variant, string> = {
  primary: "bg-fg text-bg hover:bg-white active:bg-silver",
  secondary: "bg-card-hi text-fg border border-line hover:border-line-hi active:bg-line",
  ghost: "text-silver hover:text-fg hover:bg-card-hi active:bg-line",
  danger: "bg-bad/10 text-bad border border-bad/30 hover:bg-bad/20",
};

const sizes: Record<Size, string> = {
  md: "h-12 px-5 text-[15px] rounded-2xl gap-2",
  sm: "h-9 px-3.5 text-sm rounded-xl gap-1.5",
  icon: "size-10 rounded-xl",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(
    "inline-flex shrink-0 select-none items-center justify-center font-semibold transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-silver",
    variants[variant],
    sizes[size],
    className,
  );
}

export function Button({
  variant = "primary",
  size = "md",
  pending = false,
  className,
  children,
  disabled,
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size; pending?: boolean }) {
  return (
    <button
      className={buttonClass(variant, size, className)}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      {...props}
    >
      {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
