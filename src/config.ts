import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { z } from "zod";

const ORIGENS_PADRAO = ["https://adega-gs-ayrosa.vercel.app/", "http://localhost:3000"];

const ConfigSchema = z.object({
  port: z.number().int().default(9101),
  allowedOrigins: z.array(z.string()).default(ORIGENS_PADRAO),
});

export type AppConfig = z.infer<typeof ConfigSchema>;

export function configPath(): string {
  const base = process.env.APPDATA ?? join(homedir(), ".config");
  return join(base, "adega-print-agent", "config.json");
}

export async function loadConfig(): Promise<AppConfig> {
  try {
    const raw = await readFile(configPath(), "utf8");
    return ConfigSchema.parse(JSON.parse(raw));
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code === "ENOENT") return ConfigSchema.parse({});
    throw erro;
  }
}
