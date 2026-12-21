import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const nextBin = fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url));

const child = spawn(process.execPath, [nextBin, "dev", "-p", "3100"], {
  stdio: "inherit",
  env: {
    ...process.env,
    DESIGN_PREVIEW: "1",
    NEXT_PUBLIC_DESIGN_PREVIEW: "1",
    NEXT_PUBLIC_SUPABASE_URL: "http://preview.invalid",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "preview-anon-key",
  },
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
