import { CharacterSet, PrinterTypes, ThermalPrinter } from "node-thermal-printer";
import type { Pedido, PrinterConfig } from "../types.js";

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

function formatarData(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

function criar(config: PrinterConfig): ThermalPrinter {
  return new ThermalPrinter({
    type: PrinterTypes.EPSON,
    interface: "tcp://127.0.0.1",
    characterSet:
      config.codePage === "CP860" ? CharacterSet.PC860_PORTUGUESE : CharacterSet.PC850_MULTILINGUAL,
    width: config.columns,
    removeSpecialCharacters: false,
    lineCharacter: "-",
  });
}

export function buildReceipt(config: PrinterConfig, pedido: Pedido): Buffer {
  const printer = criar(config);

  printer.alignCenter();
  printer.bold(true);
  printer.println(pedido.loja);
  printer.bold(false);
  printer.println(`Pedido #${pedido.numero}`);
  printer.println(formatarData(pedido.criadoEm));

  printer.alignLeft();
  printer.drawLine();

  for (const item of pedido.itens) {
    printer.println(item.name);
    printer.leftRight(
      `${item.qty} x ${moeda.format(item.unitPrice)}`,
      moeda.format(item.qty * item.unitPrice),
    );
  }

  printer.drawLine();
  printer.bold(true);
  printer.leftRight("TOTAL", moeda.format(pedido.total));
  printer.bold(false);
  printer.println(`Pagamento: ${pedido.pagamento}`);

  printer.drawLine();
  printer.println(`Cliente: ${pedido.cliente.nome}`);
  if (pedido.cliente.telefone) printer.println(`Tel: ${pedido.cliente.telefone}`);
  if (pedido.endereco) printer.println(`Entrega: ${pedido.endereco}`);
  if (pedido.observacao) printer.println(`Obs: ${pedido.observacao}`);

  printer.newLine();
  printer.cut();
  return printer.getBuffer();
}

export function buildDeliverySlip(config: PrinterConfig, pedido: Pedido): Buffer {
  const printer = criar(config);

  printer.alignCenter();
  printer.bold(true);
  printer.println("ENTREGA");
  printer.println(`Pedido #${pedido.numero}`);
  printer.bold(false);
  printer.println(formatarData(pedido.criadoEm));

  printer.alignLeft();
  printer.drawLine();
  printer.bold(true);
  printer.println(pedido.cliente.nome);
  printer.bold(false);
  if (pedido.cliente.telefone) printer.println(`Tel: ${pedido.cliente.telefone}`);
  printer.println(pedido.endereco ?? "Retirada no balcão");
  if (pedido.observacao) printer.println(`Obs: ${pedido.observacao}`);

  printer.drawLine();
  printer.bold(true);
  printer.leftRight("A COBRAR", moeda.format(pedido.total));
  printer.bold(false);
  printer.println(`Pagamento: ${pedido.pagamento}`);

  printer.newLine();
  printer.cut();
  return printer.getBuffer();
}

export function buildTestReceipt(config: PrinterConfig): Buffer {
  const printer = criar(config);

  printer.alignCenter();
  printer.bold(true);
  printer.println("TESTE DE IMPRESSÃO");
  printer.bold(false);
  printer.println("Acentuação: ção ã é ü ô à");
  printer.println(`Colunas: ${config.columns}`);
  printer.println(formatarData(new Date().toISOString()));
  printer.drawLine();
  printer.println("123456789012345678901234567890123456789012345678".slice(0, config.columns));
  printer.newLine();
  printer.cut();
  return printer.getBuffer();
}
