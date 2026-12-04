import { PDFDocument, StandardFonts, rgb, degrees, PDFFont } from "pdf-lib"
import { XMLParser } from "fast-xml-parser"
import { drawQRCode } from "./qrCode"
import { incorporarImagem, fontePadrao, limparTexto, dataHoraBR, type FonteImagem } from "./comum"




export type DANFCeOptions = {
    /** XML da NFC-e (nfeProc ou NFe). */
    xml?: string;
    /** Logo do emitente: URL (http/https), data URL, base64 ou bytes de uma imagem PNG/JPG. */
    logo?: FonteImagem | null;
    /** Imagem de marca d'água (ex.: "SEM VALOR FISCAL"), nos mesmos formatos da logo. */
    imgDemo?: FonteImagem | null;
    /** Linhas extras; reservam espaço no fim do cupom. */
    extras?: string[];
    /** Exibe "Powered by @node-sped-pdf". Padrão: true. */
    creditos?: boolean;
    /** Imprime a marca de cancelada mesmo sem o XML de consulta. */
    cancelada?: boolean;
    /** XML de retorno da consulta de situação; detecta o cancelamento (eventos 110111 e 110112). */
    consulta?: string;
}

const DANFCe = async (data: DANFCeOptions = {}): Promise<Uint8Array> => {
    const parser = new XMLParser({
        ignoreAttributes: false,
        attributeNamePrefix: "@",
        parseTagValue: false,       // Evita conversão automática de valores
    });

    function normalizarXML(xml: any) {
        if (xml == "Bad Request") throw xml
        const clear: any = [
            'S:Envelope',
            'S:Body',
            'soapenv:Envelope',
            'soapenv:Body',
            'soap:Envelope',
            'soap:Body',
            'nfeResultMsg',
            'nfeDistDFeInteresseResponse',
            'protNFe',
            'enviNFe',
            'nfeProc'
        ]
        let index = 0;
        while (index < clear.length) {
            if (typeof xml[clear[index]] !== "undefined") {
                xml = { ...xml, ...xml[clear[index]] };
                delete xml[clear[index]];
                index = 0; // reinicia a busca no novo nível
            } else {
                index++;
            }
        }
        return xml;
    }

    var PDF: {
        doc: any;
        pages: any;
        width: number;
        height: number;
        mtBlock: number;
        barCode: string | null;
    } = {
        doc: await PDFDocument.create(),
        pages: [],
        width: 0,
        height: 0,
        mtBlock: 0,
        barCode: null
    }, isBrowser = typeof window !== 'undefined',
        xml = normalizarXML(parser.parse(data.xml || "")),
        logo = data.logo,
        imgDemo = data.imgDemo,
        extras = data.extras || [];

    if (!xml?.NFe?.infNFe) {
        throw new Error("XML inválido para DANFCe: não foi encontrada a tag NFe/infNFe.");
    }


    //Configuração do PDF
    const LARGURA_CUPOM = 230;
    PDF.pages.push(PDF.doc.addPage([LARGURA_CUPOM,
        await bloco0(null) +
        await bloco1(null) +
        await bloco2(null) +
        await bloco3(null) +
        await bloco4(null) +
        await blocoCreditos(null)
    ]));
    PDF.width = (PDF.pages[0]).getWidth();
    PDF.height = (PDF.pages[0]).getHeight();

    // ------------------------   FUNÇOES ------------------------------

    async function addRet(page: any, x: number, y: number, w: number, h: number) {
        page.drawRectangle({
            x: x + 4,
            y: (PDF.height - h) - (y + 4),
            width: (x + w + 8) >= PDF.width ? (PDF.width - x) - 8 : w,
            height: h,
            borderColor: rgb(0, 0, 0),
            borderWidth: 1
        });
    }

    //Linha trajada horizontal
    async function addLTH(page: any, x: number, y: number, h: number) {
        const startX = Math.max(x, 4);
        const endX = Math.min(x + h, PDF.width - 4);
        const fixedY = PDF.height - y - 4;

        page.drawLine({
            start: { x: startX, y: fixedY },
            end: { x: endX, y: fixedY },
            color: rgb(0, 0, 0),
            thickness: 1,
            dashArray: [5, 3],
        });
    }

    //Linha trajada vertical
    async function addLTV(page: any, x: number, y: number, w: number) {
        const fixedX = Math.max(4, Math.min(x, PDF.width - 4));
        const startY = Math.max(PDF.height - y - 4, 4);
        const endY = Math.max(PDF.height - (y + w) - 4, 4);

        page.drawLine({
            start: { x: fixedX, y: startY },
            end: { x: fixedX, y: endY },
            color: rgb(0, 0, 0),
            thickness: 1,
            dashArray: [5, 3],
        });
    }

    async function addTXT({
        page,
        text,
        x,
        y,
        maxWidth,
        fontStyle = 'normal',
        size = 7,
        lineHeight,
        align = 'left',
        cacl = false
    }: {
        page: any;
        text: string;
        x: number;
        y: number;
        maxWidth: number;
        fontStyle?: 'normal' | 'negrito' | 'italic';
        size?: number;
        lineHeight?: number;
        align?: 'left' | 'center' | 'right';
        cacl?: boolean;
    }): Promise<number> {
        let font: PDFFont;

        switch (fontStyle) {
            case 'negrito':
                font = await fontePadrao(PDF.doc, StandardFonts.TimesRomanBold);
                break;
            case 'italic':
                font = await fontePadrao(PDF.doc, StandardFonts.TimesRomanItalic);
                break;
            default:
                font = await fontePadrao(PDF.doc, StandardFonts.TimesRoman);
        }

        // Garante que maxWidth não ultrapasse a largura da página
        if (maxWidth + x > PDF.width) maxWidth = PDF.width - x - 2;

        // Define altura da linha baseada no tamanho da fonte, se não especificada
        const effectiveLineHeight = lineHeight ?? size * .9;

        const lines = wrapText(text, maxWidth, font, size);
        if (cacl) return lines.length;

        lines.forEach((line, index) => {
            const textWidth = font.widthOfTextAtSize(line, size);
            let drawX = x + 4;

            if (align === 'center') {
                drawX = x + (maxWidth - textWidth) / 2;
            } else if (align === 'right') {
                drawX = x + maxWidth - textWidth;
            }

            page.drawText(line, {
                x: drawX,
                y: ((PDF.height - effectiveLineHeight) - (y + 4)) - index * effectiveLineHeight,
                size,
                font,
            });
        });
        return lines.length;
    }


    function wrapText(text: string, maxWidth: number, font: PDFFont, fontSize: number): string[] {
        // Caracteres fora do WinAnsi (ex.: emojis) viram "?" em vez de derrubar a geração
        text = limparTexto(text, font);
        const words = text.split(' ');
        const lines: string[] = [];
        let line = '';

        for (let i = 0; i < words.length; i++) {
            const word = words[i];
            const testLine = line + word + ' ';
            const testWidth = font.widthOfTextAtSize(testLine, fontSize);

            if (testWidth > maxWidth && line !== '') {
                lines.push(line.trim());
                line = word + ' ';
            } else {
                line = testLine;
            }
        }
        if (line.trim() !== '') {
            lines.push(line.trim());
        }
        return lines;
    }

    // "CPF: 000.000.000-00", "CNPJ: 00.000.000/0000-00", "ID ESTRANGEIRO: ..." ou "NÃO INFORMADO"
    function documentoConsumidor(dest: any): string {
        const d = (v: any) => String(v || "").replace(/\D/g, "");
        if (dest?.CNPJ) return `CNPJ: ${d(dest.CNPJ).replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5")}`;
        if (dest?.CPF) return `CPF: ${d(dest.CPF).replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4")}`;
        if (dest?.idEstrangeiro) return `ID ESTRANGEIRO: ${dest.idEstrangeiro}`;
        return "NÃO INFORMADO";
    }

    function enderecoDestinatario(dest: any): string | null {
        const e = dest?.enderDest;
        if (!e) return null;
        return `${e.xLgr || ""}, ${e.nro || "S/N"}, ${e.xBairro || ""}, ${e.xMun || ""}`.toUpperCase();
    }

    // ----------------- FIM FUNÇÕES -----------------------



    // --------------------- blocos ------------------------\

    async function gerarBlocos() {
        await bloco0()
        await bloco1()
        await bloco2()
        await bloco3();
        await bloco4();
        await blocoCreditos();
        if (data.cancelada === true || consultaTemCancelamento(data.consulta)) await marcaCancelada();
    }

    // Procura, em qualquer nível do XML de consulta, um evento de cancelamento:
    // 110111 (Cancelamento) ou 110112 (Cancelamento por substituição, exclusivo da NFC-e)
    function consultaTemCancelamento(consultaXml?: string): boolean {
        if (!consultaXml) return false;
        const procurar = (o: any, nivel = 0): boolean => {
            if (!o || typeof o !== "object" || nivel > 15) return false;
            if (["110111", "110112"].includes(String(o?.infEvento?.tpEvento ?? ""))) return true;
            return Object.values(o).some(v => procurar(v, nivel + 1));
        };
        return procurar(parser.parse(consultaXml));
    }

    // Marca d'água "CANCELADA" na diagonal, dimensionada para caber no cupom
    async function marcaCancelada(page = PDF.pages[(PDF.pages.length - 1)]) {
        const font = await fontePadrao(PDF.doc, StandardFonts.TimesRomanBold);
        const texto = "CANCELADA";
        const ang = Math.atan2(PDF.height, PDF.width);
        const diagonal = Math.hypot(PDF.width, PDF.height);
        const size = Math.min(60, (diagonal * 0.7) / font.widthOfTextAtSize(texto, 1));
        const w = font.widthOfTextAtSize(texto, size);
        const cx = PDF.width / 2, cy = PDF.height / 2;
        page.drawText(texto, {
            x: cx - (w / 2) * Math.cos(ang) + size * 0.35 * Math.sin(ang),
            y: cy - (w / 2) * Math.sin(ang) - size * 0.35 * Math.cos(ang),
            size,
            font,
            color: rgb(0.5, 0.5, 0.5),
            opacity: 0.5,
            rotate: degrees((ang * 180) / Math.PI),
        });
    }



    async function bloco0(page = PDF.pages[(PDF.pages.length - 1)]) {
        if (!page) return 74;

        let me = 0;

        if (logo) {
            await addIMG({ page, img: logo, x: 3, y: PDF.mtBlock + 3, h: 60, w: 60 });
            me += 62;
        }

        const emit = xml?.NFe?.infNFe?.emit || {};
        const enderEmit = emit.enderEmit || {};

        let line = await addTXT({
            page,
            text: `${emit.xNome || "Emitente desconhecido"}`,
            x: 1 + me,
            y: PDF.mtBlock + 5,
            maxWidth: PDF.width,
            align: "center",
            fontStyle: "negrito"
        });

        PDF.mtBlock = (line - 1) * 2.7 + 10;

        await addTXT({
            page,
            text: `CNPJ: ${emit.CNPJ || "N/D"} - I.E.: ${emit.IE || "N/D"}`,
            x: 1 + me,
            y: PDF.mtBlock + 5,
            maxWidth: PDF.width,
            align: "center"
        });

        await addTXT({
            page,
            text: `${enderEmit.xLgr || "Logradouro desconhecido"}, N°${enderEmit.nro || "S/N"}`,
            x: 0 + me,
            y: PDF.mtBlock + 13,
            maxWidth: PDF.width,
            align: "center"
        });

        await addTXT({
            page,
            text: `${enderEmit.xBairro || "Bairro N/D"} - ${enderEmit.CEP || "CEP N/D"}`,
            x: 0 + me,
            y: PDF.mtBlock + 20,
            maxWidth: PDF.width,
            align: "center"
        });

        await addTXT({
            page,
            text: `${enderEmit.xMun || "Cidade N/D"} - ${enderEmit.UF || "UF"} Fone: ${enderEmit.fone || "N/D"}`,
            x: 0 + me,
            y: PDF.mtBlock + 27,
            maxWidth: PDF.width,
            align: "center"
        });

        addLTH(page, 0, PDF.mtBlock + 55, PDF.width);

        await addTXT({
            page,
            text: `DOCUMENTO AUXILIAR DA NOTA FISCAL DE CONSUMIDOR ELETRÔNICA`,
            x: 0,
            y: PDF.mtBlock + 57,
            maxWidth: PDF.width,
            align: "center",
            fontStyle: "negrito"
        });

        addLTH(page, 0, PDF.mtBlock + 72, PDF.width);

        PDF.mtBlock += 74;
        return 1;
    }


    async function bloco1(page = PDF.pages[(PDF.pages.length - 1)]) {
        const produtos = Array.isArray(xml?.NFe?.infNFe?.det)
            ? xml.NFe.infNFe.det
            : xml?.NFe?.infNFe?.det
                ? [xml.NFe.infNFe.det]
                : [];

        if (page == null) {
            let lIndex = 0;
            for (const det of produtos) {
                const prod = det?.prod || {};
                const text = prod.xProd || "";
                const wrappedLines = wrapText(
                    text,
                    230 * 0.42,
                    await fontePadrao(PDF.doc, StandardFonts.TimesRoman),
                    7
                );
                lIndex += wrappedLines.length;
            }
            return 24 + lIndex * 10;
        } else {
            let line = 7,
                lIndex = 0;

            addTXT({ page, text: `CODIGO | DESCRIÇÃO`, x: PDF.width * 0.00, y: PDF.mtBlock, maxWidth: PDF.width * 0.5, align: "left" });
            //addTXT({ page, text: `DESCRICAO`, x: PDF.width * 0.17, y: PDF.mtBlock, maxWidth: PDF.width * 0.2, align: "center" });
            addTXT({ page, text: `QTDE | UN | VL. UNIT | VL. TOTAL`, x: 0, y: PDF.mtBlock, maxWidth: PDF.width * 0.98, align: "right" });

            for (const det of produtos) {
                const prod = det?.prod || {};
                const fmt = (v: any) =>
                    parseFloat(v || "0.00").toLocaleString("pt-BR", {
                        minimumFractionDigits: 2,
                    });

                const xProd = `${prod.cProd} | ${prod.xProd}`;
                const xProdH = await addTXT({
                    page,
                    text: xProd,
                    x: 0,
                    y: PDF.mtBlock + line,
                    maxWidth: PDF.width * 0.5,
                    align: "left",
                });

                const y = PDF.mtBlock + line + (xProdH - 1) * 2.7;

                addTXT({
                    page,
                    text: `${fmt(prod.qCom)} | ${prod.uCom || "UN"} | ${fmt(prod.vUnCom)} | ${fmt(prod.vProd)}`,
                    x: 0,
                    y,
                    maxWidth: PDF.width * 0.98,
                    align: "right",
                });

                line += xProdH * 6.9;
                lIndex += xProdH;
            }

            addLTH(page, 0, 7 + PDF.mtBlock + lIndex * 10, PDF.width);
            PDF.mtBlock += 8 + lIndex * 10;
            return 1;
        }
    }


    async function bloco2(page = PDF.pages[(PDF.pages.length - 1)]) {
        if (!page) {
            const pag = xml?.NFe?.infNFe?.pag || {};
            const detPag = Array.isArray(pag.detPag) ? pag.detPag : [pag.detPag];
            return 40 + (detPag.length * 7)
        };

        const total = xml?.NFe?.infNFe?.total?.ICMSTot || {};
        const pag = xml?.NFe?.infNFe?.pag || {};
        const detPag = Array.isArray(pag.detPag) ? pag.detPag : [pag.detPag];
        const vTroco = parseFloat(pag.vTroco || "0.00");

        const qtdItens = Array.isArray(xml?.NFe?.infNFe?.det)
            ? xml.NFe.infNFe.det.length
            : xml?.NFe?.infNFe?.det ? 1 : 0;

        const fmt = (v: any) =>
            parseFloat(v || "0.00").toLocaleString("pt-BR", { minimumFractionDigits: 2 });

        await addTXT({ page, text: `Qtde. Total de Itens`, x: 0, y: PDF.mtBlock, maxWidth: PDF.width, align: "left" });
        await addTXT({ page, text: `${qtdItens}`, x: 0, y: PDF.mtBlock, maxWidth: PDF.width - 3, align: "right" });

        await addTXT({ page, text: `Valor Total R$`, x: 0, y: PDF.mtBlock + 7, maxWidth: PDF.width, align: "left" });
        await addTXT({ page, text: `${fmt(total.vProd)}`, x: 0, y: PDF.mtBlock + 7, maxWidth: PDF.width - 3, align: "right" });

        await addTXT({ page, text: `Valor a Pagar R$`, x: 0, y: PDF.mtBlock + 14, maxWidth: PDF.width, align: "left" });
        await addTXT({ page, text: `${fmt(total.vNF)}`, x: 0, y: PDF.mtBlock + 14, maxWidth: PDF.width - 3, align: "right" });

        await addTXT({ page, text: `FORMAS PAGAMENTOS`, x: 0, y: PDF.mtBlock + 21, maxWidth: PDF.width, align: "left", fontStyle: "negrito" });
        await addTXT({ page, text: `VALOR PAGO`, x: 0, y: PDF.mtBlock + 21, maxWidth: PDF.width - 3, align: "right", fontStyle: "negrito" });

        let linhaY = PDF.mtBlock + 28;
        const tPagMap: any = {
            "01": "Dinheiro",
            "02": "Cheque",
            "03": "Cartão de Crédito",
            "04": "Cartão de Débito",
            "05": "Crédito Loja",
            "10": "Vale Alimentação",
            "11": "Vale Refeição",
            "12": "Vale Presente",
            "13": "Vale Combustível",
            "15": "Boleto Bancário",
            "16": "Depósito Bancário",
            "17": "Pagamento Instantâneo (PIX)",
            "18": "Transferência bancária, Carteira Digital",
            "19": "Programa de fidelidade",
            "90": "Sem pagamento",
            "99": "Outros"
        };
        for (const pagItem of detPag) {
            if (!pagItem) continue;

            const forma = tPagMap[pagItem.tPag] || "Forma desconhecida";
            const valor = fmt(pagItem.vPag);

            await addTXT({ page, text: forma.toUpperCase(), x: 0, y: linhaY, maxWidth: PDF.width, align: "left" });
            await addTXT({ page, text: valor, x: 0, y: linhaY, maxWidth: PDF.width - 3, align: "right" });

            linhaY += 7;
        }

        await addTXT({ page, text: `TROCO`, x: 0, y: linhaY, maxWidth: PDF.width, align: "left" });
        await addTXT({ page, text: `${fmt(vTroco)}`, x: 0, y: linhaY, maxWidth: PDF.width - 3, align: "right" });

        addLTH(page, 0, linhaY + 8, PDF.width);
        PDF.mtBlock = linhaY + 9;

        return 1;
    }


    async function bloco3(page = PDF.pages[(PDF.pages.length - 1)]) {
        if (!page) {
            // Reserva 7pt por linha do nome e do endereço do destinatário (podem quebrar em mais de uma linha)
            const dest = xml?.NFe?.infNFe.dest || {};
            const fonte = await fontePadrao(PDF.doc, StandardFonts.TimesRomanBold);
            const linhas = (t: string | null) => t ? wrapText(t, LARGURA_CUPOM, fonte, 7).length : 0;
            return 195 + 7 * (linhas(dest.xNome || null) + linhas(enderecoDestinatario(dest)));
        };

        const infNFe = xml?.NFe?.infNFe || {};
        const supl = xml?.NFe?.infNFeSupl || {};
        const ide = infNFe.ide || {};
        const dest = infNFe.dest || {};
        const dataHoraEmissao = dataHoraBR(ide.dhEmi);

        const chave = infNFe["@Id"]?.replace("NFe", "") || "00000000000000000000000000000000000000000000";
        const chaveFormatada = chave.replace(/(\d{4})(?=\d)/g, "$1 ").trim();

        // Protocolo: o normalizarXML move o conteúdo de protNFe para a raiz, então infProt pode estar em qualquer um dos dois
        const infProt = xml.protNFe?.infProt || xml.infProt || null;
        let protocolo: string, dataAut: string;
        if (infProt?.nProt) {
            protocolo = `Protocolo de Autorização ${infProt.nProt}`;
            dataAut = `Data de Autorização ${dataHoraBR(infProt.dhRecbto)}`;
        } else if (String(ide.tpEmis) === "9") {
            protocolo = "EMITIDA EM CONTINGÊNCIA";
            dataAut = "Pendente de autorização";
        } else {
            protocolo = "Protocolo de Autorização não informado";
            dataAut = "";
        }
        const serie = ide.serie || "0";
        const nNF = ide.nNF || "0";

        const consumidor = documentoConsumidor(dest);
        const nomeDest = dest?.xNome || null;
        const endereco = enderecoDestinatario(dest);

        // URL de consulta e QR Code vêm do XML (cada estado tem os seus)
        const urlConsulta = supl.urlChave || "no site da SEFAZ autorizadora";
        const qrCode = supl.qrCode || null;

        // Texto
        await addTXT({ page, text: `Consulte pela Chave de Acesso em`, x: 0, y: PDF.mtBlock, maxWidth: PDF.width, align: "center", fontStyle: "negrito" });
        await addTXT({ page, text: urlConsulta, x: 0, y: PDF.mtBlock + 7, maxWidth: PDF.width, align: "center" });
        await addTXT({ page, text: chaveFormatada, x: 0, y: PDF.mtBlock + 14, maxWidth: PDF.width, align: "center" });

        await addTXT({ page, text: `CONSUMIDOR - ${consumidor}`, x: 0, y: PDF.mtBlock + 21, maxWidth: PDF.width, align: "center", fontStyle: "negrito" });
        PDF.mtBlock += 21;

        // Nome e endereço logo abaixo da linha do consumidor; avança uma linha (7pt) por linha impressa
        if (nomeDest) {
            const n = await addTXT({ page, text: nomeDest, x: 0, y: PDF.mtBlock + 7, maxWidth: PDF.width, align: "center", fontStyle: "negrito", lineHeight: 7 });
            PDF.mtBlock += 7 * n;
        }
        if (endereco) {
            const n = await addTXT({ page, text: endereco, x: 0, y: PDF.mtBlock + 7, maxWidth: PDF.width, align: "center", fontStyle: "negrito", lineHeight: 7 });
            PDF.mtBlock += 7 * n;
        }


        await addTXT({
            page,
            text: `NFC-e n. ${nNF} Serie ${serie} Hs ${dataHoraEmissao}`,
            x: 0,
            y: PDF.mtBlock + 7,
            maxWidth: PDF.width,
            align: "center",
            fontStyle: "negrito"
        });


        // QR Code (sem QR no XML, não desenha um código inválido)
        if (qrCode) {
            drawQRCode(page, qrCode, (PDF.width / 2) - 75, PDF.mtBlock + 25, 150);
        } else {
            await addTXT({ page, text: "QR Code não informado no XML", x: 0, y: PDF.mtBlock + 95, maxWidth: PDF.width, align: "center", fontStyle: "italic" });
        }

        await addTXT({ page, text: protocolo, x: 0, y: PDF.mtBlock + 14, maxWidth: PDF.width, align: "center", fontStyle: "negrito" });
        await addTXT({ page, text: dataAut, x: 0, y: PDF.mtBlock + 21, maxWidth: PDF.width, align: "center", fontStyle: "negrito" });



        // Tributos aproximados (Lei 12.741/2012), a partir do total informado no XML
        const vTotTrib = parseFloat(infNFe.total?.ICMSTot?.vTotTrib || "0");
        await addTXT({
            page,
            text: `Tributos Totais Incidentes (Lei Federal 12.741/2012): R$ ${vTotTrib.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
            x: 0,
            y: PDF.mtBlock + 161,
            maxWidth: PDF.width - 3,
            align: "center"
        });

        PDF.mtBlock += 169;
        return 1;
    }



    //Bloco de informações extras
    async function bloco4(page = PDF.pages[(PDF.pages.length - 1)]) {
        if (page == null) {
            let marg = 0;
            if (typeof extras != "undefined") {
                marg = extras?.length / 2
                marg = Math.round(marg)
            }
            return marg * 7;
        } else {
            addLTH(page, 0, 7 + PDF.mtBlock, PDF.width);
            return 1;
        }
    }

    //Créditos no fim do cupom (desativável com creditos: false)
    async function blocoCreditos(page = PDF.pages[(PDF.pages.length - 1)]) {
        if (data.creditos === false) return 0;
        if (page == null) return 10;
        await addTXT({ page, text: "Powered by @node-sped-pdf", x: 0, y: PDF.height - 12, maxWidth: PDF.width, size: 6, align: "center", fontStyle: "italic" });
        return 1;
    }

    async function addIMG({
        page,
        img,
        x,
        y,
        h,
        w,
    }: {
        page: any;
        img: FonteImagem;
        x: number;
        y: number;
        h: number;
        w: number;
    }) {
        if (!img) return;
        const image = await incorporarImagem(PDF.doc, img);
        page.drawImage(image, {
            x: x,
            y: PDF.height - y - h, // Corrige porque pdf-lib desenha do canto inferior da imagem
            width: w,
            height: h,
        });
    }


    async function blocoDEMO(page = PDF.pages[(PDF.pages.length - 1)]) {
        if (!imgDemo) return;
        const image = await incorporarImagem(PDF.doc, imgDemo);
        page.drawImage(image, { x: 0, y: 0, width: PDF.width, height: PDF.height });
    }

    // --------------------- FIM blocos ------------------------

    // Erros na geração rejeitam a promise (antes ficavam pendentes para sempre)
    await gerarBlocos();
    return await PDF.doc.save() as Uint8Array;
}

export { DANFCe }
