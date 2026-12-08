import type { MetadataRoute } from "next";

/** Lets phones "install" MyzFlow from the browser. Data stays online-only by design. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MyzFlow — Smart Store & Financial Management",
    short_name: "MyzFlow",
    description: "Manage Your Store. Understand Your Money.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#0f766e",
    lang: "id",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
    shortcuts: [
      { name: "Penjualan baru", url: "/sales/new" },
      { name: "Semua barang", url: "/inventory/products" },
    ],
  };
}
