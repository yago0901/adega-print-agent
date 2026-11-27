import { registrarAutoInicio } from "./autostart.js";
import { configPath, loadConfig } from "./config.js";
import { startServer } from "./server.js";

async function main(): Promise<void> {
  let config;
  try {
    config = await loadConfig();
  } catch {
    console.error(`Configuração inválida em ${configPath()}`);
    process.exit(1);
  }

  const server = startServer(config);

  server.on("error", (erro: NodeJS.ErrnoException) => {
    if (erro.code === "EADDRINUSE") {
      console.log("O agente já está em execução");
      process.exit(0);
    }
    console.error(erro.message);
    process.exit(1);
  });

  server.on("listening", () => {
    console.log(`Agente de impressão ativo em http://127.0.0.1:${config.port}`);
    void registrarAutoInicio();
  });
}

void main();
