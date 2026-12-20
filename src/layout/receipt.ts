import { CharacterSet, PrinterTypes, ThermalPrinter } from "node-thermal-printer";
import type { Pedido, PrinterConfig } from "../types.js";

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

function formatarData(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

function criar(config: PrinterConfig): ThermalPrinter {
  const printer = new ThermalPrinter({
    type: PrinterTypes.EPSON,
    interface: "tcp://127.0.0.1",
    characterSet:
      config.codePage === "CP860" ? CharacterSet.PC860_PORTUGUESE : CharacterSet.PC850_MULTILINGUAL,
    width: config.columns,
    removeSpecialCharacters: false,
    lineCharacter: "-",
  });
  // Usa Fonte A (mais larga), negrito e double-strike (ESC G 1) para traço mais grosso.
  printer.setTypeFontA();
  printer.bold(true);
  printer.raw(Buffer.from([0x1b, 0x47, 0x01]));
  return printer;
}

function textoNormal(printer: ThermalPrinter): void {
  printer.setTextNormal();
  printer.setTypeFontA();
  printer.bold(true);
}

function textoAlto(printer: ThermalPrinter): void {
  printer.setTextDoubleHeight();
  printer.setTypeFontA();
  printer.bold(true);
}

function textoGrande(printer: ThermalPrinter): void {
  printer.setTextQuadArea();
  printer.setTypeFontA();
  printer.bold(true);
}

function numeroPedido(pedido: Pedido): string {
  return String(pedido.numero);
}

function imprimirLinhas(printer: ThermalPrinter, text?: string): void {
  if (!text) return;
  for (const line of text.split("\n")) {
    if (line.trim()) printer.println(line);
  }
}

function imprimirCliente(printer: ThermalPrinter, pedido: Pedido): void {
  printer.println(`Cliente: ${pedido.cliente.nome}`);
  if (pedido.cliente.telefone) printer.println(`Tel: ${pedido.cliente.telefone}`);
}

function imprimirItens(printer: ThermalPrinter, pedido: Pedido): void {
  for (const item of pedido.itens) {
    textoAlto(printer);
    printer.println(item.name);
    textoNormal(printer);
    printer.leftRight(
      `${item.qty} x ${moeda.format(item.unitPrice)}`,
      moeda.format(item.qty * item.unitPrice),
    );
  }
}

function imprimirPagamentos(printer: ThermalPrinter, pedido: Pedido): void {
  if (pedido.pagamentos && pedido.pagamentos.length > 0) {
    for (const pagamento of pedido.pagamentos) {
      printer.leftRight(pagamento.descricao, moeda.format(pagamento.valor));
    }
    return;
  }

  if (pedido.pagamento) {
    printer.println(`Pagamento: ${pedido.pagamento}`);
  }
}

function imprimirValores(printer: ThermalPrinter, pedido: Pedido): void {
  if (pedido.taxaEntrega && pedido.taxaEntrega > 0) {
    textoAlto(printer);
    printer.leftRight("Taxa de entrega", moeda.format(pedido.taxaEntrega));
    textoNormal(printer);
  }
  if (pedido.fiado && pedido.fiado > 0) {
    printer.leftRight("Fiado", moeda.format(pedido.fiado));
  }
  if (pedido.recebido && pedido.recebido > 0) {
    printer.leftRight("Dinheiro recebido", moeda.format(pedido.recebido));
  }
  if (pedido.troco && pedido.troco > 0) {
    textoAlto(printer);
    printer.leftRight("TROCO", moeda.format(pedido.troco));
    textoNormal(printer);
  }
}

export function buildReceipt(config: PrinterConfig, pedido: Pedido): Buffer {
  const printer = criar(config);

  printer.alignCenter();
  textoAlto(printer);
  printer.println(pedido.loja);
  printer.println(`Pedido #${numeroPedido(pedido)}`);
  textoNormal(printer);
  printer.println(formatarData(pedido.criadoEm));

  printer.alignLeft();
  printer.drawLine();
  imprimirItens(printer, pedido);

  printer.drawLine();
  textoAlto(printer);
  printer.leftRight("TOTAL", moeda.format(pedido.total));
  textoNormal(printer);
  imprimirPagamentos(printer, pedido);
  imprimirValores(printer, pedido);

  printer.drawLine();
  imprimirCliente(printer, pedido);
  imprimirLinhas(printer, pedido.endereco);
  if (pedido.observacao) printer.println(`Obs: ${pedido.observacao}`);

  printer.newLine();
  printer.cut();
  return printer.getBuffer();
}

export function buildDeliverySlip(config: PrinterConfig, pedido: Pedido): Buffer {
  const printer = criar(config);

  printer.alignCenter();
  textoGrande(printer);
  printer.println("ENTREGA");
  textoAlto(printer);
  printer.println(pedido.loja);
  printer.println(`Pedido #${numeroPedido(pedido)}`);
  textoNormal(printer);
  printer.println(formatarData(pedido.criadoEm));

  printer.alignLeft();
  printer.drawLine();
  textoAlto(printer);
  printer.println(pedido.cliente.nome);
  if (pedido.cliente.telefone) printer.println(`Tel: ${pedido.cliente.telefone}`);
  imprimirLinhas(printer, pedido.endereco ?? "Endereço não informado");
  textoNormal(printer);
  if (pedido.motoboy) printer.println(`Motoboy: ${pedido.motoboy}`);

  if (pedido.itens.length > 0) {
    printer.drawLine();
    imprimirItens(printer, pedido);
  }

  printer.drawLine();
  textoAlto(printer);
  printer.leftRight("TOTAL", moeda.format(pedido.total));
  textoNormal(printer);
  imprimirPagamentos(printer, pedido);
  if (pedido.aCobrar !== undefined) {
    textoAlto(printer);
    printer.leftRight("A COBRAR", moeda.format(pedido.aCobrar));
    textoNormal(printer);
  }
  imprimirValores(printer, pedido);

  printer.drawLine();
  textoAlto(printer);
  printer.println(
    pedido.levarMaquininha ? "LEVAR MAQUININHA: SIM" : "LEVAR MAQUININHA: NÃO",
  );
  textoNormal(printer);
  if (pedido.observacao) printer.println(`Obs: ${pedido.observacao}`);

  printer.newLine();
  printer.cut();
  return printer.getBuffer();
}

export function buildCompletedDeliverySlip(config: PrinterConfig, pedido: Pedido): Buffer {
  const printer = criar(config);

  printer.alignCenter();
  textoAlto(printer);
  printer.println("ENTREGA CONCLUIDA");
  printer.println(pedido.loja);
  printer.println(`Pedido #${numeroPedido(pedido)}`);
  textoNormal(printer);
  printer.println(formatarData(pedido.criadoEm));

  printer.alignLeft();
  printer.drawLine();
  imprimirCliente(printer, pedido);
  imprimirLinhas(printer, pedido.endereco);
  if (pedido.motoboy) printer.println(`Motoboy: ${pedido.motoboy}`);

  printer.drawLine();
  textoAlto(printer);
  printer.leftRight("TOTAL", moeda.format(pedido.total));
  textoNormal(printer);
  imprimirPagamentos(printer, pedido);
  imprimirValores(printer, pedido);

  printer.newLine();
  printer.cut();
  return printer.getBuffer();
}

export function buildTestReceipt(config: PrinterConfig): Buffer {
  const printer = criar(config);

  printer.alignCenter();
  textoAlto(printer);
  printer.println("TESTE DE IMPRESSÃO");
  textoNormal(printer);
  printer.println("Acentuação: ção ã é ü ô à");
  printer.println(`Colunas: ${config.columns}`);
  printer.println(formatarData(new Date().toISOString()));
  printer.drawLine();
  printer.println("123456789012345678901234567890123456789012345678".slice(0, config.columns));
  printer.newLine();
  printer.cut();
  return printer.getBuffer();
}
