import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { readParams, type SearchParams } from "@/lib/utils";
import { RegisterForm } from "../auth-forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Daftar") };
}

export default async function RegisterPage({ searchParams }: { searchParams: SearchParams }) {
  const { email } = await readParams(searchParams);
  return <RegisterForm initialEmail={email?.slice(0, 200) ?? ""} />;
}
