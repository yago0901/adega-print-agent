import net from "node:net";

export function sendTcp(host: string, port: number, buffer: Buffer): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const socket = net.createConnection({ host, port }, () => {
      socket.end(buffer, () => resolve());
    });
    socket.setTimeout(5000, () => socket.destroy(new Error("Tempo esgotado ao conectar na impressora")));
    socket.on("error", reject);
  });
}
