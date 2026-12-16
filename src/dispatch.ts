import {
  buildCompletedDeliverySlip,
  buildDeliverySlip,
  buildReceipt,
  buildTestReceipt,
} from "./layout/receipt.js";
import { sendToPrinter } from "./transport/index.js";
import { PedidoSchema, type Job } from "./types.js";

const LIMITE_HISTORICO = 500;
const jobsProcessados = new Set<string>();

function registrar(jobId: string): void {
  jobsProcessados.add(jobId);
  if (jobsProcessados.size <= LIMITE_HISTORICO) return;
  const maisAntigo = jobsProcessados.values().next().value;
  if (maisAntigo) jobsProcessados.delete(maisAntigo);
}

function montarBuffer(job: Job): Buffer {
  if (job.type === "teste") return buildTestReceipt(job.printer);

  const pedido = PedidoSchema.parse(job.payload);
  if (job.type === "cupom") return buildReceipt(job.printer, pedido);
  if (job.type === "entrega_concluida") {
    return buildCompletedDeliverySlip(job.printer, pedido);
  }
  return buildDeliverySlip(job.printer, pedido);
}

export async function processJob(job: Job): Promise<void> {
  if (jobsProcessados.has(job.id)) return;

  const buffer = montarBuffer(job);
  await sendToPrinter(job.printer, buffer);
  registrar(job.id);
}
