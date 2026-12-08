"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { MoneyInput, NumberInput, useAction } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import { formatMoney } from "@/lib/money";
import { createProductAction, updateProductAction } from "@/server/actions/inventory";

import { useT } from "@/i18n/client";
import { useCurrency } from "@/components/currency";
export interface ProductFormValues {
  categoryId: string;
  name: string;
  sku: string;
  baseUnit: string;
  buyPrice: number;
  sellPrice: number;
  minStock: number;
  openingStock: number;
  description: string;
  units: Array<{ name: string; factor: number; sellPrice: number }>;
}

/** Common unit names offered while typing, in the UI language (the user can type anything). */
const unitSuggestions = {
  id: ["pcs", "bungkus", "batang", "sachet", "botol", "kaleng", "kg", "ons", "gram", "liter", "dus", "pak", "slop", "karung", "lusin"],
  en: ["pcs", "pack", "bar", "sachet", "bottle", "can", "kg", "oz", "lb", "g", "liter", "box", "carton", "bag", "dozen"],
};

export function ProductForm({
  categories,
  initial,
  productId,
  defaultMinStock,
}: {
  categories: Array<{ id: string; name: string }>;
  initial?: ProductFormValues;
  productId?: string;
  defaultMinStock: number;
}) {
  const { t, locale } = useT();
  const currency = useCurrency();
  const router = useRouter();
  const { run, pending, fieldErrors } = useAction();
  const [v, setV] = useState<ProductFormValues>(
    initial ?? {
      categoryId: categories[0]?.id ?? "",
      name: "",
      sku: "",
      baseUnit: "pcs",
      buyPrice: 0,
      sellPrice: 0,
      minStock: defaultMinStock,
      openingStock: 0,
      description: "",
      units: [],
    },
  );
  const set = <K extends keyof ProductFormValues>(k: K, value: ProductFormValues[K]) => setV((s) => ({ ...s, [k]: value }));
  const margin = v.sellPrice - v.buyPrice;
  const err = (k: string) => fieldErrors[k];

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const payload = { ...v, sku: v.sku || null, description: v.description || null };
    if (productId) {
      run(() => updateProductAction(productId, payload), {
        success: t("Barang diperbarui"),
        onSuccess: () => router.push(`/inventory/products/${productId}`),
      });
    } else {
      run(() => createProductAction(payload), {
        success: t("Barang ditambahkan"),
        onSuccess: (d) => router.push(`/inventory/products/${d.id}`),
      });
    }
  }

  if (categories.length === 0) {
    return (
      <Card>
        <CardBody>
          <p className="text-sm">{t("Belum ada kategori. Barang harus berada di dalam kategori.")}</p>
          <Button asChild className="mt-3">
            <Link href="/inventory/categories">{t("Buat kategori dulu")}</Link>
          </Button>
        </CardBody>
      </Card>
    );
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-4">
        <Card>
          <CardHeader title={t("Informasi barang")} />
          <CardBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t("Nama barang")} htmlFor="name" error={err("name")} required className="sm:col-span-2">
              <Input id="name" value={v.name} onChange={(e) => set("name", e.target.value)} placeholder={t("Rokok A 16")} autoFocus={!productId} />
            </Field>
            <Field label={t("Kategori")} htmlFor="categoryId" error={err("categoryId")} required>
              <Select id="categoryId" value={v.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("Kode barang / SKU")} htmlFor="sku" error={err("sku")} hint={t("Opsional, mis. kode barcode")}>
              <Input id="sku" value={v.sku} onChange={(e) => set("sku", e.target.value)} />
            </Field>
            <Field label={t("Deskripsi")} htmlFor="description" error={err("description")} className="sm:col-span-2">
              <Textarea id="description" value={v.description} onChange={(e) => set("description", e.target.value)} rows={2} />
            </Field>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title={t("Satuan & harga")}
            description={t("Stok dihitung dalam satuan dasar (satuan terkecil yang Anda jual).")}
          />
          <CardBody className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label={t("Satuan dasar")} htmlFor="baseUnit" error={err("baseUnit")} required>
              <Input id="baseUnit" list="unit-suggestions" value={v.baseUnit} onChange={(e) => set("baseUnit", e.target.value)} />
            </Field>
            <Field label={t("Harga beli / {unit}", { unit: v.baseUnit || t("satuan") })} htmlFor="buyPrice" error={err("buyPrice")}>
              <MoneyInput id="buyPrice" value={v.buyPrice} onChange={(n) => set("buyPrice", n)} />
            </Field>
            <Field
              label={t("Harga jual / {unit}", { unit: v.baseUnit || t("satuan") })}
              htmlFor="sellPrice"
              error={err("sellPrice")}
              hint={v.sellPrice > 0 ? `${t("Margin")} ${formatMoney(margin, currency)}${v.buyPrice ? ` (${Math.round((margin / v.buyPrice) * 100)}%)` : ""}` : undefined}
            >
              <MoneyInput id="sellPrice" value={v.sellPrice} onChange={(n) => set("sellPrice", n)} />
            </Field>
            <datalist id="unit-suggestions">
              {unitSuggestions[locale].map((u) => (
                <option key={u} value={u} />
              ))}
            </datalist>

            <div className="sm:col-span-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[13px] font-medium">{t("Satuan lebih besar (opsional)")}</p>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => set("units", [...v.units, { name: "", factor: 10, sellPrice: v.sellPrice * 10 }])}
                  disabled={v.units.length >= 5}
                >
                  <Plus /> {" "}{t("Tambah satuan")}</Button>
              </div>
              {v.units.length === 0 ? (
                <p className="rounded-md border border-dashed border-border px-3 py-3 text-xs text-muted-foreground">
                  {t("Contoh: 1 slop = 10 bungkus, 1 dus = 40 bungkus, 1 kg = 10 ons. Penjualan & pembelian bisa memakai satuan ini dan stok tetap dihitung tepat.")}</p>
              ) : (
                <div className="space-y-2">
                  {v.units.map((u, i) => (
                    <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2 rounded-md border border-border p-2 sm:grid-cols-[1fr_1fr_1.3fr_auto] sm:items-end">
                      <Field label={t("Nama satuan")} error={err(`units.${i}.name`)}>
                        <Input
                          list="unit-suggestions"
                          value={u.name}
                          placeholder={t("dus")}
                          onChange={(e) => set("units", v.units.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                        />
                      </Field>
                      <Field label={t("Isi ({unit})", { unit: v.baseUnit })} error={err(`units.${i}.factor`)}>
                        <NumberInput
                          value={u.factor}
                          onChange={(n) => set("units", v.units.map((x, j) => (j === i ? { ...x, factor: n } : x)))}
                        />
                      </Field>
                      <Field label={t("Harga jual")} error={err(`units.${i}.sellPrice`)} className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
                        <MoneyInput
                          value={u.sellPrice}
                          onChange={(n) => set("units", v.units.map((x, j) => (j === i ? { ...x, sellPrice: n } : x)))}
                        />
                      </Field>
                      <Button
                        variant="danger-ghost"
                        size="icon"
                        aria-label={t("Hapus satuan")}
                        className="self-end"
                        onClick={() => set("units", v.units.filter((_, j) => j !== i))}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardBody>
        </Card>
      </div>

      <div className="space-y-4">
        <Card>
          <CardHeader title={t("Stok")} />
          <CardBody className="space-y-4">
            {!productId && (
              <Field label={t("Stok awal ({unit})", { unit: v.baseUnit })} htmlFor="openingStock" error={err("openingStock")} hint={t("Jumlah barang yang ada sekarang")}>
                <NumberInput id="openingStock" value={v.openingStock} onChange={(n) => set("openingStock", n)} />
              </Field>
            )}
            <Field
              label={t("Stok minimum ({unit})", { unit: v.baseUnit })}
              htmlFor="minStock"
              error={err("minStock")}
              hint={t("Notifikasi muncul saat stok ≤ angka ini")}
            >
              <NumberInput id="minStock" value={v.minStock} onChange={(n) => set("minStock", n)} />
            </Field>
            {productId && (
              <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
                {t("Jumlah stok tidak diubah dari sini. Gunakan")}{" "}<b>{t("Sesuaikan stok")}</b> {" "}{t("di halaman barang agar setiap perubahan tercatat di riwayat.")}</p>
            )}
          </CardBody>
        </Card>
        <div className="flex gap-2 lg:flex-col">
          <Button type="submit" size="lg" className="flex-1 lg:flex-none" loading={pending} disabled={pending}>
            {pending ? t("Menyimpan…") : productId ? t("Simpan perubahan") : t("Simpan barang")}
          </Button>
          <Button variant="secondary" size="lg" className="flex-1 lg:flex-none" onClick={() => router.back()} disabled={pending}>
            {t("Batal")}</Button>
        </div>
      </div>
    </form>
  );
}
