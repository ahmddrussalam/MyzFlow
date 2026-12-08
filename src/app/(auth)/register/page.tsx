import type { Metadata } from "next";
import { readParams, type SearchParams } from "@/lib/utils";
import { RegisterForm } from "../auth-forms";

export const metadata: Metadata = { title: "Daftar" };

export default async function RegisterPage({ searchParams }: { searchParams: SearchParams }) {
  const { email } = await readParams(searchParams);
  return <RegisterForm initialEmail={email?.slice(0, 200) ?? ""} />;
}
