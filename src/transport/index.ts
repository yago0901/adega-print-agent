import type { PrinterConfig } from "../types.js";
import { sendSpooler } from "./spooler.js";
import { sendTcp } from "./tcp.js";

export async function sendToPrinter(printer: PrinterConfig, buffer: Buffer): Promise<void> {
  if (printer.connection === "tcp") {
    if (!printer.host) throw new Error("Impressora de rede sem host configurado");
    await sendTcp(printer.host, printer.port, buffer);
    return;
  }

  if (!printer.shareName) throw new Error("Impressora USB sem nome de compartilhamento");
  await sendSpooler(printer.shareName, buffer);
}
