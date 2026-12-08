import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { readParams, type SearchParams } from "@/lib/utils";
import { requireAuth } from "@/server/auth/session";
import { CashBookPage } from "../cash-book";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Pemasukan") };
}

export default async function IncomePage({ searchParams }: { searchParams: SearchParams }) {
  const auth = await requireAuth();
  return <CashBookPage auth={auth} params={await readParams(searchParams)} direction="in" />;
}
