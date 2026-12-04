# DAV - Documento Auxiliar de Venda

| Status | Significado        |
|--------|--------------------|
| 🔴     | Não implementado   |
| 🟢     | Implementado       |

### 🔴 DAV65
Documento Auxiliar de Venda modelo 65 - impressora térmica.

### 🟢 DAV55
Documento Auxiliar de Venda modelo 55 - folha A4. Documento **não fiscal** (cupom/orçamento).

Diferente da DANFe, o DAV55 **não recebe XML**: recebe um objeto JavaScript com os dados da venda.

```javascript
import { DAV55 } from 'node-sped-pdf';

const pdf = await DAV55({
    xml: dados,       // objeto descrito abaixo (obrigatório)
    logo: "https://exemplo.com/logo.png",
    orcamento: true,
    creditos: false
});
// pdf é um Uint8Array
```

## Parâmetros

| Parâmetro   | Tipo                                  | Descrição |
|-------------|---------------------------------------|-----------|
| `xml`       | `object`                              | Dados da venda (veja a estrutura abaixo). **Obrigatório.** |
| `logo`      | `string \| Uint8Array \| ArrayBuffer` | Logo do emitente: URL (http/https), data URL, base64 ou bytes de um PNG/JPG. |
| `imgDemo`   | `string \| Uint8Array \| ArrayBuffer` | Imagem de marca d'água, nos mesmos formatos da logo. |
| `orcamento` | `boolean`                             | Imprime a marca d'água "ORÇAMENTO". Padrão: `false`. |
| `creditos`  | `boolean`                             | `false` oculta o "Powered by @node-sped-pdf" do rodapé. Padrão: `true`. |

## Estrutura do objeto `xml`

Apenas os campos abaixo são lidos; outros campos são ignorados.

### `tagIde` (obrigatório)

| Campo   | Tipo     | Uso |
|---------|----------|-----|
| `nNF`   | `string` | Número do documento ("Codigo º. 000000248"). **Deve ser texto**, não número. |
| `natOp` | `string` | Natureza da operação. |
| `tpNF`  | `string` | `"0"` entrada ou `"1"` saída. |

### `tagEmit` (obrigatório) e `tagDest` (opcional)

Emitente e destinatário usam os mesmos campos. Sem `tagDest`, o quadro do destinatário fica vazio.

| Campo                  | Uso |
|------------------------|-----|
| `xNome`                | Nome / razão social. |
| `CNPJ` ou `CPF`        | Documento, formatado automaticamente. |
| `xLgr`, `nro`, `xBairro`, `CEP` | 1ª linha do endereço: `CENTRO - 78690000, RUA DAS FLORES, N° 100`. |
| `xMun`, `UF`, `fone`   | 2ª linha do endereço: `Nova Xavantina - MT Fone: 6630000000`. |
| `IE`, `IM`, `IEST`     | Somente no emitente: inscrições estadual, municipal e do substituto tributário. |

### `tagProd` (obrigatório)

Lista de produtos (um objeto sozinho também é aceito).

| Campo    | Uso |
|----------|-----|
| `cEAN`   | Coluna "CÓDIGO PRODUTO". |
| `xProd`  | Descrição. |
| `NCM`    | NCM/SH. |
| `CFOP`   | CFOP. |
| `uCom`   | Unidade. |
| `qCom`   | Quantidade. |
| `vUnCom` | Valor unitário. |
| `vDesc`  | Desconto do item (opcional). |
| `vProd`  | Valor total do item. **Não é calculado**: informe o valor já com desconto. |

### `tagDetPag` (obrigatório, pode ser `[]`)

Lista de pagamentos. Com lista vazia, o quadro "PAGAMENTO" não é impresso.

| Campo  | Uso |
|--------|-----|
| `tPag` | Código da forma de pagamento: `01` Dinheiro, `02` Cheque, `03` Cartão de Crédito, `04` Cartão de Débito, `05` Crédito Loja, `10` Vale Alimentação, `11` Vale Refeição, `12` Vale Presente, `13` Vale Combustível, `15` Boleto, `16` Depósito, `17` PIX, `18` Transferência, `19` Fidelidade, `90` Sem pagamento, `99` Outros. |
| `vPag` | Valor pago. |

### `vTotal` (opcional)

Quadro "TOTAIS". Campos ausentes são impressos como `0,00`.

| Campo    | Uso |
|----------|-----|
| `vProd`  | Valor dos produtos. |
| `vFrete` | Valor do frete. |
| `vSeg`   | Valor do seguro. |
| `vDesc`  | Valor do desconto. |
| `vOutro` | Outras despesas acessórias. |
| `vNF`    | Valor total. |

### `taginfAdic` (opcional)

| Campo        | Uso |
|--------------|-----|
| `infCpl`     | Quadro "INFORMAÇÕES COMPLEMENTARES" (até 4 linhas; o excedente é cortado com "..."). |
| `infAdFisco` | Quadro "RESERVADO AO FISCO" (até 4 linhas). |

## Exemplo completo

O mesmo conteúdo está em [`public/dav55.json`](../public/dav55.json), e o PDF gerado em [`exemplos/DAV55.pdf`](../exemplos/DAV55.pdf).

```javascript
import { DAV55 } from 'node-sped-pdf';

const dados = {
    tagIde: { nNF: "248", natOp: "VENDA", tpNF: "1" },
    tagEmit: {
        CNPJ: "11222333000181", xNome: "EMPRESA EXEMPLO LTDA", IE: "130000001",
        xLgr: "RUA DAS FLORES", nro: "100", xBairro: "CENTRO", CEP: "78690000",
        xMun: "Nova Xavantina", UF: "MT", fone: "6630000000"
    },
    tagDest: {
        CPF: "12345678909", xNome: "CLIENTE EXEMPLO",
        xLgr: "AVENIDA BRASIL", nro: "200", xBairro: "JARDIM AMERICA", CEP: "78690000",
        xMun: "Nova Xavantina", UF: "MT"
    },
    tagProd: [
        { cEAN: "7891000100103", xProd: "REFRIGERANTE COLA 2L", NCM: "22021000", CFOP: "5102", uCom: "UN", qCom: 6, vUnCom: 9.5, vDesc: 0, vProd: 57 },
        { cEAN: "7896000700114", xProd: "PAO DE FORMA INTEGRAL 500G", NCM: "19059090", CFOP: "5102", uCom: "UN", qCom: 4, vUnCom: 8.9, vDesc: 1.6, vProd: 34 }
    ],
    tagDetPag: [
        { tPag: "17", vPag: 50 },
        { tPag: "03", vPag: 56 }
    ],
    vTotal: { vProd: 92.6, vFrete: 15, vSeg: 0, vDesc: 1.6, vOutro: 0, vNF: 106 },
    taginfAdic: { infCpl: "Orçamento válido por 7 dias.", infAdFisco: null }
};

DAV55({ xml: dados, orcamento: true }).then(pdf => {
    const url = URL.createObjectURL(new Blob([pdf], { type: "application/pdf" }));
    document.querySelector("#meuIframe").src = url;
});
```

### Em TypeScript

```typescript
import { DAV55, type DAV55Options } from 'node-sped-pdf';

const opcoes: DAV55Options = { xml: dados, orcamento: true };
const pdf: Uint8Array = await DAV55(opcoes);
```
