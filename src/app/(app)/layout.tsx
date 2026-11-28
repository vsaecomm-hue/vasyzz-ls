import { BottomNav } from "@/components/layout/bottom-nav";
import { QuickAddProvider, type Category } from "@/features/logging/quick-add";
import { getUserContext } from "@/features/profile/queries";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { supabase, today } = await getUserContext();
  const { data: categories } = await supabase
    .from("finance_categories")
    .select("id, name, kind")
    .eq("archived", false)
    .order("name");

  return (
    <QuickAddProvider today={today} categories={(categories ?? []) as Category[]}>
      <div className="mx-auto w-full max-w-2xl px-4" style={{ paddingTop: "calc(var(--safe-top) + 8px)" }}>
        <main className="pb-[calc(var(--safe-bottom)+104px)]">{children}</main>
      </div>
      <BottomNav />
    </QuickAddProvider>
  );
}
