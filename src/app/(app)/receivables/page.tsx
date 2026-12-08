import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { readParams, type SearchParams } from "@/lib/utils";
import { requireAuth } from "@/server/auth/session";
import { DebtListPage } from "../_debts/debt-pages";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Piutang") };
}

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const auth = await requireAuth();
  return <DebtListPage auth={auth} kind="receivable" params={await readParams(searchParams)} />;
}
