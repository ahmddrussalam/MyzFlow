import type { Metadata } from "next";
import { readParams, type SearchParams } from "@/lib/utils";
import { requireAuth } from "@/server/auth/session";
import { ContactsPage } from "../../_debts/debt-pages";

export const metadata: Metadata = { title: "Pelanggan" };

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const auth = await requireAuth();
  return <ContactsPage auth={auth} kind="receivable" params={await readParams(searchParams)} />;
}
