import type { NextConfig } from "next";

const preview = process.env.DESIGN_PREVIEW === "1";

const nextConfig: NextConfig = preview
  ? {
      distDir: ".next-preview",
      devIndicators: false,
      typescript: { tsconfigPath: "tsconfig.preview.json" },
      turbopack: {
        resolveAlias: {
          "@/utils/supabase/client": "./src/preview/mockSupabaseClient",
        },
      },
    }
  : {};

export default nextConfig;
