# node-sped-pdf

> 📄 Conversão simples e prática de XML (NFe/NFC-e/NFS-e) para PDF (DANFE/DANFSe), compatível com Node.js e Browser.

## 💡 Sobre

**node-sped-pdf** é uma biblioteca desenvolvida para facilitar a geração do Documento Auxiliar da Nota Fiscal Eletrônica (DANFE) a partir do XML da NFe (modelo 55) e NFC-e (modelo 65), além do Documento Auxiliar da NFS-e (DANFSe v2.0) a partir do XML da NFS-e do padrão nacional. O projeto permite geração rápida e eficiente, tanto em ambientes Node.js quanto diretamente no navegador.

<div align="center">

📣 **Participe da comunidade!**  
💬 Tire dúvidas, compartilhe experiências e colabore com outros desenvolvedores!

👉 [Grupo de Discussão no Google Groups](https://groups.google.com/g/node-sped-nfe)

![npm](https://img.shields.io/npm/dw/node-sped-pdf)

</div>

---

[🔎 Ver exemplo NFC-e PDF](https://github.com/kalmonv/node-sped-pdf/blob/main/exemplos/DANFCe.pdf)
&nbsp;&nbsp;
[📄 Ver exemplo NFe PDF](https://github.com/kalmonv/node-sped-pdf/blob/main/exemplos/DANFe.pdf)

## ⚙️ Uso sem instalar dependências

Os arquivos distribuídos já incluem as dependências JavaScript. Não é necessário executar `npm i` no projeto consumidor.

## 🚀 Uso em Node.js

Baixe `dist/index.js` da distribuição do projeto e importe-o localmente:

```javascript
import { DANFe, DANFCe, DANFSe } from './dist/index.js';

DANFe({ xml: `XML DA NOTA FISCAL`, consulta: `XML DE CONSULTA`, logo: "http://localhost:5173/logo.jpg" }).then(res => {
  console.log(res)
});
```

## 🟦 TypeScript

O pacote já traz os tipos (`dist/index.d.ts`); não é preciso instalar `@types`. Os tipos das opções também são exportados:

```typescript
import { DANFe, type DANFeOptions } from 'node-sped-pdf';

const opcoes: DANFeOptions = { xml: `XML DA NOTA FISCAL`, creditos: false };
const pdf: Uint8Array = await DANFe(opcoes);
```

Tipos disponíveis: `DANFeOptions`, `DANFCeOptions`, `DAV55Options`, `DANFSeOptions` e `FonteImagem`.

## 🌐 Uso no Browser

Importe o bundle de browser diretamente do CDN (requer conexão com a internet). Ele já inclui todas as dependências:

```html
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <title>Exemplo node-sped-pdf</title>
</head>
<body>
    <select id="modelo">
        <option value="danfe">DANFe (NF-e)</option>
        <option value="danfce">DANFCe (NFC-e)</option>
        <option value="danfse">DANFSe (NFS-e)</option>
    </select>
    <button id="gerar">Gerar PDF</button>
    <br>
    <textarea id="xml" rows="8" style="width:100%" placeholder="Cole aqui o XML"></textarea>
    <iframe id="pdf" style="width:100%;height:80vh;border:none"></iframe>

    <script type="module">
      import { DANFe, DANFCe, DANFSe } from 'https://cdn.jsdelivr.net/npm/node-sped-pdf@latest/dist/browser/index.js';

      const geradores = { danfe: DANFe, danfce: DANFCe, danfse: DANFSe };

      document.querySelector("#gerar").addEventListener("click", async () => {
        const xml = document.querySelector("#xml").value;
        const gerar = geradores[document.querySelector("#modelo").value];
        try {
          const pdf = await gerar({ xml });
          const iframe = document.querySelector("#pdf");
          if (iframe.src) URL.revokeObjectURL(iframe.src);
          iframe.src = URL.createObjectURL(new Blob([pdf], { type: "application/pdf" }));
        } catch (erro) {
          alert(erro.message);
        }
      });
    </script>
</body>
</html>
```

Para o DAV55, que recebe um objeto em vez de XML, veja [docs/DAV.md](docs/DAV.md).

### Exemplo local com Vite

Execute `npm run dev` e escolha o documento no seletor da página (ou abra direto com `/?doc=danfe`, `danfce`, `danfse` ou `dav55`). A página lê os arquivos da pasta `public`, que não vão para o GitHub nem para o npm:

| Documento | Arquivo |
|-----------|---------|
| DANFe     | `public/nfe.xml` |
| DANFCe    | `public/nfce.xml` |
| DANFSe    | `public/NFSe.xml` |
| DAV55     | `public/dav55.json` |

A página importa a biblioteca diretamente de `src/index.ts`, então as alterações no código aparecem sem gerar o build. Os PDFs desses exemplos estão em [`exemplos/`](exemplos/).

Para desenvolver este pacote ou gerar novamente os bundles, instale as dependências de desenvolvimento e execute `npm run build`. A geração do código de barras não depende mais do módulo nativo `canvas`.

## 🔖 Parâmetros

### DANFe / DANFCe

| Propriedade | Descrição | Obrigatório |
|-------------|-----------|-------------|
| `xml`       | XML da NFe/NFC-e. | ✅ Sim |
| `logo`      | URL da imagem da logo (HTTP) ou imagem em base64 para exibição no PDF. | ❌ Não |
| `consulta`  | XML de consulta de NFe/NFC-e. Se contiver o evento de cancelamento (110111, ou 110112 na NFC-e), o PDF recebe a marca d'água "CANCELADA". | ❌ Não |
| `cancelada` | `true` para imprimir a marca d'água "CANCELADA" sem precisar do XML de consulta. | ❌ Não |
| `creditos`  | `false` para ocultar o texto "Powered by @node-sped-pdf" no rodapé. Padrão: `true`. | ❌ Não |

## 🧾 NFS-e (DANFSe)

Gera o **DANFSe v2.0** conforme a Nota Técnica SE/CGNFS-e nº 008, a partir do XML da **NFS-e do padrão nacional** (Emissor Nacional / Sefin Nacional, namespace `http://www.sped.fazenda.gov.br/nfse`). O documento é sempre gerado em uma única página A4, com QR Code de consulta pública no portal nacional.

> ⚠️ XMLs de padrões municipais próprios (ABRASF, GINFES, Betha, ISSNet etc.) não são suportados.

```javascript
import { DANFSe } from './dist/index.js';

const pdf = await DANFSe({ xml: `XML DA NFS-e` });
```

| Propriedade   | Descrição | Obrigatório |
|---------------|-----------|-------------|
| `xml`         | XML da NFS-e (padrão nacional). Também aceita o XML envolvido em outras tags, como retornos de API. | ✅ Sim |
| `logo`        | Substitui a logomarca oficial da NFS-e (já embutida na biblioteca e usada por padrão) no canto esquerdo do cabeçalho: URL (HTTP), data URL/base64 ou bytes (`Uint8Array`) de uma imagem PNG ou JPG. | ❌ Não |
| `cancelada`   | `true` para imprimir a marca d'água "CANCELADA". | ❌ Não |
| `substituida` | `true` para imprimir a marca d'água "SUBSTITUÍDA". | ❌ Não |
| `creditos`    | `false` para ocultar o texto "Powered by @node-sped-pdf", impresso discretamente abaixo da borda do documento. Padrão: `true`. | ❌ Não |

O XML da NFS-e não informa se ela foi cancelada ou substituída, por isso essa situação deve ser passada pelos parâmetros acima. NFS-e emitidas em homologação (`tpAmb = 2`) recebem automaticamente a expressão "NFS-e SEM VALIDADE JURÍDICA" no cabeçalho.

## 📄 Licença

Este projeto está sob a licença [MIT](LICENSE).

Os arquivos distribuídos em `dist/` incluem bibliotecas de terceiros, todas com licenças compatíveis (MIT, Zlib e 0BSD). Os avisos de copyright e as licenças delas estão em [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
