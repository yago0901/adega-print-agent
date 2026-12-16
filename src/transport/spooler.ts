import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

const RAW_PRINT_SCRIPT = `
param(
  [Parameter(Mandatory = $true)][string]$PrinterName,
  [Parameter(Mandatory = $true)][string]$FilePath
)
$ErrorActionPreference = "Stop"
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class AdegaRawPrinter {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  public struct DOCINFO {
    [MarshalAs(UnmanagedType.LPWStr)] public string pDocName;
    [MarshalAs(UnmanagedType.LPWStr)] public string pOutputFile;
    [MarshalAs(UnmanagedType.LPWStr)] public string pDataType;
  }
  [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)]
  public static extern bool OpenPrinter(string pPrinterName, out IntPtr phPrinter, IntPtr pDefault);
  [DllImport("winspool.drv", SetLastError = true)]
  public static extern bool ClosePrinter(IntPtr hPrinter);
  [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)]
  public static extern int StartDocPrinter(IntPtr hPrinter, int Level, ref DOCINFO di);
  [DllImport("winspool.drv", SetLastError = true)]
  public static extern bool EndDocPrinter(IntPtr hPrinter);
  [DllImport("winspool.drv", SetLastError = true)]
  public static extern bool StartPagePrinter(IntPtr hPrinter);
  [DllImport("winspool.drv", SetLastError = true)]
  public static extern bool EndPagePrinter(IntPtr hPrinter);
  [DllImport("winspool.drv", SetLastError = true)]
  public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, int dwCount, out int dwWritten);
}
"@
if (-not (Test-Path -LiteralPath $FilePath)) {
  throw "Arquivo de impressao nao encontrado."
}
$bytes = [System.IO.File]::ReadAllBytes($FilePath)
$handle = [IntPtr]::Zero
if (-not [AdegaRawPrinter]::OpenPrinter($PrinterName, [ref]$handle, [IntPtr]::Zero)) {
  $code = [Runtime.InteropServices.Marshal]::GetLastWin32Error()
  throw "Nao foi possivel abrir a impressora '$PrinterName' (codigo $code). Confira se ela esta instalada neste Windows."
}
try {
  $doc = New-Object AdegaRawPrinter+DOCINFO
  $doc.pDocName = "Adega GS"
  $doc.pDataType = "RAW"
  if ([AdegaRawPrinter]::StartDocPrinter($handle, 1, [ref]$doc) -eq 0) {
    throw "A impressora '$PrinterName' recusou o documento."
  }
  try {
    if (-not [AdegaRawPrinter]::StartPagePrinter($handle)) {
      throw "A impressora '$PrinterName' recusou a pagina."
    }
    $ptr = [Runtime.InteropServices.Marshal]::AllocHGlobal($bytes.Length)
    try {
      [Runtime.InteropServices.Marshal]::Copy($bytes, 0, $ptr, $bytes.Length)
      $written = 0
      if (-not [AdegaRawPrinter]::WritePrinter($handle, $ptr, $bytes.Length, [ref]$written)) {
        throw "Falha ao enviar os dados para '$PrinterName'."
      }
    } finally {
      [Runtime.InteropServices.Marshal]::FreeHGlobal($ptr)
    }
    [void][AdegaRawPrinter]::EndPagePrinter($handle)
  } finally {
    [void][AdegaRawPrinter]::EndDocPrinter($handle)
  }
} finally {
  [void][AdegaRawPrinter]::ClosePrinter($handle)
}
`;

/** Envia bytes RAW para a impressora instalada no Windows (nome, não compartilhamento). */
export async function sendSpooler(printerName: string, buffer: Buffer): Promise<void> {
  const id = randomUUID();
  const file = join(tmpdir(), `${id}.bin`);
  const script = join(tmpdir(), `${id}.ps1`);
  await writeFile(file, buffer);
  await writeFile(script, RAW_PRINT_SCRIPT, "utf8");

  try {
    await run(
      "powershell.exe",
      [
        "-NoProfile",
        "-ExecutionPolicy",
        "Bypass",
        "-File",
        script,
        "-PrinterName",
        printerName,
        "-FilePath",
        file,
      ],
      { windowsHide: true },
    );
  } catch (erro) {
    const stderr =
      erro && typeof erro === "object" && "stderr" in erro
        ? String((erro as { stderr?: string }).stderr ?? "")
        : "";
    const linha = stderr
      .split(/\r?\n/)
      .map((item) => item.trim())
      .find(
        (item) =>
          item.startsWith("Nao foi possivel") ||
          item.startsWith("A impressora") ||
          item.startsWith("Falha ao enviar") ||
          item.startsWith("Arquivo de impressao"),
      );
    throw new Error(linha || `Falha ao imprimir em "${printerName}".`);
  } finally {
    await unlink(file).catch(() => undefined);
    await unlink(script).catch(() => undefined);
  }
}
