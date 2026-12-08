"use client";

import Link from "next/link";
import { useState } from "react";
import { CircleAlert, UserPlus } from "lucide-react";
import { useAction } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { currencies, currencyMeta, type Currency } from "@/lib/money";
import { demoLoginAction, loginAction, registerAction } from "@/server/actions/auth";

import { useT } from "@/i18n/client";
function Notice({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div role="alert" className="mt-6 rounded-lg border border-warning/40 bg-warning-soft px-4 py-3 text-sm">
      <p className="flex gap-2">
        <CircleAlert className="mt-0.5 size-4 shrink-0 text-warning" />
        <span>{children}</span>
      </p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function LoginForm({ demo }: { demo: boolean }) {
  const { t } = useT();
  const { run, pending, fieldErrors } = useAction();
  const demoLogin = useAction();
  const [form, setForm] = useState({ email: "", password: "" });
  const [notFound, setNotFound] = useState<string | null>(null);

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">{t("Masuk")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{t("Kelola toko Anda dari HP maupun laptop.")}</p>

      {notFound && (
        <Notice
          action={
            <Button asChild size="sm">
              <Link href={`/register?email=${encodeURIComponent(notFound)}`}>
                <UserPlus /> {" "}{t("Daftar sekarang")}</Link>
            </Button>
          }
        >
          {t("Akun")}{" "}<b>{notFound}</b> {" "}{t("tidak ditemukan. Belum punya akun? Daftar gratis dulu, lalu Anda langsung masuk.")}</Notice>
      )}

      <form
        className="mt-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          setNotFound(null);
          run(() => loginAction(form), {
            onError: (code) => setNotFound(code === "account_not_found" ? form.email.trim().toLowerCase() : null),
          });
        }}
      >
        <Field label={t("Email")} htmlFor="email" error={fieldErrors.email}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            aria-invalid={!!fieldErrors.email}
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </Field>
        <Field label={t("Password")} htmlFor="password" error={fieldErrors.password}>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            aria-invalid={!!fieldErrors.password}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        </Field>
        <Button type="submit" className="w-full" size="lg" loading={pending} disabled={demoLogin.pending}>
          {pending ? t("Memeriksa…") : t("Masuk")}
        </Button>
      </form>
      {demo && (
        <Button
          variant="secondary"
          className="mt-3 w-full"
          size="lg"
          loading={demoLogin.pending}
          disabled={pending}
          onClick={() => demoLogin.run(() => demoLoginAction())}
        >
          {demoLogin.pending ? t("Membuka toko demo…") : t("Coba dengan akun demo")}
        </Button>
      )}
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("Belum punya akun?")}{" "}
        <Link href="/register" className="font-medium text-primary hover:underline">
          {t("Daftar gratis")}</Link>
      </p>
    </div>
  );
}

export function RegisterForm({ initialEmail = "" }: { initialEmail?: string }) {
  const { t, locale } = useT();
  const { run, pending, fieldErrors } = useAction();
  const [form, setForm] = useState({ name: "", storeName: "", email: initialEmail, password: "", currency: (locale === "en" ? "USD" : "IDR") as Currency });
  const [taken, setTaken] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">{t("Buat akun")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{t("Satu akun untuk satu toko. Data langsung tersimpan di server.")}</p>

      {taken && (
        <Notice
          action={
            <Button asChild size="sm" variant="secondary">
              <Link href="/login">{t("Masuk dengan akun ini")}</Link>
            </Button>
          }
        >
          {t("Email")}{" "}<b>{form.email.trim().toLowerCase()}</b> {" "}{t("sudah terdaftar. Silakan masuk, atau pakai email lain.")}</Notice>
      )}

      <form
        className="mt-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          setTaken(false);
          run(() => registerAction(form), { onError: (code) => setTaken(code === "email_taken") });
        }}
      >
        <Field label={t("Nama Anda")} htmlFor="name" error={fieldErrors.name}>
          <Input id="name" autoComplete="name" required value={form.name} onChange={set("name")} autoFocus />
        </Field>
        <Field label={t("Nama toko")} htmlFor="storeName" error={fieldErrors.storeName}>
          <Input id="storeName" required value={form.storeName} onChange={set("storeName")} placeholder={t("Toko Berkah Jaya")} />
        </Field>
        <Field label={t("Mata uang toko")} htmlFor="currency" error={fieldErrors.currency} hint={t("Tidak bisa diganti setelah ada barang atau transaksi.")}>
          <Select id="currency" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value as Currency })}>
            {currencies.map((c) => (
              <option key={c} value={c}>
                {currencyMeta[c].name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("Email")} htmlFor="email" error={fieldErrors.email}>
          <Input id="email" type="email" autoComplete="email" required value={form.email} onChange={set("email")} />
        </Field>
        <Field label={t("Password")} htmlFor="password" error={fieldErrors.password} hint={t("Minimal 8 karakter")}>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={form.password}
            onChange={set("password")}
          />
        </Field>
        <Button type="submit" className="w-full" size="lg" loading={pending} disabled={pending}>
          {pending ? t("Membuat akun…") : t("Daftar & mulai")}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("Sudah punya akun?")}{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">
          {t("Masuk")}</Link>
      </p>
    </div>
  );
}
