import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

export async function sendSpooler(shareName: string, buffer: Buffer): Promise<void> {
  const file = join(tmpdir(), `${randomUUID()}.bin`);
  await writeFile(file, buffer);
  try {
    await run("cmd", ["/c", "copy", "/b", file, `\\\\localhost\\${shareName}`]);
  } finally {
    await unlink(file).catch(() => undefined);
  }
}
