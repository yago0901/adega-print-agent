import http, { type IncomingMessage, type ServerResponse } from "node:http";
import type { AppConfig } from "./config.js";
import { processJob } from "./dispatch.js";
import { listWindowsPrinters } from "./printers-list.js";
import { JobSchema } from "./types.js";

export const AGENT_VERSION = "0.1.0";

const LIMITE_CORPO_BYTES = 1_000_000;

function responder(res: ServerResponse, status: number, corpo: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(corpo));
}

function lerCorpo(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const partes: Buffer[] = [];
    let tamanho = 0;

    req.on("data", (parte: Buffer) => {
      tamanho += parte.length;
      if (tamanho > LIMITE_CORPO_BYTES) {
        reject(new Error("Corpo da requisição grande demais"));
        req.destroy();
        return;
      }
      partes.push(parte);
    });
    req.on("end", () => resolve(Buffer.concat(partes).toString("utf8")));
    req.on("error", reject);
  });
}

function mensagemDeErro(erro: unknown): string {
  return erro instanceof Error ? erro.message : String(erro);
}

function hostValido(host: string | undefined, port: number): boolean {
  return host === `127.0.0.1:${port}` || host === `localhost:${port}`;
}

function aplicarCors(res: ServerResponse, origem: string): void {
  res.setHeader("Access-Control-Allow-Origin", origem);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Private-Network", "true");
  res.setHeader("Access-Control-Max-Age", "600");
}

async function tratarImpressao(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (!req.headers["content-type"]?.includes("application/json")) {
    responder(res, 415, { status: "erro", error: "Use Content-Type: application/json" });
    return;
  }

  let json: unknown;
  try {
    json = JSON.parse(await lerCorpo(req));
  } catch (erro) {
    responder(res, 400, { status: "erro", error: mensagemDeErro(erro) });
    return;
  }

  const parsed = JobSchema.safeParse(json);
  if (!parsed.success) {
    responder(res, 400, { status: "erro", error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") });
    return;
  }

  try {
    await processJob(parsed.data);
    responder(res, 200, { status: "impresso", jobId: parsed.data.id });
  } catch (erro) {
    responder(res, 500, { status: "erro", jobId: parsed.data.id, error: mensagemDeErro(erro) });
  }
}

export function startServer(config: AppConfig): http.Server {
  const server = http.createServer(async (req, res) => {
    if (!hostValido(req.headers.host, config.port)) {
      responder(res, 403, { error: "Host inválido" });
      return;
    }

    const origem = req.headers.origin;
    if (origem) {
      if (!config.allowedOrigins.includes(origem)) {
        responder(res, 403, { error: "Origem não permitida" });
        return;
      }
      aplicarCors(res, origem);
    }

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    const { pathname } = new URL(req.url ?? "/", "http://127.0.0.1");

    if (req.method === "GET" && pathname === "/status") {
      responder(res, 200, { online: true, version: AGENT_VERSION });
      return;
    }

    if (req.method === "GET" && pathname === "/printers") {
      responder(res, 200, { printers: await listWindowsPrinters() });
      return;
    }

    if (req.method === "POST" && pathname === "/print") {
      await tratarImpressao(req, res);
      return;
    }

    responder(res, 404, { error: "Rota não encontrada" });
  });

  server.listen(config.port, "127.0.0.1");
  return server;
}
