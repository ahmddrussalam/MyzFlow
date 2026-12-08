import { redirect } from "next/navigation";
import { Logo } from "@/components/brand";
import { ThemeToggle } from "@/components/theme";
import { LanguageSwitch } from "@/components/language-switch";
import { getAuth } from "@/server/auth/session";

import { T } from "@/i18n/client";
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getAuth()) redirect("/dashboard");
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-1">
            <LanguageSwitch compact />
            <ThemeToggle />
          </div>
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">{children}</div>
        <p className="text-center text-xs text-muted-foreground">© {new Date().getFullYear()} {" "}<T>{"m7ynzla · MyzFlow"}</T></p>
      </div>
      <aside className="relative hidden overflow-hidden border-l border-border bg-muted lg:flex lg:flex-col lg:justify-center lg:px-16">
        <p className="text-sm font-medium text-primary"><T>{"Manage Your Store. Understand Your Money."}</T></p>
        <h2 className="mt-3 max-w-md text-3xl font-semibold tracking-tight">
          <T>{"Penjualan, stok, kas, utang, dan laporan toko — dalam satu tempat."}</T></h2>
        <ul className="mt-8 space-y-3 text-sm text-muted-foreground">
          {[
            "Stok berkurang otomatis setiap transaksi",
            "Saldo kas selalu dihitung dari catatan, tidak pernah diketik ulang",
            "Bon pelanggan & utang supplier dengan pengingat jatuh tempo",
            "Laporan harian sampai tahunan, bisa dicetak atau diekspor",
          ].map((line) => (
            <li key={line} className="flex gap-3">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
              <T>{line}</T>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
