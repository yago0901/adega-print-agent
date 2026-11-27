import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { WindowsPrinter } from "./types.js";

const run = promisify(execFile);

type RawPrinter = { Name?: string; ShareName?: string | null };

export async function listWindowsPrinters(): Promise<WindowsPrinter[]> {
  try {
    const { stdout } = await run("powershell", [
      "-NoProfile",
      "-Command",
      "Get-Printer | Select-Object Name,ShareName | ConvertTo-Json",
    ]);
    const parsed: RawPrinter | RawPrinter[] = JSON.parse(stdout);
    const lista = Array.isArray(parsed) ? parsed : [parsed];
    return lista
      .filter((item): item is RawPrinter & { Name: string } => Boolean(item.Name))
      .map((item) => ({ name: item.Name, shareName: item.ShareName || null }));
  } catch {
    return [];
  }
}
