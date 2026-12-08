import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { LoginForm } from "../auth-forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Masuk") };
}

export default function LoginPage() {
  return <LoginForm demo={process.env.DEMO_LOGIN === "true"} />;
}
