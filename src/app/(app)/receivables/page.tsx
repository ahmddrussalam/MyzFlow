import type { Metadata } from "next";
import { readParams, type SearchParams } from "@/lib/utils";
import { requireAuth } from "@/server/auth/session";
import { DebtListPage } from "../_debts/debt-pages";

export const metadata: Metadata = { title: "Piutang" };

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const auth = await requireAuth();
  return <DebtListPage auth={auth} kind="receivable" params={await readParams(searchParams)} />;
}
