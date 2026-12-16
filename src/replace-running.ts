import { execFile } from "node:child_process";
import http from "node:http";
import { promisify } from "node:util";

const run = promisify(execFile);

type StatusInfo = {
  online: boolean;
  version?: string;
};

function lerStatus(port: number): Promise<StatusInfo | null> {
  return new Promise((resolve) => {
    const req = http.get(
      { host: "127.0.0.1", port, path: "/status", timeout: 2000 },
      (res) => {
        let corpo = "";
        res.on("data", (parte) => (corpo += parte));
        res.on("end", () => {
          try {
            const data = JSON.parse(corpo) as StatusInfo;
            resolve({
              online: Boolean(data.online),
              version: data.version,
            });
          } catch {
            resolve(null);
          }
        });
      },
    );
    req.on("timeout", () => {
      req.destroy();
      resolve(null);
    });
    req.on("error", () => resolve(null));
  });
}

function pedirShutdown(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.request(
      {
        host: "127.0.0.1",
        port,
        path: "/shutdown",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": 2,
        },
        timeout: 2500,
      },
      (res) => {
        res.resume();
        resolve(res.statusCode !== undefined && res.statusCode < 400);
      },
    );
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
    req.on("error", () => resolve(false));
    req.end("{}");
  });
}

async function pidNaPorta(port: number): Promise<number | null> {
  if (process.platform !== "win32") return null;

  try {
    const { stdout } = await run(
      "powershell.exe",
      [
        "-NoProfile",
        "-Command",
        `(Get-NetTCPConnection -LocalPort ${port} -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty OwningProcess)`,
      ],
      { windowsHide: true },
    );
    const pid = Number(String(stdout).trim());
    return Number.isFinite(pid) && pid > 0 ? pid : null;
  } catch {
    return null;
  }
}

async function matarPid(pid: number): Promise<boolean> {
  if (process.platform !== "win32") return false;
  try {
    await run("taskkill.exe", ["/PID", String(pid), "/F"], { windowsHide: true });
    return true;
  } catch {
    return false;
  }
}

function esperar(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Se já houver agente na porta: tenta /shutdown (0.2+); se for antigo ou falhar, mata o PID.
 * Assim executar o .exe novo no cliente substitui a versão anterior.
 */
export async function substituirAgenteAnterior(
  port: number,
  log: (mensagem: string) => void,
): Promise<boolean> {
  const status = await lerStatus(port);
  if (!status?.online) {
    const pid = await pidNaPorta(port);
    if (pid && pid !== process.pid) {
      log(`Porta ${port} ocupada (PID ${pid}). Encerrando processo...`);
      await matarPid(pid);
      await esperar(800);
      return true;
    }
    return false;
  }

  log(
    `Já existe um agente na porta ${port}${status.version ? ` (v${status.version})` : ""}. Substituindo...`,
  );

  if (await pedirShutdown(port)) {
    await esperar(800);
    if (!(await lerStatus(port))?.online) {
      log("Agente anterior encerrado via /shutdown.");
      return true;
    }
  }

  const pid = await pidNaPorta(port);
  if (pid && pid !== process.pid) {
    log(`Encerrando processo anterior (PID ${pid})...`);
    const ok = await matarPid(pid);
    if (ok) {
      await esperar(800);
      log("Agente anterior encerrado.");
      return true;
    }
  }

  log("Não foi possível encerrar o agente anterior automaticamente.");
  return false;
}
