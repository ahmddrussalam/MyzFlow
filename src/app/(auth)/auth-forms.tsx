"use client";

import Link from "next/link";
import { useState } from "react";
import { useAction } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form-controls";
import { demoLoginAction, loginAction, registerAction } from "@/server/actions/auth";

export function LoginForm({ demo }: { demo: boolean }) {
  const { run, pending, fieldErrors } = useAction();
  const [form, setForm] = useState({ email: "", password: "" });
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Masuk</h1>
      <p className="mt-1 text-sm text-muted-foreground">Kelola toko Anda dari HP maupun laptop.</p>
      <form
        className="mt-8 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => loginAction(form));
        }}
      >
        <Field label="Email" htmlFor="email" error={fieldErrors.email}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </Field>
        <Field label="Password" htmlFor="password" error={fieldErrors.password}>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        </Field>
        <Button type="submit" className="w-full" size="lg" disabled={pending}>
          {pending ? "Memeriksa…" : "Masuk"}
        </Button>
      </form>
      {demo && (
        <Button variant="secondary" className="mt-3 w-full" size="lg" disabled={pending} onClick={() => run(() => demoLoginAction())}>
          Coba dengan akun demo
        </Button>
      )}
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Belum punya akun?{" "}
        <Link href="/register" className="font-medium text-primary hover:underline">
          Daftar gratis
        </Link>
      </p>
    </div>
  );
}

export function RegisterForm() {
  const { run, pending, fieldErrors } = useAction();
  const [form, setForm] = useState({ name: "", storeName: "", email: "", password: "" });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Buat akun</h1>
      <p className="mt-1 text-sm text-muted-foreground">Satu akun untuk satu toko. Data langsung tersimpan di server.</p>
      <form
        className="mt-8 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => registerAction(form));
        }}
      >
        <Field label="Nama Anda" htmlFor="name" error={fieldErrors.name}>
          <Input id="name" autoComplete="name" required value={form.name} onChange={set("name")} />
        </Field>
        <Field label="Nama toko" htmlFor="storeName" error={fieldErrors.storeName}>
          <Input id="storeName" required value={form.storeName} onChange={set("storeName")} placeholder="Toko Berkah Jaya" />
        </Field>
        <Field label="Email" htmlFor="email" error={fieldErrors.email}>
          <Input id="email" type="email" autoComplete="email" required value={form.email} onChange={set("email")} />
        </Field>
        <Field label="Password" htmlFor="password" error={fieldErrors.password} hint="Minimal 8 karakter">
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
        <Button type="submit" className="w-full" size="lg" disabled={pending}>
          {pending ? "Membuat akun…" : "Daftar & mulai"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Sudah punya akun?{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">
          Masuk
        </Link>
      </p>
    </div>
  );
}
