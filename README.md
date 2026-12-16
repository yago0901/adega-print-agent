# adega-print-agent

Agente local que roda no PC do caixa (Windows) e imprime direto na impressora térmica, sem diálogo do navegador. Sem nuvem: o app chama o agente em `http://127.0.0.1:9013` a partir do navegador do caixa.

## Antes de usar

Edite a lista `ORIGENS_PADRAO` em `src/config.ts` com o domínio real do seu app. Só essas origens conseguem chamar o agente. Para mudar sem recompilar, crie `%APPDATA%\adega-print-agent\config.json`:

```json
{
  "port": 9013,
  "allowedOrigins": ["https://seu-dominio.com.br"]
}
```

## Desenvolvimento

```
npm install
npm run dev
```

## Teste de impressão sem o app

Impressora de rede:

```
npm run teste -- 192.168.0.50
```

Impressora USB compartilhada no Windows:

```
npm run teste -- spooler:NOME_DO_COMPARTILHAMENTO
```

## Gerar o .exe

```
npm run exe
```

O arquivo sai em `release/adega-print-agent.exe`. Ao ser executado pela primeira vez, ele se registra para iniciar com o Windows. Se já houver um agente na porta (inclusive versão antiga), o novo encerra o anterior e assume o lugar.

## API

Todas as rotas aceitam apenas as origens configuradas.

`GET /status`

```json
{ "online": true, "version": "0.2.0", "autostart": true }
```

`GET /printers` lista as impressoras instaladas no Windows.

`POST /shutdown` encerra o agente agora (continua no inicializar do Windows se já estava).

`POST /disable` remove do inicializar e encerra. Só volta se baixar e executar o `.exe` de novo.

`POST /print` com `Content-Type: application/json`:

```json
{
  "id": "uuid-do-job",
  "type": "cupom",
  "printer": { "connection": "tcp", "host": "192.168.0.50", "port": 9100, "columns": 48, "codePage": "CP860" },
  "payload": {}
}
```

Respostas: `200 {"status":"impresso"}`, `400` para dados inválidos e `500 {"status":"erro","error":"..."}` quando a impressora falha.

Tipos de job: `cupom`, `entrega`, `entrega_concluida` e `teste`. Os três primeiros exigem o `payload` descrito em `src/types.ts` (`PedidoSchema`). Um `id` já impresso é ignorado, o que evita cupom duplicado.

## Chamada a partir do Next

```ts
const resposta = await fetch("http://127.0.0.1:9013/print", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ id: crypto.randomUUID(), type: "cupom", printer, payload: pedido }),
});
```

O app precisa estar em HTTPS e o navegador do caixa deve ser Chrome ou Edge. Na primeira chamada o Chrome pode pedir permissão para acessar a rede local.
