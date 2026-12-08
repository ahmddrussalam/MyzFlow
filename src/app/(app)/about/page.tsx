import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { LogoMark } from "@/components/brand";
import { Card, CardBody } from "@/components/ui/card";
import pkg from "../../../../package.json";

import { T } from "@/i18n/client";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("About MyzFlow") };
}

/** First year MyzFlow was built. The copyright line grows into a range automatically. */
const FIRST_YEAR = 2026;

const stack = [
  ["Next.js 16", "App Router, Server Components & Server Actions"],
  ["React 19 + TypeScript", "UI dan type safety"],
  ["PostgreSQL", "PGlite (lokal) / Postgres (produksi)"],
  ["Drizzle ORM", "Skema, query & migrasi"],
  ["Tailwind CSS 4", "Design system & tema terang/gelap"],
  ["Radix UI", "Dialog & menu yang aksesibel"],
  ["Recharts", "Grafik responsif"],
  ["Zod", "Validasi input di server"],
  ["Vitest", "Tes logika bisnis terhadap Postgres sungguhan"],
];

export default function AboutPage() {
  const year = new Date().getFullYear();
  const years = year > FIRST_YEAR ? `${FIRST_YEAR}–${year}` : `${FIRST_YEAR}`;
  return (
    <div className="mx-auto max-w-2xl">
      <Card>
        <CardBody className="p-6 sm:p-8">
          <div className="flex items-center gap-4">
            <LogoMark className="size-14" />
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">MyzFlow</h1>
              <p className="text-sm text-muted-foreground"><T>{"Smart Store & Financial Management"}</T></p>
            </div>
          </div>
          <p className="mt-2 text-sm font-medium text-primary"><T>{"Manage Your Store. Understand Your Money."}</T></p>
          <p className="mt-6 text-[15px] leading-relaxed">
            <T>{"MyzFlow adalah aplikasi manajemen keuangan dan inventaris yang dirancang untuk membantu UMKM mengelola transaksi, stok barang, pemasukan, pengeluaran, utang, piutang, dan laporan bisnis dalam satu platform."}</T></p>

          <dl className="mt-8 grid grid-cols-2 gap-4 border-t border-border pt-6 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted-foreground"><T>{"Developer"}</T></dt>
              <dd className="mt-0.5 font-medium">m7ynzla</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground"><T>{"Tahun pembuatan"}</T></dt>
              <dd className="mt-0.5 font-medium">{FIRST_YEAR}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground"><T>{"Versi"}</T></dt>
              <dd className="mt-0.5 font-medium num">v{pkg.version}</dd>
            </div>
          </dl>

          <div className="mt-8 border-t border-border pt-6">
            <h2 className="text-sm font-semibold"><T>{"Teknologi"}</T></h2>
            <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              {stack.map(([name, desc]) => (
                <li key={name}>
                  <span className="font-medium">{name}</span>
                  <span className="block text-xs text-muted-foreground"><T>{desc}</T></span>
                </li>
              ))}
            </ul>
          </div>

          <p className="mt-8 border-t border-border pt-6 text-center text-xs text-muted-foreground">© {years} {" "}<T>{"m7ynzla. All rights reserved."}</T></p>
        </CardBody>
      </Card>
    </div>
  );
}
