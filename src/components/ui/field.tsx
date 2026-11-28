import { cloneElement, isValidElement, useId, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { cn } from "@/lib/cn";

const control =
  "w-full rounded-xl border border-line bg-bg/60 px-3.5 text-fg placeholder:text-dim outline-none transition-colors focus:border-silver/60 focus:bg-bg aria-[invalid=true]:border-bad/70";

/**
 * Label + control + hint/error. The label is tied to the control by id, and the
 * hint/error is announced as its *description* (aria-describedby), so screen
 * readers read "Coste producto (€)" as the name, not the hint text.
 */
export function Field({
  label,
  error,
  hint,
  children,
  className,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  const autoId = useId();
  const descId = `${autoId}-desc`;
  const child = isValidElement(children) ? (children as ReactElement<{ id?: string; "aria-describedby"?: string }>) : null;
  const controlId = child?.props.id ?? autoId;
  const described = error || hint ? descId : undefined;
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={controlId} className="text-[13px] font-medium text-silver">{label}</label>
      {child ? cloneElement(child, { id: controlId, "aria-describedby": described }) : children}
      {error ? (
        <span id={descId} className="text-xs text-bad" role="alert">{error}</span>
      ) : hint ? (
        <span id={descId} className="text-xs text-dim">{hint}</span>
      ) : null}
    </div>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(control, "h-12", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(control, "min-h-24 py-3", className)} {...props} />;
}

export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <select
      className={cn(
        control,
        "h-12 appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%23a7b0ba%22 stroke-width=%222.5%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[length:12px] bg-[right_14px_center] bg-no-repeat pr-9",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}

/** Segmented radio control (e.g. meal type, income/expense). */
export function Segmented({
  name,
  options,
  defaultValue,
  onChange,
}: {
  name: string;
  options: { value: string; label: string }[];
  defaultValue: string;
  onChange?: (v: string) => void;
}) {
  return (
    <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1" role="radiogroup">
      {options.map((o) => (
        <label key={o.value} className="shrink-0">
          <input
            type="radio"
            name={name}
            value={o.value}
            defaultChecked={o.value === defaultValue}
            onChange={() => onChange?.(o.value)}
            className="peer sr-only"
          />
          <span className="flex h-10 cursor-pointer items-center rounded-xl border border-line px-3.5 text-sm font-medium text-silver transition-colors peer-checked:border-fg peer-checked:bg-fg peer-checked:text-bg peer-focus-visible:outline-2 peer-focus-visible:outline-silver">
            {o.label}
          </span>
        </label>
      ))}
    </div>
  );
}
