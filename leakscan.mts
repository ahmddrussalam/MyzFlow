import ts from "typescript";
import { readFileSync, globSync } from "node:fs";
const ID = /\b(tambah|hapus|simpan|batal|dan|yang|untuk|barang|stok|tidak|belum|sudah|pelanggan|supplier|bayar|dari|ke|di|dengan|pemasukan|pengeluaran|penjualan|pembelian|piutang|utang|kas|tunai|laporan|catatan|kategori|toko|semua|hari|bulan|tahun|minggu|lunas|sisa|jumlah|harga|satuan|keterangan|waktu|nama|akun|kata sandi|masuk|keluar|cari|lihat|ubah|pulihkan|sampah|belanja|baru|lama|ini|itu|atau|bisa|harus|lebih)\b/i;
const SKIP_ATTR = new Set(["className","key","href","id","htmlFor","type","name","variant","size","value","autoComplete","inputMode","data-tour","method","role","target","rel","src","alt","lang","side","align","pattern","accept","defaultValue","fill","stroke","dataKey","d"]);
for (const f of globSync("src/**/*.{ts,tsx}")) {
  if (f.includes("i18n") || f.includes("guide.ts") || f.includes("labels.ts") || f.includes("nav.ts") || f.endsWith("units.ts")) continue;
  const sf = ts.createSourceFile(f, readFileSync(f, "utf8"), ts.ScriptTarget.Latest, true, f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const isServer = f.includes("src/server") ;
  const visit = (n: ts.Node) => {
    let text: string | null = null;
    if (ts.isJsxText(n)) text = n.text.trim();
    else if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateExpression(n)) text = n.getText(sf).slice(1, -1);
    if (text && ID.test(text) && /[a-z]/.test(text) && !/^[\w./@-]+$/.test(text)) {
      // inside t( ... ) or <T> or translate?
      let p: ts.Node | undefined = n.parent, ok = false;
      while (p) {
        if (ts.isCallExpression(p) && /^(t|translate|getT|makeT)$/.test(p.expression.getText(sf))) { ok = true; break; }
        if (ts.isJsxElement(p) && p.openingElement.tagName.getText(sf) === "T") { ok = true; break; }
        if (ts.isJsxAttribute(p) && SKIP_ATTR.has(p.name.getText(sf))) { ok = true; break; }
        if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p)) { ok = true; break; }
        if (ts.isNewExpression(p) && /AppError/.test(p.expression.getText(sf))) { ok = true; break; }
        if (ts.isCallExpression(p) && /\.(min|max|regex|refine|email|enum|int|number|string|object|uuid|parse|safeParse|superRefine|addIssue)$|^z\./.test(p.expression.getText(sf))) { ok = true; break; }
        if (ts.isCallExpression(p) && /logActivity|sql|eq|ilike|console|where|select|insert/.test(p.expression.getText(sf))) { ok = true; break; }
        p = p.parent;
      }
      if (!ok && !(isServer)) {
        const { line } = sf.getLineAndCharacterOfPosition(n.getStart(sf));
        console.log(`${f}:${line + 1}  ${text.slice(0, 90)}`);
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
}
