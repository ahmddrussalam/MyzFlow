import type { Metadata } from "next";
import Link from "next/link";
import { Download, Languages, Palette, ShieldCheck, SlidersHorizontal, UserRound } from "lucide-react";
import { LanguageChoice } from "@/components/language-switch";
import { PageHeader } from "@/components/page";
import { ThemeChoice } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
import { cn, readParams, type SearchParams } from "@/lib/utils";
import { requireAuth } from "@/server/auth/session";
import { listCashCategories } from "@/server/services/cash";
import { storeHasMoneyData } from "@/server/services/settings";
import { AccountForm, CashCategoryManager, PasswordForm, PreferencesForm, StoreProfileForm } from "./settings-forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Pengaturan") };
}

const tabs = [
  { id: "bahasa", label: "Bahasa", icon: Languages },
  { id: "akun", label: "Akun & keamanan", icon: UserRound },
  { id: "tema", label: "Tema aplikasi", icon: Palette },
  { id: "lainnya", label: "Pengaturan lain", icon: SlidersHorizontal },
] as const;
type TabId = (typeof tabs)[number]["id"];

export default async function SettingsPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getT();
  const auth = await requireAuth();
  const params = await readParams(searchParams);
  const active: TabId = tabs.some((x) => x.id === params.tab) ? (params.tab as TabId) : "bahasa";

  return (
    <>
      <PageHeader title={<T>{"Pengaturan"}</T>} description={<T>{"Bahasa, akun, tema aplikasi, dan pengaturan toko."}</T>} />

      <nav aria-label={t("Kategori pengaturan")} className="-mx-3 mb-5 overflow-x-auto px-3 sm:mx-0 sm:px-0">
        <ul className="flex min-w-max gap-1 border-b border-border">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const on = tab.id === active;
            return (
              <li key={tab.id}>
                <Link
                  href={`/settings?tab=${tab.id}`}
                  aria-current={on ? "page" : undefined}
                  scroll={false}
                  className={cn(
                    "-mb-px flex items-center gap-2 border-b-2 px-3 pb-2.5 text-sm whitespace-nowrap transition-colors",
                    on ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  {t(tab.label)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="max-w-3xl space-y-4">
        {active === "bahasa" && (
          <Card>
            <CardHeader
              title={<T>{"Bahasa aplikasi"}</T>}
              description={<T>{"Berlaku untuk menu, tombol, pesan, tur, dan panduan. Disimpan di perangkat ini."}</T>}
            />
            <CardBody>
              <LanguageChoice />
            </CardBody>
          </Card>
        )}

        {active === "akun" && (
          <>
            <Card>
              <CardHeader title={<T>{"Profil akun"}</T>} />
              <CardBody>
                <AccountForm initial={{ name: auth.user.name, email: auth.user.email }} />
              </CardBody>
            </Card>
            <Card>
              <CardHeader
                title={
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="size-4 text-primary" aria-hidden /> <T>{"Keamanan"}</T>
                  </span>
                }
              />
              <CardBody>
                <PasswordForm />
                <p className="mt-3 text-xs text-muted-foreground">
                  <T>
                    {
                      "Password disimpan sebagai hash scrypt. Sesi login berlaku 30 hari dan diperpanjang otomatis saat dipakai; mengganti password mengeluarkan semua perangkat lain."
                    }
                  </T>
                </p>
              </CardBody>
            </Card>
          </>
        )}

        {active === "tema" && (
          <Card>
            <CardHeader title={<T>{"Tema aplikasi"}</T>} description={<T>{"Disimpan di perangkat ini."}</T>} />
            <CardBody>
              <ThemeChoice />
            </CardBody>
          </Card>
        )}

        {active === "lainnya" && <OtherSettings auth={auth} />}
      </div>
    </>
  );
}

async function OtherSettings({ auth }: { auth: Awaited<ReturnType<typeof requireAuth>> }) {
  const [categories, currencyLocked] = await Promise.all([listCashCategories(auth.ctx), storeHasMoneyData(auth.ctx)]);
  return (
    <>
      <Card id="toko">
        <CardHeader title={<T>{"Profil toko"}</T>} description={<T>{"Tampil di struk dan laporan."}</T>} />
        <CardBody>
          <StoreProfileForm initial={{ name: auth.store.name, address: auth.store.address ?? "", phone: auth.store.phone ?? "" }} />
        </CardBody>
      </Card>
      <Card id="preferensi">
        <CardHeader title={<T>{"Preferensi"}</T>} description={<T>{"Mata uang, zona waktu, stok, dan struk."}</T>} />
        <CardBody>
          <PreferencesForm
            currencyLocked={currencyLocked}
            initial={{
              currency: auth.currency,
              timezoneOffsetMin: auth.settings.timezoneOffsetMin,
              dateFormat: auth.settings.dateFormat,
              defaultMinStock: auth.settings.defaultMinStock,
              receiptFooter: auth.settings.receiptFooter ?? "",
            }}
          />
        </CardBody>
      </Card>
      <Card id="kategori-kas">
        <CardHeader
          title={<T>{"Kategori pemasukan & pengeluaran"}</T>}
          description={<T>{"Kategori bertanda Otomatis diisi oleh penjualan, pembelian, dan pembayaran utang/piutang."}</T>}
        />
        <CardBody>
          <CashCategoryManager categories={categories} />
        </CardBody>
      </Card>
      <Card id="data">
        <CardHeader title={<T>{"Data"}</T>} description={<T>{"Backup lengkap & ekspor ke Excel (CSV)."}</T>} />
        <CardBody className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <a href="/api/backup">
                <Download /> <T>{"Backup lengkap (JSON)"}</T>
              </a>
            </Button>
            {(
              [
                ["products", "Barang"],
                ["sales", "Penjualan"],
                ["income", "Pemasukan"],
                ["expenses", "Pengeluaran"],
              ] as const
            ).map(([r, label]) => (
              <Button key={r} asChild variant="secondary">
                <a href={`/api/export/${r}`}>
                  <Download /> <T>{label}</T> (CSV)
                </a>
              </Button>
            ))}
          </div>
          <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
            <b>
              <T>{"Restore dari backup"}</T>
            </b>{" "}
            <T>
              {
                "belum tersedia di versi ini. File backup berisi seluruh data toko (tanpa password) sehingga bisa dipulihkan oleh admin ke database. Fitur restore mandiri ada di daftar pengembangan berikutnya."
              }
            </T>
          </p>
        </CardBody>
      </Card>
    </>
  );
}
