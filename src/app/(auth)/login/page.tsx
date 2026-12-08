import type { Metadata } from "next";
import { LoginForm } from "../auth-forms";

export const metadata: Metadata = { title: "Masuk" };

export default function LoginPage() {
  return <LoginForm demo={process.env.DEMO_LOGIN === "true"} />;
}
