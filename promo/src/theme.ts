import { loadFont } from "@remotion/google-fonts/PlusJakartaSans";

// Plus Jakarta Sans: a typeface designed in Jakarta, fitting for an Indonesian shop app.
export const { fontFamily } = loadFont("normal", { weights: ["500", "600", "700", "800"], subsets: ["latin"] });

export const C = {
  ink: "#031a18",
  deep: "#042f2b",
  teal: "#0f766e",
  bright: "#14b8a6",
  mint: "#5eead4",
  amber: "#fbbf24",
  rose: "#fb7185",
  white: "#ffffff",
  soft: "rgba(255,255,255,0.72)",
};

export const W = 1920;
export const H = 1080;
export const FOOT_W = 1600;
export const FOOT_H = 900;
