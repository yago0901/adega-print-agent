import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

const CHAVE_RUN = "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run";
const NOME_VALOR = "AdegaPrintAgent";

export async function registrarAutoInicio(): Promise<void> {
  if (process.platform !== "win32" || !("pkg" in process)) return;

  const comando = `powershell.exe -NoProfile -WindowStyle Hidden -Command "Start-Process -WindowStyle Hidden -FilePath '${process.execPath}'"`;

  await run("reg", ["add", CHAVE_RUN, "/v", NOME_VALOR, "/t", "REG_SZ", "/d", comando, "/f"]).catch(
    () => undefined,
  );
}

/** Remove o agente da inicialização do Windows (Run do usuário atual). */
export async function removerAutoInicio(): Promise<boolean> {
  if (process.platform !== "win32") return false;

  try {
    await run("reg", ["delete", CHAVE_RUN, "/v", NOME_VALOR, "/f"]);
    return true;
  } catch {
    return false;
  }
}

export async function autoInicioRegistrado(): Promise<boolean> {
  if (process.platform !== "win32") return false;

  try {
    const { stdout } = await run("reg", ["query", CHAVE_RUN, "/v", NOME_VALOR]);
    return stdout.includes(NOME_VALOR);
  } catch {
    return false;
  }
}
