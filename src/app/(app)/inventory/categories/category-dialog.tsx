"use client";

import { useState, type ReactNode } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmAction, useAction } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/form-controls";
import { createCategoryAction, deleteCategoryAction, updateCategoryAction } from "@/server/actions/inventory";

export function CategoryDialog({
  category,
  trigger,
}: {
  category?: { id: string; name: string; description: string | null };
  trigger?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(category?.name ?? "");
  const [description, setDescription] = useState(category?.description ?? "");
  const { run, pending, fieldErrors } = useAction();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <Plus /> Tambah kategori
          </Button>
        )}
      </DialogTrigger>
      <DialogContent title={category ? "Edit kategori" : "Kategori baru"}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const input = { name, description: description || null };
            run<unknown>(() => (category ? updateCategoryAction(category.id, input) : createCategoryAction(input)), {
              success: category ? "Kategori diperbarui" : "Kategori ditambahkan",
              onSuccess: () => {
                setOpen(false);
                if (!category) {
                  setName("");
                  setDescription("");
                }
              },
            });
          }}
        >
          <Field label="Nama kategori" htmlFor="cat-name" error={fieldErrors.name} required>
            <Input id="cat-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Rokok, Beras, Minyak…" autoFocus />
          </Field>
          <Field label="Deskripsi" htmlFor="cat-desc" error={fieldErrors.description}>
            <Textarea id="cat-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          </Field>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={pending} disabled={pending || !name.trim()}>
              {pending ? "Menyimpan…" : "Simpan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CategoryRowActions({ category }: { category: { id: string; name: string; description: string | null } }) {
  return (
    <div className="flex gap-1">
      <CategoryDialog
        category={category}
        trigger={
          <Button variant="ghost" size="icon-sm" aria-label={`Edit ${category.name}`}>
            <Pencil />
          </Button>
        }
      />
      <ConfirmAction
        trigger={<Trash2 />}
        triggerProps={{ variant: "ghost", size: "icon-sm", "aria-label": `Hapus ${category.name}` }}
        title={`Hapus kategori ${category.name}?`}
        description="Kategori yang masih berisi barang tidak bisa dihapus. Kategori kosong dipindahkan ke Sampah."
        confirmLabel="Hapus"
        action={() => deleteCategoryAction(category.id)}
        success="Kategori dipindahkan ke Sampah"
      />
    </div>
  );
}
