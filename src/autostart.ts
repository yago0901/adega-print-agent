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
