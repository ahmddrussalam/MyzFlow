import type { Metadata } from "next";
import { requireAuth } from "@/server/auth/session";
import { DebtDetailPage } from "../../_debts/debt-pages";

export const metadata: Metadata = { title: "Detail Piutang" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireAuth();
  return <DebtDetailPage auth={auth} kind="receivable" id={id} />;
}
