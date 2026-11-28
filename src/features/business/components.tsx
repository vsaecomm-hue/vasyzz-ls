"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { SheetButton } from "@/components/ui/sheet-button";
import { useActionForm } from "@/hooks/use-action-form";
import { cn } from "@/lib/cn";
import { saveAdSpend, saveBizExpense, saveCampaign, saveOrder, saveProduct, saveSupplier } from "./actions";
import { CHANNEL_LABEL, EXPENSE_LABEL, ORDER_STATUS_LABEL, PLATFORM_LABEL } from "./types";

const TABS = [
  { href: "/business", label: "Panel" },
  { href: "/business/orders", label: "Pedidos" },
  { href: "/business/ads", label: "Publicidad" },
  { href: "/business/products", label: "Productos" },
  { href: "/business/expenses", label: "Gastos" },
];

export function BizTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Secciones de VSA Trends" className="no-scrollbar -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4">
      {TABS.map((t) => {
        const active = t.href === "/business" ? path === "/business" : path.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className={cn("flex h-9 shrink-0 items-center rounded-full px-4 text-sm font-medium transition-colors", active ? "bg-fg text-bg" : "border border-line text-silver hover:text-fg")}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

type Opt = { id: string; name: string };
const dec = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n).replace(".", ","));

// ---------------------------------------------------------------------------
export type Order = {
  id: string; ordered_on: string; order_number: string | null; channel: string; status: string; revenue: number; refunds: number;
  product_cost: number; shipping_cost: number; fees: number; note: string | null; product_id: string | null; quantity: number | null;
};

function OrderForm({ order, products, today, onDone }: { order?: Order; products: (Opt & { unit_cost: number | null; shipping_cost: number | null })[]; today: string; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(saveOrder, { onSuccess: onDone });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      {order && <input type="hidden" name="id" value={order.id} />}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Fecha" error={e.ordered_on}><Input name="ordered_on" type="date" defaultValue={order?.ordered_on ?? today} max={today} required /></Field>
        <Field label="Nº de pedido" error={e.order_number}><Input name="order_number" defaultValue={order?.order_number ?? ""} placeholder="#1001" maxLength={60} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Producto" hint="Opcional: rellena costes vacíos">
          <Select name="product_id" defaultValue={order?.product_id ?? ""}>
            <option value="">—</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </Field>
        <Field label="Unidades" error={e.quantity}><Input name="quantity" inputMode="numeric" defaultValue={order?.quantity ?? 1} /></Field>
      </div>
      <Field label="Facturado al cliente (€)" error={e.revenue} hint="Total cobrado: producto + envío cobrado, impuestos según tu criterio.">
        <Input name="revenue" inputMode="decimal" defaultValue={dec(order?.revenue)} required className="text-xl font-semibold" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Coste producto (€)" error={e.product_cost} hint="Vacío = coste del producto × unidades"><Input name="product_cost" inputMode="decimal" defaultValue={dec(order?.product_cost)} /></Field>
        <Field label="Coste envío (€)" error={e.shipping_cost}><Input name="shipping_cost" inputMode="decimal" defaultValue={dec(order?.shipping_cost)} /></Field>
        <Field label="Comisiones (€)" error={e.fees} hint="Pasarela, Shopify…"><Input name="fees" inputMode="decimal" defaultValue={dec(order?.fees)} /></Field>
        <Field label="Reembolsado (€)" error={e.refunds}><Input name="refunds" inputMode="decimal" defaultValue={dec(order?.refunds)} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Canal">
          <Select name="channel" defaultValue={order?.channel ?? "shopify"}>{Object.entries(CHANNEL_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
        </Field>
        <Field label="Estado">
          <Select name="status" defaultValue={order?.status ?? "paid"}>{Object.entries(ORDER_STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
        </Field>
      </div>
      <p className="text-xs text-dim">Pendientes y cancelados no cuentan en la rentabilidad.</p>
      <Button type="submit" pending={pending}>{order ? "Guardar pedido" : "Añadir pedido"}</Button>
    </form>
  );
}

export function NewOrderButton(props: { products: (Opt & { unit_cost: number | null; shipping_cost: number | null })[]; today: string }) {
  return <SheetButton title="Nuevo pedido" label="Pedido" icon={<Plus className="size-4" aria-hidden />}>{(close) => <OrderForm {...props} onDone={close} />}</SheetButton>;
}
export function EditOrderButton(props: { order: Order; products: (Opt & { unit_cost: number | null; shipping_cost: number | null })[]; today: string }) {
  return <SheetButton title="Editar pedido" label="" ariaLabel={`Editar pedido ${props.order.order_number ?? ""}`.trim()} icon={<Pencil className="size-4" />} variant="ghost" size="icon">{(close) => <OrderForm {...props} onDone={close} />}</SheetButton>;
}

// ---------------------------------------------------------------------------
function AdForm({ campaigns, today, onDone }: { campaigns: (Opt & { platform: string })[]; today: string; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(saveAdSpend, { onSuccess: onDone });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Plataforma"><Select name="platform" defaultValue="meta">{Object.entries(PLATFORM_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
        <Field label="Fecha" error={e.day}><Input name="day" type="date" defaultValue={today} max={today} required /></Field>
      </div>
      <Field label="Campaña" hint="Opcional. Sin campaña = total de la plataforma ese día.">
        <Select name="campaign_id" defaultValue="">
          <option value="">— Total de la plataforma —</option>
          {campaigns.map((c) => <option key={c.id} value={c.id}>{PLATFORM_LABEL[c.platform]} · {c.name}</option>)}
        </Select>
      </Field>
      <Field label="Gasto (€)" error={e.spend}><Input name="spend" inputMode="decimal" required className="text-xl font-semibold" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Impresiones" error={e.impressions}><Input name="impressions" inputMode="numeric" /></Field>
        <Field label="Clics" error={e.clicks}><Input name="clicks" inputMode="numeric" /></Field>
        <Field label="Compras atribuidas" error={e.purchases}><Input name="purchases" inputMode="numeric" /></Field>
        <Field label="Ingresos atribuidos (€)" error={e.attributed_revenue}><Input name="attributed_revenue" inputMode="decimal" /></Field>
      </div>
      <p className="text-xs text-dim">Copia los datos del administrador de anuncios. Guardar el mismo día y campaña actualiza el registro.</p>
      <Button type="submit" pending={pending}>Guardar</Button>
    </form>
  );
}
export function NewAdButton(props: { campaigns: (Opt & { platform: string })[]; today: string }) {
  return <SheetButton title="Resultados de publicidad" label="Día de anuncios" icon={<Plus className="size-4" aria-hidden />}>{(close) => <AdForm {...props} onDone={close} />}</SheetButton>;
}

function CampaignForm({ campaign, products, onDone }: { campaign?: { id: string; platform: string; name: string; status: string; product_id: string | null }; products: Opt[]; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(saveCampaign, { onSuccess: onDone });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      {campaign && <input type="hidden" name="id" value={campaign.id} />}
      <Field label="Nombre" error={e.name}><Input name="name" defaultValue={campaign?.name ?? ""} required maxLength={160} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Plataforma"><Select name="platform" defaultValue={campaign?.platform ?? "meta"}>{Object.entries(PLATFORM_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
        <Field label="Estado"><Select name="status" defaultValue={campaign?.status ?? "active"}><option value="active">Activa</option><option value="paused">Pausada</option><option value="ended">Finalizada</option></Select></Field>
      </div>
      <Field label="Producto"><Select name="product_id" defaultValue={campaign?.product_id ?? ""}><option value="">—</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
      <Button type="submit" pending={pending}>{campaign ? "Guardar" : "Crear campaña"}</Button>
    </form>
  );
}
export function NewCampaignButton({ products }: { products: Opt[] }) {
  return <SheetButton title="Nueva campaña" label="Campaña" icon={<Plus className="size-4" aria-hidden />} variant="ghost">{(close) => <CampaignForm products={products} onDone={close} />}</SheetButton>;
}
export function EditCampaignButton({ campaign, products }: { campaign: { id: string; platform: string; name: string; status: string; product_id: string | null }; products: Opt[] }) {
  return <SheetButton title="Editar campaña" label="" ariaLabel={`Editar ${campaign.name}`} icon={<Pencil className="size-4" />} variant="ghost" size="icon">{(close) => <CampaignForm campaign={campaign} products={products} onDone={close} />}</SheetButton>;
}

// ---------------------------------------------------------------------------
export type Product = { id: string; name: string; sku: string | null; price: number | null; unit_cost: number | null; shipping_cost: number | null; supplier_id: string | null; active: boolean };

function ProductForm({ product, suppliers, onDone }: { product?: Product; suppliers: Opt[]; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(saveProduct, { onSuccess: onDone });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      {product && <input type="hidden" name="id" value={product.id} />}
      <Field label="Nombre" error={e.name}><Input name="name" defaultValue={product?.name ?? ""} required maxLength={160} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="SKU" error={e.sku}><Input name="sku" defaultValue={product?.sku ?? ""} maxLength={60} /></Field>
        <Field label="Precio de venta (€)" error={e.price}><Input name="price" inputMode="decimal" defaultValue={dec(product?.price)} /></Field>
        <Field label="Coste unitario (€)" error={e.unit_cost}><Input name="unit_cost" inputMode="decimal" defaultValue={dec(product?.unit_cost)} /></Field>
        <Field label="Envío por pedido (€)" error={e.shipping_cost}><Input name="shipping_cost" inputMode="decimal" defaultValue={dec(product?.shipping_cost)} /></Field>
      </div>
      <Field label="Proveedor"><Select name="supplier_id" defaultValue={product?.supplier_id ?? ""}><option value="">—</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
      {product && <label className="flex items-center gap-2 text-sm text-silver"><input type="checkbox" name="active" defaultChecked={product.active} className="size-4 accent-white" /> Activo</label>}
      <Button type="submit" pending={pending}>{product ? "Guardar producto" : "Crear producto"}</Button>
    </form>
  );
}
export function NewProductButton({ suppliers }: { suppliers: Opt[] }) {
  return <SheetButton title="Nuevo producto" label="Producto" icon={<Plus className="size-4" aria-hidden />}>{(close) => <ProductForm suppliers={suppliers} onDone={close} />}</SheetButton>;
}
export function EditProductButton({ product, suppliers }: { product: Product; suppliers: Opt[] }) {
  return <SheetButton title="Editar producto" label="" ariaLabel={`Editar ${product.name}`} icon={<Pencil className="size-4" />} variant="ghost" size="icon">{(close) => <ProductForm product={product} suppliers={suppliers} onDone={close} />}</SheetButton>;
}

export type Supplier = { id: string; name: string; contact: string | null; website: string | null; notes: string | null };
function SupplierForm({ supplier, onDone }: { supplier?: Supplier; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(saveSupplier, { onSuccess: onDone });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      {supplier && <input type="hidden" name="id" value={supplier.id} />}
      <Field label="Nombre" error={e.name}><Input name="name" defaultValue={supplier?.name ?? ""} required maxLength={120} /></Field>
      <Field label="Contacto" error={e.contact}><Input name="contact" defaultValue={supplier?.contact ?? ""} maxLength={200} placeholder="Email, WhatsApp…" /></Field>
      <Field label="Web" error={e.website}><Input name="website" defaultValue={supplier?.website ?? ""} maxLength={300} /></Field>
      <Field label="Notas" error={e.notes}><Textarea name="notes" defaultValue={supplier?.notes ?? ""} maxLength={1000} className="min-h-16" /></Field>
      <Button type="submit" pending={pending}>{supplier ? "Guardar" : "Crear proveedor"}</Button>
    </form>
  );
}
export function NewSupplierButton() {
  return <SheetButton title="Nuevo proveedor" label="Proveedor" icon={<Plus className="size-4" aria-hidden />} variant="ghost">{(close) => <SupplierForm onDone={close} />}</SheetButton>;
}
export function EditSupplierButton({ supplier }: { supplier: Supplier }) {
  return <SheetButton title="Editar proveedor" label="" ariaLabel={`Editar ${supplier.name}`} icon={<Pencil className="size-4" />} variant="ghost" size="icon">{(close) => <SupplierForm supplier={supplier} onDone={close} />}</SheetButton>;
}

// ---------------------------------------------------------------------------
function ExpenseForm({ today, onDone }: { today: string; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(saveBizExpense, { onSuccess: onDone });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      <Field label="Importe (€)" error={e.amount}><Input name="amount" inputMode="decimal" required className="text-xl font-semibold" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tipo"><Select name="category" defaultValue="apps">{Object.entries(EXPENSE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
        <Field label="Fecha" error={e.occurred_on}><Input name="occurred_on" type="date" defaultValue={today} max={today} required /></Field>
      </div>
      <Field label="Concepto" error={e.description}><Input name="description" maxLength={200} placeholder="p. ej. App de reseñas" /></Field>
      <Button type="submit" pending={pending}>Guardar gasto</Button>
    </form>
  );
}
export function NewBizExpenseButton({ today }: { today: string }) {
  return <SheetButton title="Gasto del negocio" label="Gasto" icon={<Plus className="size-4" aria-hidden />}>{(close) => <ExpenseForm today={today} onDone={close} />}</SheetButton>;
}
