"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { useAction } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { createContactAction } from "@/server/actions/transactions";

type Contact = { id: string; name: string };

/** Select a customer/supplier, or add one inline without leaving the form. */
export function ContactPicker({
  kind,
  contacts,
  value,
  onChange,
  error,
  id,
}: {
  kind: "customer" | "supplier";
  contacts: Contact[];
  value: string;
  onChange: (id: string) => void;
  error?: string;
  id?: string;
}) {
  const [list, setList] = useState(contacts);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const { run, pending, fieldErrors } = useAction();
  const label = kind === "customer" ? "pelanggan" : "supplier";

  return (
    <div className="flex gap-2">
      <div className="min-w-0 flex-1">
        <Select id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error}>
          <option value="">— Pilih {label} —</option>
          {list.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="secondary" size="icon" aria-label={`Tambah ${label} baru`} title={`Tambah ${label} baru`}>
            <UserPlus />
          </Button>
        </DialogTrigger>
        <DialogContent title={`Tambah ${label}`}>
          <div className="space-y-4">
            <Field label="Nama" htmlFor="new-contact-name" error={fieldErrors.name} required>
              <Input id="new-contact-name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
            </Field>
            <Field label="No. telepon" htmlFor="new-contact-phone" error={fieldErrors.phone}>
              <Input id="new-contact-phone" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </Field>
            <DialogFooter>
              <Button variant="secondary" onClick={() => setOpen(false)}>
                Batal
              </Button>
              <Button
                loading={pending} disabled={pending || !name.trim()}
                onClick={() =>
                  run(() => createContactAction(kind, { name, phone: phone || null }), {
                    success: `${kind === "customer" ? "Pelanggan" : "Supplier"} ditambahkan`,
                    onSuccess: (c) => {
                      setList((l) => [...l, c].sort((a, b) => a.name.localeCompare(b.name)));
                      onChange(c.id);
                      setOpen(false);
                      setName("");
                      setPhone("");
                    },
                  })
                }
              >
                Simpan
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
