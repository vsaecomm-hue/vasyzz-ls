import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { List, Row } from "@/components/ui/list";
import { BizTabs, NewBizExpenseButton } from "@/features/business/components";
import { EXPENSE_LABEL } from "@/features/business/types";
import { DeleteButton } from "@/features/logging/delete-button";
import { getUserContext } from "@/features/profile/queries";
import { relativeDay } from "@/lib/dates";
import { formatMoney, toNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Gastos del negocio" };

export default async function BizExpensesPage() {
  const { supabase, today, currency } = await getUserContext();
  const { data } = await supabase.from("biz_expenses").select("id, occurred_on, category, amount, description").order("occurred_on", { ascending: false }).limit(100);
  const month = (data ?? []).filter((e) => e.occurred_on.startsWith(today.slice(0, 7))).reduce((a, e) => a + toNumber(e.amount), 0);
  return (
    <>
      <PageHeader eyebrow="VSA Trends" title="Gastos" />
      <BizTabs />
      <Card>
        <CardHeader title={`Este mes · ${formatMoney(month, currency)}`} action={<NewBizExpenseButton today={today} />} />
        {!data?.length ? <p className="text-sm text-dim">Apps, herramientas, muestras, contenido… todo lo que no es publicidad ni coste de pedido. Se descuenta del beneficio neto.</p> : (
          <List>
            {data.map((e) => (
              <Row key={e.id} title={e.description || EXPENSE_LABEL[e.category]} meta={`${relativeDay(e.occurred_on, today)} · ${EXPENSE_LABEL[e.category]}`} value={formatMoney(toNumber(e.amount), currency)} action={<DeleteButton table="biz_expenses" id={e.id} label="gasto" />} />
            ))}
          </List>
        )}
      </Card>
    </>
  );
}
