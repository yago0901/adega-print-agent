import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { registrarAutoInicio } from "./autostart.js";
import { configPath, loadConfig } from "./config.js";
import { substituirAgenteAnterior } from "./replace-running.js";
import { startServer } from "./server.js";

const caminhoLog = join(dirname(configPath()), "agent.log");

function log(mensagem: string): void {
  console.log(mensagem);
  try {
    mkdirSync(dirname(caminhoLog), { recursive: true });
    appendFileSync(caminhoLog, `[${new Date().toISOString()}] ${mensagem}\n`);
  } catch {
    // sem permissão de escrita: segue só com o console
  }
}

function sair(codigo: number): void {
  if (codigo !== 0 && process.stdin.isTTY) {
    console.log(`\nDetalhes salvos em ${caminhoLog}`);
    console.log("Pressione Enter para fechar...");
    process.stdin.resume();
    process.stdin.once("data", () => process.exit(codigo));
    return;
  }
  process.exit(codigo);
}

process.on("uncaughtException", (erro) => {
  log(`Erro inesperado: ${erro.stack ?? erro.message}`);
  sair(1);
});

async function main(): Promise<void> {
  let config;
  try {
    config = await loadConfig();
  } catch (erro) {
    log(
      `Configuração inválida em ${configPath()}: ${erro instanceof Error ? erro.message : String(erro)}`,
    );
    log("Corrija ou apague esse arquivo e abra o agente de novo.");
    return sair(1);
  }

  // Se já houver agente (inclusive versão antiga), encerra e assume a porta.
  await substituirAgenteAnterior(config.port, log);

  const server = startServer(config);

  server.on("error", async (erro: NodeJS.ErrnoException) => {
    if (erro.code === "EADDRINUSE") {
      const trocou = await substituirAgenteAnterior(config.port, log);
      if (trocou) {
        try {
          server.listen(config.port, "127.0.0.1");
          return;
        } catch (retryErro) {
          log(
            `Ainda não foi possível abrir a porta ${config.port}: ${retryErro instanceof Error ? retryErro.message : String(retryErro)}`,
          );
          return sair(1);
        }
      }
      log(
        `A porta ${config.port} está sendo usada por outro programa. Feche-o ou troque "port" em ${configPath()}.`,
      );
      return sair(1);
    }
    log(`Erro ao iniciar o servidor: ${erro.message}`);
    return sair(1);
  });

  server.on("listening", () => {
    log(`Agente de impressão ativo em http://127.0.0.1:${config.port}`);
    void registrarAutoInicio();
  });
}

void main();
