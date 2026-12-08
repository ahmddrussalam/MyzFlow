import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { requireAuth } from "@/server/auth/session";
import { DebtDetailPage } from "../../_debts/debt-pages";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Detail Piutang") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireAuth();
  return <DebtDetailPage auth={auth} kind="receivable" id={id} />;
}
