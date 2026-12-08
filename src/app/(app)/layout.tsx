import { cookies } from "next/headers";
import { AppShell, SIDEBAR_COOKIE } from "@/components/app-shell/app-shell";
import { CurrencyProvider } from "@/components/currency";
import { isCurrency } from "@/lib/money";
import { requireAuth } from "@/server/auth/session";
import { debtSummary } from "@/server/services/debts";
import { getInventorySummary } from "@/server/services/reports";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const auth = await requireAuth();
  const [inventory, receivable, payable, jar] = await Promise.all([
    getInventorySummary(auth.ctx),
    debtSummary(auth.ctx, "receivable"),
    debtSummary(auth.ctx, "payable"),
    cookies(),
  ]);
  const currency = isCurrency(auth.settings.currency) ? auth.settings.currency : "IDR";
  return (
    <CurrencyProvider currency={currency}>
    <AppShell
      user={{ name: auth.user.name, email: auth.user.email }}
      storeName={auth.store.name}
      initialCollapsed={jar.get(SIDEBAR_COOKIE)?.value === "1"}
      tourAutoStart={
        process.env.DEMO_LOGIN === "true" &&
        auth.user.email.toLowerCase() === (process.env.DEMO_EMAIL ?? "demo@myzflow.app").toLowerCase()
      }
      badges={{
        lowStock: inventory.low,
        outOfStock: inventory.out,
        receivableOverdue: receivable.overdue,
        payableOverdue: payable.overdue,
      }}
    >
      {children}
    </AppShell>
    </CurrencyProvider>
  );
}
