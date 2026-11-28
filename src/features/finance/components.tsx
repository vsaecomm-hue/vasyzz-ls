"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Archive, ArrowDownLeft, ArrowUpRight, Pencil, Plus, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Segmented, Select } from "@/components/ui/field";
import { SheetButton, SheetTrigger } from "@/components/ui/sheet-button";
import { useToast } from "@/components/ui/toast";
import { DeleteButton } from "@/features/logging/delete-button";
import { useActionForm } from "@/hooks/use-action-form";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { uuid } from "@/lib/uuid";
import {
  addSavingsMovement, archiveCategory, archiveSavingsGoal, chargeSubscription, saveCategory, saveSavingsGoal, saveSubscription, updateTransaction,
} from "./actions";

export type Category = { id: string; name: string; kind: "income" | "expense"; monthly_budget: number | null };

const TABS = [
  { href: "/finance", label: "Resumen" },
  { href: "/finance/movements", label: "Movimientos" },
  { href: "/finance/budgets", label: "Presupuestos" },
  { href: "/finance/subscriptions", label: "Suscripciones" },
  { href: "/finance/savings", label: "Ahorro" },
];

export function FinanceTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Secciones de Finance" className="no-scrollbar -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4">
      {TABS.map((t) => {
        const active = t.href === "/finance" ? path === "/finance" : path.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className={cn("flex h-9 shrink-0 items-center rounded-full px-4 text-sm font-medium transition-colors", active ? "bg-fg text-bg" : "border border-line text-silver hover:text-fg")}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

// ---------------------------------------------------------------------------
export type Txn = { id: string; kind: "income" | "expense"; amount: number; occurred_on: string; description: string | null; category_id: string | null; category: string | null; subscription: boolean };

export function TransactionRow({ t, meta, categories, currency, today }: { t: Txn; meta: string; categories: Category[]; currency: string; today: string }) {
  return (
    <li className="flex min-h-14 items-center gap-2 py-2">
      <SheetTrigger
        title="Editar movimiento"
        ariaLabel={`Editar ${t.description ?? "movimiento"}`}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
        trigger={
          <>
            <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl bg-card-hi", t.kind === "income" ? "text-good" : "text-silver")}>
              {t.kind === "income" ? <ArrowDownLeft className="size-4" aria-label="Ingreso" /> : <ArrowUpRight className="size-4" aria-label="Gasto" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px]">{t.description || t.category || (t.kind === "income" ? "Ingreso" : "Gasto")}</span>
              <span className="tabular block truncate text-xs text-dim">{meta}</span>
            </span>
            <span className={cn("tabular shrink-0 text-sm font-semibold", t.kind === "income" && "text-good")}>
              {t.kind === "income" ? "+" : "−"}
              {formatMoney(t.amount, currency)}
            </span>
          </>
        }
      >
        {(close) => <EditTxnForm t={t} categories={categories} today={today} onDone={close} />}
      </SheetTrigger>
      <DeleteButton table="transactions" id={t.id} label="movimiento" />
    </li>
  );
}

function EditTxnForm({ t, categories, today, onDone }: { t: Txn; categories: Category[]; today: string; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(updateTransaction, { onSuccess: onDone, resetOnSuccess: false });
  const [kind, setKind] = useState(t.kind);
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      <input type="hidden" name="id" value={t.id} />
      <Segmented name="kind" defaultValue={t.kind} onChange={(v) => setKind(v as Txn["kind"])} options={[{ value: "expense", label: "Gasto" }, { value: "income", label: "Ingreso" }]} />
      <Field label="Importe (€)" error={e.amount}><Input name="amount" inputMode="decimal" defaultValue={String(t.amount).replace(".", ",")} required className="text-xl font-semibold" /></Field>
      <Field label="Categoría">
        <Select name="category_id" key={kind} defaultValue={kind === t.kind ? (t.category_id ?? "") : ""}>
          <option value="">Sin categoría</option>
          {categories.filter((c) => c.kind === kind).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Concepto" error={e.description}><Input name="description" defaultValue={t.description ?? ""} maxLength={200} /></Field>
        <Field label="Fecha" error={e.day}><Input name="day" type="date" defaultValue={t.occurred_on} max={today} required /></Field>
      </div>
      <Button type="submit" pending={pending}>Guardar</Button>
    </form>
  );
}

// ---------------------------------------------------------------------------
export function CategoryForm({ category, onDone }: { category?: Category; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(saveCategory, { onSuccess: onDone });
  const [kind, setKind] = useState(category?.kind ?? "expense");
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      {category && <input type="hidden" name="id" value={category.id} />}
      <Segmented name="kind" defaultValue={kind} onChange={(v) => setKind(v as Category["kind"])} options={[{ value: "expense", label: "Gasto" }, { value: "income", label: "Ingreso" }]} />
      <Field label="Nombre" error={e.name}><Input name="name" defaultValue={category?.name ?? ""} required maxLength={60} autoFocus /></Field>
      {kind === "expense" && (
        <Field label="Presupuesto mensual (€)" error={e.monthly_budget} hint="Opcional. Te avisa cuando lo superas.">
          <Input name="monthly_budget" inputMode="decimal" defaultValue={category?.monthly_budget ? String(category.monthly_budget).replace(".", ",") : ""} />
        </Field>
      )}
      <Button type="submit" pending={pending}>{category ? "Guardar categoría" : "Crear categoría"}</Button>
    </form>
  );
}

export function CategoryActions({ category }: { category: Category }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <span className="flex shrink-0 items-center">
      <SheetButton title="Editar categoría" label="" ariaLabel={`Editar ${category.name}`} icon={<Pencil className="size-4" />} variant="ghost" size="icon">
        {(close) => <CategoryForm category={category} onDone={close} />}
      </SheetButton>
      <Button variant="ghost" size="icon" aria-label={`Archivar ${category.name}`} pending={pending} onClick={() => start(async () => {
        if (!confirm(`¿Archivar «${category.name}»? Tus movimientos la conservan.`)) return;
        const r = await archiveCategory(category.id);
        if (r) toast(r.ok ? "success" : "error", r.message);
      })}>
        {!pending && <Archive className="size-4" />}
      </Button>
    </span>
  );
}

// ---------------------------------------------------------------------------
export type Subscription = { id: string; name: string; amount: number; billing_cycle: string; next_charge_on: string | null; last_charged_on: string | null; category_id: string | null; active: boolean };
export const CYCLE_LABEL: Record<string, string> = { weekly: "semanal", monthly: "mensual", quarterly: "trimestral", yearly: "anual" };

export function SubscriptionForm({ sub, categories, today, onDone }: { sub?: Subscription; categories: Category[]; today: string; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(saveSubscription, { onSuccess: onDone });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      {sub && <input type="hidden" name="id" value={sub.id} />}
      <Field label="Nombre" error={e.name}><Input name="name" defaultValue={sub?.name ?? ""} placeholder="p. ej. Spotify, Shopify, gimnasio" required maxLength={80} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Importe (€)" error={e.amount}><Input name="amount" inputMode="decimal" defaultValue={sub ? String(sub.amount).replace(".", ",") : ""} required /></Field>
        <Field label="Periodicidad">
          <Select name="billing_cycle" defaultValue={sub?.billing_cycle ?? "monthly"}>
            {Object.entries(CYCLE_LABEL).map(([v, l]) => <option key={v} value={v}>{l[0].toUpperCase() + l.slice(1)}</option>)}
          </Select>
        </Field>
        <Field label="Próximo cobro" error={e.next_charge_on}><Input name="next_charge_on" type="date" defaultValue={sub?.next_charge_on ?? today} /></Field>
        <Field label="Categoría">
          <Select name="category_id" defaultValue={sub?.category_id ?? categories.find((c) => c.name === "Suscripciones")?.id ?? ""}>
            <option value="">Sin categoría</option>
            {categories.filter((c) => c.kind === "expense").map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
      </div>
      {sub && (
        <label className="flex items-center gap-2 text-sm text-silver">
          <input type="checkbox" name="active" defaultChecked={sub.active} className="size-4 accent-white" /> Activa
        </label>
      )}
      <Button type="submit" pending={pending}>{sub ? "Guardar" : "Añadir suscripción"}</Button>
    </form>
  );
}

export function ChargeButton({ sub }: { sub: Subscription }) {
  const [pending, start] = useTransition();
  const cid = useRef<string | null>(null);
  const toast = useToast();
  return (
    <Button size="sm" variant="secondary" pending={pending} onClick={() => start(async () => {
      cid.current ??= uuid();
      const r = await chargeSubscription(sub.id, cid.current);
      if (r) toast(r.ok ? "success" : "error", r.message);
      if (r?.ok) cid.current = null;
    })}>
      {!pending && <Receipt className="size-4" aria-hidden />} Registrar cobro
    </Button>
  );
}

// ---------------------------------------------------------------------------
export type Pot = { goal_id: string; name: string; balance: number; target_amount: number | null; target_date: string | null };

export function SavingsGoalForm({ pot, onDone }: { pot?: Pot; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(saveSavingsGoal, { onSuccess: onDone });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      {pot && <input type="hidden" name="id" value={pot.goal_id} />}
      <Field label="Nombre" error={e.name}><Input name="name" defaultValue={pot?.name ?? ""} required maxLength={60} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Objetivo (€)" error={e.target_amount} hint="Opcional"><Input name="target_amount" inputMode="decimal" defaultValue={pot?.target_amount ? String(pot.target_amount).replace(".", ",") : ""} /></Field>
        <Field label="Fecha objetivo" error={e.target_date} hint="Opcional"><Input name="target_date" type="date" defaultValue={pot?.target_date ?? ""} /></Field>
      </div>
      <Button type="submit" pending={pending}>{pot ? "Guardar" : "Crear hucha"}</Button>
    </form>
  );
}

export function MovementForm({ pot, today, direction, onDone }: { pot: Pot; today: string; direction: "deposit" | "withdraw"; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(addSavingsMovement, { onSuccess: onDone });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      <input type="hidden" name="goal_id" value={pot.goal_id} />
      <input type="hidden" name="direction" value={direction} />
      <p className="text-sm text-silver">Saldo actual: <span className="tabular font-semibold text-fg">{formatMoney(pot.balance)}</span></p>
      <Field label="Importe (€)" error={e.amount}><Input name="amount" inputMode="decimal" required autoFocus className="text-xl font-semibold" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Fecha" error={e.day}><Input name="day" type="date" defaultValue={today} max={today} required /></Field>
        <Field label="Nota" error={e.note}><Input name="note" maxLength={200} placeholder="Opcional" /></Field>
      </div>
      <Button type="submit" pending={pending}>{direction === "deposit" ? "Guardar aportación" : "Guardar retirada"}</Button>
    </form>
  );
}

export function PotActions({ pot, today }: { pot: Pot; today: string }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <SheetButton title={`Aportar a ${pot.name}`} label="Aportar" icon={<Plus className="size-4" aria-hidden />} variant="primary">
        {(close) => <MovementForm pot={pot} today={today} direction="deposit" onDone={close} />}
      </SheetButton>
      <SheetButton title={`Retirar de ${pot.name}`} label="Retirar">
        {(close) => <MovementForm pot={pot} today={today} direction="withdraw" onDone={close} />}
      </SheetButton>
      <SheetButton title="Editar hucha" label="Editar" ariaLabel={`Editar ${pot.name}`} variant="ghost">
        {(close) => <SavingsGoalForm pot={pot} onDone={close} />}
      </SheetButton>
      <Button variant="ghost" size="sm" pending={pending} onClick={() => start(async () => {
        if (!confirm(`¿Archivar «${pot.name}»? El historial se conserva.`)) return;
        const r = await archiveSavingsGoal(pot.goal_id);
        if (r) toast(r.ok ? "success" : "error", r.message);
      })}>Archivar</Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Client entry points used by server pages (they can't pass render functions).
export function NewCategoryButton() {
  return (
    <SheetButton title="Nueva categoría" label="Categoría" icon={<Plus className="size-4" aria-hidden />}>
      {(close) => <CategoryForm onDone={close} />}
    </SheetButton>
  );
}

export function NewSubscriptionButton({ categories, today }: { categories: Category[]; today: string }) {
  return (
    <SheetButton title="Nueva suscripción" label="Suscripción" icon={<Plus className="size-4" aria-hidden />}>
      {(close) => <SubscriptionForm categories={categories} today={today} onDone={close} />}
    </SheetButton>
  );
}

export function EditSubscriptionButton({ sub, categories, today }: { sub: Subscription; categories: Category[]; today: string }) {
  return (
    <SheetButton title="Editar suscripción" label="" ariaLabel={`Editar ${sub.name}`} icon={<Pencil className="size-4" />} variant="ghost" size="icon">
      {(close) => <SubscriptionForm sub={sub} categories={categories} today={today} onDone={close} />}
    </SheetButton>
  );
}

export function NewPotButton() {
  return (
    <SheetButton title="Nueva hucha" label="Hucha" icon={<Plus className="size-4" aria-hidden />}>
      {(close) => <SavingsGoalForm onDone={close} />}
    </SheetButton>
  );
}
