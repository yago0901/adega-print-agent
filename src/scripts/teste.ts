import { buildTestReceipt } from "../layout/receipt.js";
import { sendToPrinter } from "../transport/index.js";
import { PrinterConfigSchema } from "../types.js";

function lerArgumento(argumento: string | undefined) {
  if (!argumento) {
    console.error("Uso: npm run teste -- 192.168.0.50[:9100]  ou  npm run teste -- spooler:NOME_DO_COMPARTILHAMENTO");
    process.exit(1);
  }

  if (argumento.startsWith("spooler:")) {
    return PrinterConfigSchema.parse({
      connection: "spooler",
      shareName: argumento.slice("spooler:".length),
    });
  }

  const [host, porta] = argumento.split(":");
  return PrinterConfigSchema.parse({
    connection: "tcp",
    host,
    port: porta ? Number(porta) : 9100,
  });
}

async function main(): Promise<void> {
  const config = lerArgumento(process.argv[2]);
  await sendToPrinter(config, buildTestReceipt(config));
  console.log("Cupom de teste enviado");
}

main().catch((erro) => {
  console.error("Falha ao imprimir:", erro instanceof Error ? erro.message : erro);
  process.exit(1);
});
