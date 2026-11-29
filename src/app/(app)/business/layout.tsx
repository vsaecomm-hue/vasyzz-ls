import { redirect } from "next/navigation";
import { getUserContext } from "@/features/profile/queries";

/** VSA Trends is opt-in per user (Ajustes → Módulos). */
export default async function BusinessLayout({ children }: LayoutProps<"/business">) {
  const { showBusiness } = await getUserContext();
  if (!showBusiness) redirect("/settings#modulos");
  return children;
}
