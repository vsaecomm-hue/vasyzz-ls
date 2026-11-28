export const PLATFORM_LABEL: Record<string, string> = { meta: "Meta Ads", tiktok: "TikTok Ads", google: "Google Ads", other: "Otra" };
export const CHANNEL_LABEL: Record<string, string> = { shopify: "Shopify", manual: "Manual", marketplace: "Marketplace", other: "Otro" };
export const ORDER_STATUS_LABEL: Record<string, string> = { pending: "Pendiente", paid: "Pagado", fulfilled: "Enviado", refunded: "Reembolsado", cancelled: "Cancelado" };
export const EXPENSE_LABEL: Record<string, string> = { apps: "Apps", tools: "Herramientas", samples: "Muestras", content: "Contenido", fees: "Comisiones", taxes: "Impuestos", other: "Otro" };

export type BizTotals = {
  orders: number; revenue: number; refunds: number; net_revenue: number; cogs: number; shipping: number; fees: number;
  gross_profit: number; ad_spend: number; other_expenses: number; net_profit: number;
};

/** Sums v_biz_daily rows. Formulas live in the DB view; this only aggregates. */
export function sumBiz(rows: Partial<Record<keyof BizTotals, number | string | null>>[]): BizTotals {
  const keys: (keyof BizTotals)[] = ["orders", "revenue", "refunds", "net_revenue", "cogs", "shipping", "fees", "gross_profit", "ad_spend", "other_expenses", "net_profit"];
  const t = Object.fromEntries(keys.map((k) => [k, 0])) as BizTotals;
  for (const r of rows) for (const k of keys) t[k] += Number(r[k] ?? 0);
  for (const k of keys) t[k] = Math.round(t[k] * 100) / 100;
  return t;
}
