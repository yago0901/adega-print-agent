import { z } from "zod";

export const PrinterConfigSchema = z.object({
  connection: z.enum(["tcp", "spooler"]),
  host: z.string().optional(),
  port: z.number().int().default(9100),
  shareName: z.string().optional(),
  columns: z.union([z.literal(32), z.literal(42), z.literal(48)]).default(48),
  codePage: z.enum(["CP860", "CP850"]).default("CP860"),
});

export const ItemSchema = z.object({
  name: z.string(),
  qty: z.number(),
  unitPrice: z.number(),
});

export const PagamentoLinhaSchema = z.object({
  descricao: z.string(),
  valor: z.number(),
});

export const PedidoSchema = z.object({
  loja: z.string(),
  numero: z.union([z.string().min(1), z.number().int()]),
  criadoEm: z.string(),
  cliente: z.object({
    nome: z.string(),
    telefone: z.string().optional(),
  }),
  endereco: z.string().optional(),
  itens: z.array(ItemSchema).default([]),
  total: z.number(),
  pagamento: z.string().optional(),
  pagamentos: z.array(PagamentoLinhaSchema).optional(),
  troco: z.number().optional(),
  recebido: z.number().optional(),
  levarMaquininha: z.boolean().optional(),
  aCobrar: z.number().optional(),
  fiado: z.number().optional(),
  taxaEntrega: z.number().optional(),
  motoboy: z.string().optional(),
  observacao: z.string().optional(),
});

export const JobSchema = z.object({
  id: z.string().min(1),
  type: z.enum(["cupom", "entrega", "entrega_concluida", "teste"]),
  printer: PrinterConfigSchema,
  payload: z.unknown().optional(),
});

export type PrinterConfig = z.infer<typeof PrinterConfigSchema>;
export type Pedido = z.infer<typeof PedidoSchema>;
export type Job = z.infer<typeof JobSchema>;

export type WindowsPrinter = {
  name: string;
  shareName: string | null;
};
