import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { BizTabs, EditProductButton, EditSupplierButton, NewProductButton, NewSupplierButton, type Product } from "@/features/business/components";
import { DeleteButton } from "@/features/logging/delete-button";
import { getUserContext } from "@/features/profile/queries";
import { formatMoney, formatNumber, toNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Productos" };

export default async function ProductsPage() {
  const { supabase, currency } = await getUserContext();
  const [{ data: prods }, { data: suppliers }] = await Promise.all([
    supabase.from("biz_products").select("id, name, sku, price, unit_cost, shipping_cost, supplier_id, active, biz_suppliers(name)").order("active", { ascending: false }).order("name"),
    supabase.from("biz_suppliers").select("id, name, contact, website, notes").order("name"),
  ]);
  const sup = (suppliers ?? []).map((s) => ({ id: s.id, name: s.name }));
  const n = (v: unknown) => (v === null || v === undefined ? null : toNumber(v));

  return (
    <>
      <PageHeader eyebrow="VSA Trends" title="Productos" />
      <BizTabs />
      <div className="flex flex-col gap-3">
        <Card>
          <CardHeader title="Productos" action={<NewProductButton suppliers={sup} />} />
          {!prods?.length ? <p className="text-sm text-dim">Añade tus productos con precio y costes para calcular márgenes y rellenar pedidos más rápido.</p> : (
            <ul className="divide-y divide-line">
              {prods.map((p) => {
                const product: Product = { id: p.id, name: p.name, sku: p.sku, price: n(p.price), unit_cost: n(p.unit_cost), shipping_cost: n(p.shipping_cost), supplier_id: p.supplier_id, active: p.active };
                const margin = product.price !== null && product.unit_cost !== null ? product.price - product.unit_cost - (product.shipping_cost ?? 0) : null;
                return (
                  <li key={p.id} className={`flex min-h-14 items-center gap-2 py-2 ${p.active ? "" : "opacity-60"}`}>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px]">{p.name}{p.active ? "" : " · inactivo"}</p>
                      <p className="tabular truncate text-xs text-dim">
                        {[p.sku, product.price !== null ? `PVP ${formatMoney(product.price, currency)}` : null, product.unit_cost !== null ? `coste ${formatMoney(product.unit_cost, currency)}` : null, p.biz_suppliers?.name].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    {margin !== null && product.price ? (
                      <span className="tabular shrink-0 text-right text-xs text-silver">margen/ud<br /><span className={`text-sm font-semibold ${margin < 0 ? "text-bad" : "text-fg"}`}>{formatMoney(margin, currency)} · {formatNumber((margin / product.price) * 100, 0)} %</span></span>
                    ) : null}
                    <EditProductButton product={product} suppliers={sup} />
                    <DeleteButton table="biz_products" id={p.id} label={p.name} />
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-3 text-xs text-dim">Margen por unidad antes de publicidad y comisiones.</p>
        </Card>
        <Card>
          <CardHeader title="Proveedores" action={<NewSupplierButton />} />
          {!suppliers?.length ? <p className="text-sm text-dim">Sin proveedores.</p> : (
            <ul className="divide-y divide-line">
              {suppliers.map((s) => (
                <li key={s.id} className="flex min-h-12 items-center gap-2 py-1.5">
                  <span className="min-w-0 flex-1"><span className="block truncate text-[15px]">{s.name}</span><span className="block truncate text-xs text-dim">{[s.contact, s.website].filter(Boolean).join(" · ") || "Sin contacto"}</span></span>
                  <EditSupplierButton supplier={s} />
                  <DeleteButton table="biz_suppliers" id={s.id} label={s.name} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
