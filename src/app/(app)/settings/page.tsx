import type { Metadata } from "next";
import { Download, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/page";
import { ThemeChoice } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { requireAuth } from "@/server/auth/session";
import { listCashCategories } from "@/server/services/cash";
import { AccountForm, CashCategoryManager, PasswordForm, PreferencesForm, StoreProfileForm } from "./settings-forms";

export const metadata: Metadata = { title: "Pengaturan" };

const sections = [
  { id: "toko", label: "Profil toko" },
  { id: "preferensi", label: "Preferensi" },
  { id: "kategori-kas", label: "Kategori kas" },
  { id: "akun", label: "Akun & keamanan" },
  { id: "tampilan", label: "Tampilan" },
  { id: "data", label: "Data" },
];

export default async function SettingsPage() {
  const auth = await requireAuth();
  const categories = await listCashCategories(auth.ctx);
  return (
    <>
      <PageHeader title="Pengaturan" description="Profil toko, preferensi, akun, tampilan, dan pengelolaan data." />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
        <nav className="hidden lg:block" aria-label="Bagian pengaturan">
          <ul className="sticky top-24 space-y-1 text-sm">
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="block rounded-md px-3 py-2 text-muted-foreground hover:bg-muted hover:text-foreground">
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0 space-y-4">
          <Card id="toko" className="scroll-mt-24">
            <CardHeader title="Profil toko" description="Tampil di struk dan laporan." />
            <CardBody>
              <StoreProfileForm initial={{ name: auth.store.name, address: auth.store.address ?? "", phone: auth.store.phone ?? "" }} />
            </CardBody>
          </Card>
          <Card id="preferensi" className="scroll-mt-24">
            <CardHeader title="Preferensi" />
            <CardBody>
              <PreferencesForm
                initial={{
                  timezoneOffsetMin: auth.settings.timezoneOffsetMin,
                  dateFormat: auth.settings.dateFormat,
                  defaultMinStock: auth.settings.defaultMinStock,
                  receiptFooter: auth.settings.receiptFooter ?? "",
                }}
              />
            </CardBody>
          </Card>
          <Card id="kategori-kas" className="scroll-mt-24">
            <CardHeader
              title="Kategori pemasukan & pengeluaran"
              description="Kategori bertanda Otomatis diisi oleh penjualan, pembelian, dan pembayaran utang/piutang."
            />
            <CardBody>
              <CashCategoryManager categories={categories} />
            </CardBody>
          </Card>
          <Card id="akun" className="scroll-mt-24">
            <CardHeader title="Akun" />
            <CardBody className="space-y-6">
              <AccountForm initial={{ name: auth.user.name, email: auth.user.email }} />
              <div className="border-t border-border pt-5">
                <p className="mb-3 flex items-center gap-2 text-sm font-medium">
                  <ShieldCheck className="size-4 text-primary" /> Keamanan
                </p>
                <PasswordForm />
                <p className="mt-3 text-xs text-muted-foreground">
                  Password disimpan sebagai hash scrypt. Sesi login berlaku 30 hari dan diperpanjang otomatis saat dipakai; mengganti password
                  mengeluarkan semua perangkat lain.
                </p>
              </div>
            </CardBody>
          </Card>
          <Card id="tampilan" className="scroll-mt-24">
            <CardHeader title="Tampilan" description="Disimpan di perangkat ini." />
            <CardBody>
              <ThemeChoice />
            </CardBody>
          </Card>
          <Card id="data" className="scroll-mt-24">
            <CardHeader title="Data" description="Backup lengkap & ekspor ke Excel (CSV)." />
            <CardBody className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Button asChild>
                  <a href="/api/backup">
                    <Download /> Backup lengkap (JSON)
                  </a>
                </Button>
                {[
                  ["products", "Barang"],
                  ["sales", "Penjualan"],
                  ["income", "Pemasukan"],
                  ["expenses", "Pengeluaran"],
                ].map(([r, label]) => (
                  <Button key={r} asChild variant="secondary">
                    <a href={`/api/export/${r}`}>
                      <Download /> {label} (CSV)
                    </a>
                  </Button>
                ))}
              </div>
              <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
                <b>Restore dari backup</b> belum tersedia di versi ini. File backup berisi seluruh data toko (tanpa password) sehingga bisa
                dipulihkan oleh admin ke database. Fitur restore mandiri ada di daftar pengembangan berikutnya.
              </p>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
