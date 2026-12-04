import { PDFDocument, StandardFonts, rgb, degrees, type PDFFont, type RGB } from "pdf-lib"
import { XMLParser } from "fast-xml-parser"
import { drawQRCode } from "./qrCode"
import { cMun2Mun, cUF2UF } from "./extras"
import { NFSE_LOGO } from "../imgs/nfseLogo"
import { incorporarImagem, limparTexto } from "./comum"

/**
 * DANFSe v2.0 - Documento Auxiliar da NFS-e (padrão nacional).
 * Leiaute conforme Nota Técnica SE/CGNFS-e nº 008 (DANFSe) e domínios da NT nº 007.
 */

export type DANFSeOptions = {
    /** XML da NFS-e (padrão nacional). */
    xml?: string;
    /**
     * Substitui a logomarca oficial da NFS-e (padrão) no canto esquerdo do cabeçalho.
     * URL (http/https), data URL, base64 ou bytes de uma imagem PNG/JPG.
     */
    logo?: string | Uint8Array | ArrayBuffer | null;
    /** Imprime a marca d'água "CANCELADA". */
    cancelada?: boolean;
    /** Imprime a marca d'água "SUBSTITUÍDA". */
    substituida?: boolean;
    /** Exibe "Powered by @node-sped-pdf" abaixo da borda do documento. Padrão: true. */
    creditos?: boolean;
}

// ------------------------- Medidas (NT 008, em cm) -------------------------
const CM = 72 / 2.54;
const PAG_W = 595.28, PAG_H = 841.89;              // A4
const X0 = 0.30 * CM, LARG = 20.40 * CM;            // margem esquerda e largura útil
const COL = [0.30, 5.41, 10.51, 15.62].map(v => v * CM);
const SPAN = [0, 5.09, 10.19, 15.30, 20.40].map(v => v * CM);
const TOPO = 0.30 * CM, BASE = 29.40 * CM;          // borda da página
const CANHOTO_Y = 28.10 * CM;
const ROW = 0.63 * CM, ROW_ID = 0.69 * CM, ROW_MSG = 0.40 * CM;
const PAD = 0.08 * CM;
const PRETO = rgb(0, 0, 0);
const VERMELHO = rgb(1, 0, 0);
const URL_CONSULTA = "https://www.nfse.gov.br/ConsultaPublica/?tpc=1&chave=";

// ------------------------- Domínios do leiaute -------------------------
const SITUACAO: Record<string, string> = {
    "100": "NFS-e Gerada",
    "101": "NFS-e de Substituição Gerada",
    "102": "NFS-e de Decisão Judicial ou Administrativa",
    "103": "NFS-e Avulsa",
    "107": "NFS-e MEI",
};
const TP_EMIT: Record<string, string> = { "1": "Prestador", "2": "Tomador", "3": "Intermediário" };
const FIN_NFSE: Record<string, string> = { "0": "NFS-e regular" };
const OP_SIMP_NAC: Record<string, string> = {
    "1": "Não Optante",
    "2": "Optante - Microempreendedor Individual (MEI)",
    "3": "Optante - Microempresa ou Empresa de Pequeno Porte (ME/EPP)",
};
const REG_AP_TRIB_SN: Record<string, string> = {
    "1": "Regime de apuração dos tributos federais e municipal pelo Simples Nacional",
    "2": "Regime de apuração dos tributos federais pelo SN e o ISSQN pela NFS-e conforme respectiva legislação municipal do tributo",
    "3": "Regime de apuração dos tributos federais e municipal pela NFS-e conforme respectivas legislações federal e municipal de cada tributo",
};
const REG_ESP_TRIB: Record<string, string> = {
    "1": "Ato Cooperado (Cooperativa)",
    "2": "Estimativa",
    "3": "Microempresa Municipal",
    "4": "Notário ou Registrador",
    "5": "Profissional Autônomo",
    "6": "Sociedade de Profissionais",
    "9": "Outros",
};
const TRIB_ISSQN: Record<string, string> = {
    "1": "Operação Tributável",
    "2": "Imunidade",
    "3": "Exportação de Serviço",
    "4": "Não Incidência",
};
const TP_IMUNIDADE: Record<string, string> = {
    "1": "Patrimônio, renda ou serviços, uns dos outros (CF88, Art 150, VI, a)",
    "2": "Templos de qualquer culto (CF88, Art 150, VI, b)",
    "3": "Patrimônio, renda ou serviços dos partidos políticos, entidades sindicais, instituições de educação e de assistência social (CF88, Art 150, VI, c)",
    "4": "Livros, jornais, periódicos e o papel destinado a sua impressão (CF88, Art 150, VI, d)",
    "5": "Fonogramas e videofonogramas musicais produzidos no Brasil (CF88, Art 150, VI, e)",
};
const TP_SUSP: Record<string, string> = {
    "1": "Exigibilidade Suspensa por Decisão Judicial",
    "2": "Exigibilidade Suspensa por Processo Administrativo",
};
const TP_BM: Record<string, string> = {
    "1": "Isenção",
    "2": "Redução da BC em percentual",
    "3": "Redução da BC em valor",
    "4": "Alíquota Diferenciada",
};
const TP_RET_ISSQN: Record<string, string> = {
    "1": "Não Retido",
    "2": "Retido pelo Tomador",
    "3": "Retido pelo Intermediário",
};
const TP_RET_PISCOFINS: Record<string, string> = {
    "0": "PIS/COFINS/CSLL Não Retidos",
    "1": "PIS/COFINS Retido",
    "2": "PIS/COFINS Não Retido",
    "3": "PIS/COFINS/CSLL Retidos",
    "4": "PIS/COFINS Retidos, CSLL Não Retido",
    "5": "PIS Retido, COFINS/CSLL Não Retido",
    "6": "COFINS Retido, PIS/CSLL Não Retido",
    "7": "PIS Não Retido, COFINS/CSLL Retidos",
    "8": "PIS/COFINS Não Retidos, CSLL Retido",
    "9": "COFINS Não Retido, PIS/CSLL Retidos",
};

// ------------------------- Formatação -------------------------
const txt = (v: any): string => {
    if (v === undefined || v === null) return "";
    if (typeof v === "object") return v["#text"] !== undefined ? String(v["#text"]).trim() : "";
    return String(v).trim();
};
const vazio = (v: any) => txt(v) === "";
const ou = (v: any, padrao = "-") => vazio(v) ? padrao : txt(v);
const dominio = (tabela: Record<string, string>, v: any) => vazio(v) ? "-" : (tabela[txt(v)] ?? txt(v));
const num = (v: any) => { const n = Number(txt(v)); return isFinite(n) ? n : 0; };
const lista = (v: any): any[] => v === undefined || v === null ? [] : Array.isArray(v) ? v : [v];

function numBR(v: any, casas = 2): string {
    const n = Number(txt(v));
    if (!isFinite(n)) return "-";
    const [int, dec] = Math.abs(n).toFixed(casas).split(".");
    return (n < 0 ? "-" : "") + int.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (casas ? "," + dec : "");
}
const moeda = (v: any) => vazio(v) ? "-" : "R$ " + numBR(v);
const pct = (v: any) => vazio(v) ? "-" : numBR(v) + "%";

function dataBR(v: any): string {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}:\d{2}))?/.exec(txt(v));
    if (!m) return "-";
    return `${m[3]}/${m[2]}/${m[1]}` + (m[4] ? ` ${m[4]}` : "");
}

function docFmt(p: any): string {
    if (!vazio(p?.CNPJ)) return txt(p.CNPJ).replace(/\D/g, "").replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
    if (!vazio(p?.CPF)) return txt(p.CPF).replace(/\D/g, "").replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
    if (!vazio(p?.NIF)) return txt(p.NIF);
    return "-";
}

function foneFmt(v: any): string {
    const d = txt(v).replace(/\D/g, "");
    if (d.length === 10) return d.replace(/^(\d{2})(\d{4})(\d{4})$/, "($1) $2-$3");
    if (d.length === 11) return d.replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3");
    return ou(v);
}
const cepFmt = (v: any) => { const d = txt(v).replace(/\D/g, ""); return d.length === 8 ? d.replace(/^(\d{2})(\d{3})(\d{3})$/, "$1.$2-$3") : ou(v); };
const ibgeFmt = (v: any) => { const d = txt(v); return /^\d{7}$/.test(d) ? `${d.slice(0, 2)}.${d.slice(2)}` : ou(v); };
const ufDoMun = (cMun: any) => cUF2UF[txt(cMun).slice(0, 2)] ?? "";
const nomeMun = (cMun: any) => cMun2Mun[txt(cMun)] ?? "";
const cTribNacFmt = (v: any) => { const d = txt(v); return /^\d{6}$/.test(d) ? d.replace(/^(\d{2})(\d{2})(\d{2})$/, "$1.$2.$3") : ou(v); };
const nbsFmt = (v: any) => { const d = txt(v); return /^\d{9}$/.test(d) ? d.replace(/^(\d)(\d{4})(\d{2})(\d{2})$/, "$1.$2.$3.$4") : ou(v); };

/** "Município / UF / País" a partir do código IBGE, priorizando o nome já presente no XML. */
function localFmt(cMun: any, xNome: any, cPais?: any): string {
    const nome = ou(xNome, nomeMun(cMun) || "-");
    const uf = ufDoMun(cMun) || "-";
    return cPais === undefined ? `${nome} / ${uf}` : `${nome} / ${uf} / ${ou(cPais)}`;
}

/** Localiza o nó NFSe em qualquer nível (XML puro, nfseProc, retorno de API, etc.). */
function localizarNFSe(o: any, nivel = 0): any {
    if (!o || typeof o !== "object" || nivel > 10) return null;
    if (o.NFSe?.infNFSe) return o.NFSe;
    if (o.infNFSe) return o;
    for (const k of Object.keys(o)) {
        const r = localizarNFSe(o[k], nivel + 1);
        if (r) return r;
    }
    return null;
}

/** Dados de identificação de uma pessoa (prestador, tomador, destinatário ou intermediário). */
function dadosPessoa(p: any) {
    const e = p?.end || p?.enderNac || {};
    const nac = e.endNac || (p?.enderNac ? e : null);
    const ext = e.endExt;
    let municipio = "-", ibgeCep = "-";
    if (nac) {
        municipio = `${nomeMun(nac.cMun) || "-"} / ${ou(nac.UF, ufDoMun(nac.cMun) || "-")}`;
        ibgeCep = `${ibgeFmt(nac.cMun)} / ${cepFmt(nac.CEP)}`;
    } else if (ext) {
        municipio = `${ou(ext.xCidade)} / ${ou(ext.xEstProvReg)}`;
        ibgeCep = `${ou(ext.cPais)} / ${ou(ext.cEndPost)}`;
    }
    const endereco = [e.xLgr, e.nro, e.xCpl, e.xBairro].map(txt).filter(Boolean).join(", ") || "-";
    return {
        doc: docFmt(p),
        im: ou(p?.IM),
        fone: foneFmt(p?.fone),
        nome: ou(p?.xNome),
        municipio,
        ibgeCep,
        endereco,
        email: ou(p?.email),
    };
}

// ============================================================================

const DANFSe = async (data: DANFSeOptions = {}): Promise<Uint8Array> => {
    const parser = new XMLParser({
        ignoreAttributes: false,
        attributeNamePrefix: "@",
        parseTagValue: false,       // Evita conversão automática de valores
        removeNSPrefix: true,
    });

    const nfse = localizarNFSe(parser.parse(data.xml || ""));
    if (!nfse?.infNFSe) {
        throw new Error("XML inválido para DANFSe: não foi encontrada a tag NFSe/infNFSe.");
    }

    const inf = nfse.infNFSe;
    const dps = inf.DPS?.infDPS || {};
    const vNFSe = inf.valores || {};
    const vDPS = dps.valores || {};
    const tribMun = vDPS.trib?.tribMun || {};
    const tribFed = vDPS.trib?.tribFed || {};
    const pisCofins = tribFed.piscofins || {};
    const ibsDPS = dps.IBSCBS || {};
    const ibsNFSe = inf.IBSCBS || {};
    const ibsVal = ibsNFSe.valores || {};
    const totCIBS = ibsNFSe.totCIBS || {};
    const chave = txt(inf["@Id"]).replace(/^NFS/, "");

    // --------------------------- PDF ---------------------------
    const doc = await PDFDocument.create();
    const page = doc.addPage([PAG_W, PAG_H]);
    const H = page.getHeight();
    const fonte = await doc.embedFont(StandardFonts.Helvetica);
    const fonteN = await doc.embedFont(StandardFonts.HelveticaBold);
    let y = TOPO; // cursor vertical (de cima para baixo, em pt)

    /** Remove caracteres que a fonte padrão (WinAnsi) não consegue codificar. */
    const limpar = (t: string, f: PDFFont) => limparTexto(t.replace(/[\t\r\n]+/g, " "), f);

    const reticencias = (t: string, max: number) => t.length > max ? t.slice(0, max).trimEnd() + "..." : t;

    function caber(t: string, w: number, size: number, f: PDFFont): string {
        if (f.widthOfTextAtSize(t, size) <= w) return t;
        let s = t;
        while (s.length && f.widthOfTextAtSize(s + "...", size) > w) s = s.slice(0, -1);
        return s.trimEnd() + "...";
    }

    function quebrar(t: string, w: number, size: number, f: PDFFont): string[] {
        const linhas: string[] = [];
        for (const paragrafo of t.split(/\r?\n/)) {
            let linha = "";
            for (let palavra of limpar(paragrafo, f).split(" ")) {
                // Palavras maiores que a linha são quebradas por caractere
                while (f.widthOfTextAtSize(palavra, size) > w) {
                    let i = palavra.length;
                    while (i > 1 && f.widthOfTextAtSize(palavra.slice(0, i), size) > w) i--;
                    if (linha) { linhas.push(linha); linha = ""; }
                    linhas.push(palavra.slice(0, i));
                    palavra = palavra.slice(i);
                }
                const teste = linha ? `${linha} ${palavra}` : palavra;
                if (f.widthOfTextAtSize(teste, size) > w && linha) {
                    linhas.push(linha);
                    linha = palavra;
                } else {
                    linha = teste;
                }
            }
            linhas.push(linha);
        }
        return linhas;
    }

    /** Escreve uma linha de texto. `base` é a linha de base, medida a partir do topo da página. */
    function escrever(t: string, x: number, base: number, o: { size?: number; bold?: boolean; w?: number; align?: "left" | "center" | "right"; cor?: RGB } = {}) {
        const size = o.size ?? 7;
        const f = o.bold ? fonteN : fonte;
        let s = limpar(t, f);
        if (o.w) s = caber(s, o.w, size, f);
        const tw = f.widthOfTextAtSize(s, size);
        let dx = x;
        if (o.w && o.align === "center") dx = x + (o.w - tw) / 2;
        if (o.w && o.align === "right") dx = x + o.w - tw;
        page.drawText(s, { x: dx, y: H - base, size, font: f, color: o.cor ?? PRETO });
    }


    function linhaH(top: number) {
        page.drawLine({ start: { x: X0, y: H - top }, end: { x: X0 + LARG, y: H - top }, thickness: 0.5, color: PRETO });
    }

    type Campo = { l: string; v: string; c: number; s?: number; max?: number };

    /** Desenha um rótulo (6pt negrito) com o conteúdo logo abaixo (7pt). */
    function campo(cp: Campo, top: number, h: number, labelSize = 6) {
        const x = COL[cp.c], w = SPAN[cp.s ?? 1];
        escrever(cp.l, x + PAD, top + labelSize + 2, { size: labelSize, bold: true, w: w - PAD * 2 });
        escrever(cp.max ? reticencias(cp.v, cp.max) : cp.v, x + PAD, top + labelSize + 10, { size: 7, w: w - PAD * 2 });
    }

    /** Uma linha de campos. Com `titulo`, a primeira coluna recebe o título do bloco. */
    function linha(campos: Campo[], titulo?: string, h = ROW) {
        if (titulo) {
            escrever(titulo, COL[0] + PAD, y + 9, { size: 7, bold: true, w: SPAN[1] - PAD * 2 });
        }
        for (const cp of campos) campo(cp, y, h);
        y += h;
    }

    /** Linha suprimível: só é impressa se algum campo tiver conteúdo (NT 008, nota 5). */
    function linhaOpcional(campos: Campo[]) {
        if (campos.some(cp => cp.v !== "-")) linha(campos);
    }

    /** Bloco reduzido a uma única linha centralizada (NT 008, notas 2, 3 e 4). */
    function linhaMsg(t: string) {
        linhaH(y);
        escrever(t, X0, y + 8.5, { size: 7, w: LARG, align: "center" });
        y += ROW_MSG;
    }

    /** Texto com quebra de linha dentro de uma área; retorna a altura usada. */
    function paragrafo(t: string, x: number, top: number, w: number, maxLinhas: number, size = 7): number {
        const alt = size + 1.5;
        let linhas = quebrar(t, w, size, fonte);
        if (linhas.length > maxLinhas) {
            linhas = linhas.slice(0, Math.max(maxLinhas, 0));
            if (linhas.length) linhas[linhas.length - 1] = caber(linhas[linhas.length - 1] + "...", w, size, fonte);
        }
        linhas.forEach((l, i) => page.drawText(l, { x, y: H - (top + size + i * alt), size, font: fonte, color: PRETO }));
        return linhas.length * alt;
    }

    // --------------------------- Blocos ---------------------------

    async function cabecalho() {
        const h = 1.16 * CM;

        {
            const img = await incorporarImagem(doc, data.logo || NFSE_LOGO);
            const boxW = 4.0 * CM, boxH = h - 0.2 * CM;
            const esc = Math.min(boxW / img.width, boxH / img.height);
            const iw = img.width * esc, ih = img.height * esc;
            page.drawImage(img, { x: X0 + PAD, y: H - (y + (h + ih) / 2), width: iw, height: ih });
        }

        const cx = COL[1], cw = SPAN[2];
        escrever("DANFSe v2.0", cx, y + 11, { size: 9, bold: true, w: cw, align: "center" });
        escrever("Documento Auxiliar da NFS-e", cx, y + 21, { size: 9, bold: true, w: cw, align: "center" });
        if (txt(dps.tpAmb) === "2") {
            escrever("NFS-e SEM VALIDADE JURÍDICA", cx, y + 31, { size: 9, bold: true, w: cw, align: "center", cor: VERMELHO });
        }

        const uf = ou(inf.emit?.enderNac?.UF, ufDoMun(dps.cLocEmi) || "-");
        escrever(`Município: ${ou(inf.xLocEmi)} - ${uf}`, COL[3] + PAD, y + 10, { size: 8, w: SPAN[1] - PAD });
        escrever(`Ambiente Gerador: ${ou(inf.ambGer)}`, COL[3] + PAD, y + 18, { size: 6 });
        escrever(`Tipo de Ambiente: ${ou(dps.tpAmb)}`, COL[3] + PAD, y + 25, { size: 6 });

        y += h;
        linhaH(y);
    }

    function identificacao() {
        const topo = y;
        const rotulo = (cps: Campo[], h: number) => { for (const cp of cps) campo(cp, y, h, 7); y += h; };

        rotulo([{ l: "CHAVE DE ACESSO DA NFS-e", v: chave || "-", c: 0, s: 3 }], 0.79 * CM);
        rotulo([
            { l: "NÚMERO DA NFS-e", v: ou(inf.nNFSe), c: 0 },
            { l: "COMPETÊNCIA DA NFS-e", v: dataBR(dps.dCompet), c: 1 },
            { l: "DATA E HORA DA EMISSÃO DA NFS-e", v: dataBR(inf.dhProc), c: 2 },
        ], ROW_ID);
        rotulo([
            { l: "NÚMERO DA DPS", v: ou(dps.nDPS), c: 0 },
            { l: "SÉRIE DA DPS", v: ou(dps.serie), c: 1 },
            { l: "DATA E HORA DA EMISSÃO DA DPS", v: dataBR(dps.dhEmi), c: 2 },
        ], ROW_ID);
        rotulo([
            { l: "EMITENTE DA NFS-e", v: dominio(TP_EMIT, dps.tpEmit), c: 0 },
            { l: "SITUAÇÃO DA NFS-e", v: dominio(SITUACAO, inf.cStat), c: 1, max: 37 },
            { l: "FINALIDADE", v: dominio(FIN_NFSE, ibsDPS.finNFSe), c: 2, max: 37 },
        ], ROW_ID);

        // QR Code: área visível mínima de 1,52 cm em X 17,48 cm / Y 1,67 cm (o desenho inclui zona de silêncio)
        if (chave) {
            const tam = 1.85 * CM, zona = (tam - 1.52 * CM) / 2;
            drawQRCode(page, URL_CONSULTA + chave, 17.48 * CM - zona, 1.67 * CM - zona, tam);
        }
        paragrafo(
            "A autenticidade desta NFS-e pode ser verificada pela leitura deste código QR ou pela consulta da chave de acesso no portal nacional da NFS-e",
            15.80 * CM, Math.max(3.36 * CM, topo + 1.95 * CM), 4.72 * CM, 3, 6
        );
    }

    function blocoPessoa(titulo: string, p: any, o: { im?: boolean; simples?: boolean } = {}) {
        const d = dadosPessoa(p);
        linhaH(y);
        linha([
            { l: "CNPJ / CPF / NIF", v: d.doc, c: 1 },
            ...(o.im === false ? [] : [{ l: "Indicador Municipal (Inscrição)", v: d.im, c: 2 }]),
            { l: "Telefone", v: d.fone, c: 3 },
        ], titulo);
        linha([
            { l: "Nome / Nome Empresarial", v: d.nome, c: 0, s: 2, max: 80 },
            { l: "Município / Sigla UF", v: d.municipio, c: 2 },
            { l: "Código IBGE / CEP", v: d.ibgeCep, c: 3 },
        ]);
        linha([
            { l: "Endereço", v: d.endereco, c: 0, s: 2, max: 77 },
            { l: "E-mail", v: d.email, c: 2, s: 2, max: 80 },
        ]);
        if (o.simples) {
            const reg = p?.regTrib || {};
            linha([
                { l: "Simples Nacional na Data de Competência", v: dominio(OP_SIMP_NAC, reg.opSimpNac), c: 0, max: 37 },
                { l: "Regime de Apuração Tributária pelo SN", v: dominio(REG_AP_TRIB_SN, reg.regApTribSN), c: 1, s: 3, max: 77 },
            ]);
        }
    }

    function prestador() {
        // Os dados do prestador vêm da DPS; nome e endereço podem estar apenas em emit (quando o prestador é o emitente)
        const prest = dps.prest || {};
        const emit = inf.emit || {};
        blocoPessoa("PRESTADOR / FORNECEDOR", {
            ...emit,
            ...prest,
            xNome: prest.xNome ?? emit.xNome,
            end: prest.end,
            enderNac: emit.enderNac,
        }, { simples: true });
    }

    function tomador() {
        if (!dps.toma) return linhaMsg("TOMADOR/ADQUIRENTE DA OPERAÇÃO NÃO IDENTIFICADO NA NFS-e");
        blocoPessoa("TOMADOR / ADQUIRENTE", dps.toma);
    }

    function destinatario() {
        if (ibsDPS.dest) return blocoPessoa("DESTINATÁRIO DA OPERAÇÃO", ibsDPS.dest, { im: false });
        if (txt(ibsDPS.indDest) === "0") return linhaMsg("O DESTINATÁRIO É O PRÓPRIO TOMADOR/ADQUIRENTE DA OPERAÇÃO");
        linhaMsg("DESTINATÁRIO DA OPERAÇÃO NÃO IDENTIFICADO NA NFS-e");
    }

    function intermediario() {
        if (!dps.interm) return linhaMsg("INTERMEDIÁRIO DA OPERAÇÃO NÃO IDENTIFICADO NA NFS-e");
        blocoPessoa("INTERMEDIÁRIO DA OPERAÇÃO", dps.interm);
    }

    function servico(maxLinhasDescricao: number) {
        const serv = dps.serv || {};
        const cServ = serv.cServ || {};
        const loc = serv.locPrest || {};
        linhaH(y);
        linha([
            { l: "Código de Tributação Nacional/Municipal", v: `${cTribNacFmt(cServ.cTribNac)} / ${ou(cServ.cTribMun)}`, c: 1 },
            { l: "Código da NBS", v: nbsFmt(cServ.cNBS), c: 2 },
            { l: "Local da Prestação / Sigla UF / País", v: localFmt(loc.cLocPrestacao, inf.xLocPrestacao, loc.cPaisPrestacao ?? ""), c: 3 },
        ], "SERVIÇO PRESTADO");

        // Descrição do código de tributação (sem rótulo); não exibida quando o item do código nacional for 99
        if (!txt(cServ.cTribNac).startsWith("99")) {
            const desc = reticencias(ou(inf.xTribMun, ou(inf.xTribNac, "")), 167);
            if (desc) y += paragrafo(desc, X0 + PAD, y + 2, LARG - PAD * 2, 2) + 4;
        }

        escrever("Descrição do Serviço", X0 + PAD, y + 8, { size: 6, bold: true });
        y += 9;
        y += paragrafo(reticencias(ou(cServ.xDescServ), 1297), X0 + PAD, y + 1, LARG - PAD * 2, maxLinhasDescricao) + 4;
    }

    function issqn() {
        const trib = txt(tribMun.tribISSQN);
        if (!trib || trib === "4") return linhaMsg("TRIBUTAÇÃO MUNICIPAL (ISSQN) - OPERAÇÃO NÃO SUJEITA AO ISSQN");

        const susp = tribMun.exigSusp || {};
        const regEsp = txt(dps.prest?.regTrib?.regEspTrib);
        const totalDedRed = !vazio(vDPS.vDedRed?.vDR) || !vazio(vNFSe.vCalcDR) || !vazio(ibsVal.vCalcReeRepRes)
            ? moeda(num(vDPS.vDedRed?.vDR ?? vNFSe.vCalcDR) + num(ibsVal.vCalcReeRepRes))
            : "-";

        linhaH(y);
        linha([
            { l: "Tipo de Tributação do ISSQN", v: dominio(TRIB_ISSQN, trib), c: 1 },
            { l: "Município / Sigla UF / País de Incidência do ISSQN", v: localFmt(inf.cLocIncid, inf.xLocIncid, tribMun.cPaisResult ?? ""), c: 2, s: 2 },
        ], "TRIBUTAÇÃO MUNICIPAL (ISSQN)");
        linhaOpcional([
            { l: "Regime Especial de Tributação do ISSQN", v: regEsp && regEsp !== "0" ? dominio(REG_ESP_TRIB, regEsp) : "-", c: 0, max: 37 },
            { l: "Tipo de Imunidade do ISSQN", v: dominio(TP_IMUNIDADE, tribMun.tpImunidade), c: 1, max: 37 },
            { l: "Suspensão da Exigibilidade do ISSQN", v: dominio(TP_SUSP, susp.tpSusp), c: 2, max: 37 },
            { l: "Número Processo Suspensão", v: ou(susp.nProcesso), c: 3 },
        ]);
        linhaOpcional([
            { l: "Benefício Municipal", v: dominio(TP_BM, vNFSe.tpBM), c: 0, max: 37 },
            { l: "Cálculo do BM", v: moeda(vNFSe.vCalcBM ?? tribMun.BM?.vRedBCBM), c: 1 },
            { l: "Total Deduções/Reduções", v: totalDedRed, c: 2 },
            { l: "Desconto Incondicionado", v: moeda(vDPS.vDescCondIncond?.vDescIncond), c: 3 },
        ]);
        linha([
            { l: "BC ISSQN", v: moeda(vNFSe.vBC), c: 0 },
            { l: "Alíquota Aplicada", v: pct(vNFSe.pAliqAplic), c: 1 },
            { l: "Retenção do ISSQN", v: dominio(TP_RET_ISSQN, tribMun.tpRetISSQN), c: 2 },
            { l: "ISSQN Apurado", v: moeda(vNFSe.vISSQN), c: 3 },
        ]);
    }

    // PIS/COFINS: com tpRetPisCofins = 1 (legado), vPis/vCofins são valores retidos (NT 008 / NT 007)
    const pisCofinsRetidoLegado = txt(pisCofins.tpRetPisCofins) === "1";
    const vPisProprio = pisCofinsRetidoLegado ? 0 : num(pisCofins.vPis);
    const vCofinsProprio = pisCofinsRetidoLegado ? 0 : num(pisCofins.vCofins);

    function federal() {
        let contribRetidas = "-";
        if (pisCofinsRetidoLegado) contribRetidas = moeda(num(tribFed.vRetCSLL) + num(pisCofins.vPis) + num(pisCofins.vCofins));
        else if (!vazio(tribFed.vRetCSLL)) contribRetidas = moeda(tribFed.vRetCSLL);

        linhaH(y);
        linha([
            { l: "IRRF", v: moeda(tribFed.vRetIRRF), c: 1 },
            { l: "Contribuição Previdenciária - Retida", v: moeda(tribFed.vRetCP), c: 2 },
            { l: "Contribuições Sociais - Retidas", v: contribRetidas, c: 3 },
        ], "TRIBUTAÇÃO FEDERAL (EXCETO CBS)");

        // Linha impressa apenas para competências até o fim de 2026 (NT 008, nota 6)
        const ano = Number(txt(dps.dCompet).slice(0, 4));
        if (!ano || ano <= 2026) {
            linha([
                { l: "PIS - Débito Apuração Própria", v: pisCofinsRetidoLegado ? moeda(0) : moeda(pisCofins.vPis), c: 0 },
                { l: "COFINS - Débito Apuração Própria", v: pisCofinsRetidoLegado ? moeda(0) : moeda(pisCofins.vCofins), c: 1 },
                { l: "Descrição Contrib. Sociais - Retidas", v: dominio(TP_RET_PISCOFINS, pisCofins.tpRetPisCofins), c: 2, s: 2 },
            ]);
        }
    }

    function ibsCbs() {
        const gIBSCBS = ibsDPS.valores?.trib?.gIBSCBS || {};
        const uf = ibsVal.uf || {}, mun = ibsVal.mun || {}, fed = ibsVal.fed || {};
        const gIBS = totCIBS.gIBS || {};
        const exclusoes = num(vDPS.vDescCondIncond?.vDescIncond) + num(ibsVal.vCalcReeRepRes) + num(vNFSe.vISSQN) + vPisProprio + vCofinsProprio;
        const cLocInc = ibsNFSe.cLocalidadeIncid;

        linhaH(y);
        linha([
            { l: "CST / cClassTrib", v: `${ou(gIBSCBS.CST)} / ${ou(gIBSCBS.cClassTrib)}`, c: 1 },
            {
                l: "Indicador de Operação / Código IBGE Incidência / Município Incidência / Sigla UF",
                v: `${ou(ibsDPS.cIndOp)} / ${ou(cLocInc)} / ${ou(ibsNFSe.xLocalidadeIncid, nomeMun(cLocInc) || "-")} / ${vazio(cLocInc) ? "-" : ufDoMun(cLocInc) || "-"}`,
                c: 2, s: 2,
            },
        ], "TRIBUTAÇÃO IBS / CBS");
        linha([
            { l: "Exclusões e Reduções da Base de Cálculo", v: moeda(exclusoes), c: 0 },
            { l: "Base de Cálculo Após Exclusões e Reduções", v: moeda(ibsVal.vBC), c: 1 },
            { l: "Red. Alíquota IBS / Red. Alíquota CBS", v: `${pct(uf.pRedAliqUF)} / ${pct(mun.pRedAliqMun)} / ${pct(fed.pRedAliqCBS)}`, c: 2 },
            { l: "Alíquota - IBS UF / IBS Mun", v: `${pct(uf.pIBSUF)} / ${pct(mun.pIBSMun)}`, c: 3 },
        ]);
        linha([
            { l: "Alíq. Efetiva Municipal - IBS", v: pct(mun.pAliqEfetMun), c: 0 },
            { l: "Valor Apurado Municipal - IBS", v: moeda(gIBS.gIBSMunTot?.vIBSMun), c: 1 },
            { l: "Alíq. Efetiva Estadual - IBS", v: pct(uf.pAliqEfetUF), c: 2 },
            { l: "Valor Apurado Estadual - IBS", v: moeda(gIBS.gIBSUFTot?.vIBSUF), c: 3 },
        ]);
        linha([
            { l: "Valor Total Apurado - IBS", v: moeda(gIBS.vIBSTot), c: 0 },
            { l: "Alíquota - CBS", v: pct(fed.pCBS), c: 1 },
            { l: "Alíquota Efetiva - CBS", v: pct(fed.pAliqEfetCBS), c: 2 },
            { l: "Valor Total Apurado - CBS", v: moeda(totCIBS.gCBS?.vCBS), c: 3 },
        ]);
    }

    function valorTotal() {
        const desc = vDPS.vDescCondIncond || {};
        linhaH(y);
        linha([
            { l: "VALOR DA OPERAÇÃO / SERVIÇO", v: moeda(vDPS.vServPrest?.vServ), c: 1 },
            { l: "Desconto Incondicionado", v: moeda(desc.vDescIncond), c: 2 },
            { l: "Desconto Condicionado", v: moeda(desc.vDescCond), c: 3 },
        ], "VALOR TOTAL DA NFS-e");
        linha([
            { l: "Total das Retenções (ISSQN / Federais)", v: moeda(vNFSe.vTotalRet), c: 0 },
            { l: "VALOR LÍQUIDO DA NFS-e", v: moeda(vNFSe.vLiq), c: 1 },
            { l: "Total do IBS/CBS", v: moeda(num(totCIBS.gIBS?.vIBSTot) + num(totCIBS.gCBS?.vCBS)), c: 2 },
            { l: "VALOR LÍQUIDO DA NFS-e + IBS/CBS", v: moeda(num(totCIBS.vTotNF)), c: 3 },
        ]);
    }

    function textoComplementar(): string {
        const serv = dps.serv || {};
        const compl = serv.infoCompl || {};
        const obra = serv.obra || ibsDPS.imovel || {};
        const itensPed = lista(compl.gItemPed?.xItemPed).map(txt).filter(Boolean).join(", ");
        const partes: [string, any][] = [
            ["Inf. Cont.", compl.xInfComp],
            ["NFS-e Subst.", dps.subst?.chSubstda],
            ["Doc. Ref.", compl.docRef],
            ["Cod. Obra", obra.cObra],
            ["Insc. Imob.", obra.inscImobFisc],
            ["Cod. Evt.", serv.atvEvento?.idAtvEvt],
            ["Doc. Tec.", compl.idDocTec],
            ["Núm. Ped.", compl.xPed],
            ["Item Ped.", itensPed],
            ["Inf. A. T. Mun.", inf.xOutInf],
        ];
        return reticencias(partes.filter(([, v]) => !vazio(v)).map(([r, v]) => `${r}: ${txt(v)}`).join(" | "), 1997);
    }

    function textoTributos(): string {
        const tot = vDPS.trib?.totTrib || {};
        const prefixo = "Totais aproximados dos Tributos cfe. Lei n° 12.741/2012: ";
        if (tot.vTotTrib) {
            const t = tot.vTotTrib;
            return `${prefixo}Federais: R$ ${numBR(num(t.vTotTribFed))}; Estaduais: R$ ${numBR(num(t.vTotTribEst))}; Municipais: R$ ${numBR(num(t.vTotTribMun))};`;
        }
        if (tot.pTotTrib) {
            const t = tot.pTotTrib;
            return `${prefixo}Federais: ${numBR(num(t.pTotTribFed))} %; Estaduais: ${numBR(num(t.pTotTribEst))} %; Municipais: ${numBR(num(t.pTotTribMun))} %;`;
        }
        if (!vazio(tot.pTotTribSN)) return `${prefixo}Simples Nacional: ${numBR(tot.pTotTribSN)} %;`;
        return `${prefixo}Não informado.`;
    }

    function informacoesComplementares() {
        const h = 0.39 * CM;
        linhaH(y);
        escrever("INFORMAÇÕES COMPLEMENTARES", COL[0] + PAD, y + 8, { size: 7, bold: true });
        y += h;

        const limite = CANHOTO_Y - 0.15 * CM;
        const maxLinhas = (top: number) => Math.floor((limite - top - 2) / 8.5);
        const compl = textoComplementar();
        let top = y + 3;
        if (compl) top += paragrafo(compl, X0 + PAD, top, LARG - PAD * 2, maxLinhas(top) - 1) + 4;
        paragrafo(textoTributos(), X0 + PAD, top, LARG - PAD * 2, Math.max(maxLinhas(top), 1));
        linhaH(CANHOTO_Y - 0.15 * CM);
    }

    function canhoto() {
        const h = 0.67 * CM;
        page.drawRectangle({ x: X0 + PAD, y: H - CANHOTO_Y - h, width: LARG - PAD * 2, height: h, borderColor: PRETO, borderWidth: 0.5 });
        for (const c of [1, 2]) {
            page.drawLine({ start: { x: COL[c], y: H - CANHOTO_Y }, end: { x: COL[c], y: H - CANHOTO_Y - h }, thickness: 0.5, color: PRETO });
        }
        escrever("DATA CIENTIFICAÇÃO:", COL[0] + PAD * 2, CANHOTO_Y + 8, { size: 6, bold: true });
        escrever("IDENTIFICAÇÃO E ASSINATURA", COL[1] + PAD, CANHOTO_Y + 8, { size: 6, bold: true });
        escrever("Nº NFS-e / CHAVE NFS-e", COL[2] + PAD, CANHOTO_Y + 8, { size: 6, bold: true });
        escrever(`${ou(inf.nNFSe)} / ${chave || "-"}`, COL[2] + PAD, CANHOTO_Y + 16, { size: 7, w: SPAN[2] - PAD * 3 });
    }

    function marcaDagua(t: string) {
        const size = 60;
        const w = fonte.widthOfTextAtSize(t, size);
        const ang = Math.atan2(PAG_H, PAG_W);
        const cx = PAG_W / 2, cy = PAG_H / 2;
        page.drawText(t, {
            x: cx - (w / 2) * Math.cos(ang) + size * 0.35 * Math.sin(ang),
            y: cy - (w / 2) * Math.sin(ang) - size * 0.35 * Math.cos(ang),
            size,
            font: fonte,
            color: rgb(0.65, 0.65, 0.65), // cinza K35
            rotate: degrees((ang * 180) / Math.PI),
            opacity: 0.6,
        });
    }

    // --------------------------- Montagem ---------------------------
    // Altura reservada para os blocos abaixo da descrição do serviço, para garantir página única
    const linhasFixasAbaixo = () => {
        let h = 0;
        h += !txt(tribMun.tribISSQN) || txt(tribMun.tribISSQN) === "4" ? ROW_MSG : ROW * 4;
        h += ROW * 2 + ROW * 4 + ROW * 2 + 0.39 * CM + 3 * 8.5; // federal, IBS/CBS, total, inf. compl. (mín. 3 linhas)
        return h;
    };

    await cabecalho();
    identificacao();
    prestador();
    tomador();
    destinatario();
    intermediario();
    const maxDescricao = Math.max(2, Math.floor((CANHOTO_Y - y - linhasFixasAbaixo() - ROW * 2 - 0.5 * CM) / 8.5));
    servico(maxDescricao);
    issqn();
    federal();
    ibsCbs();
    valorTotal();
    informacoesComplementares();
    canhoto();

    // Borda da página (1 pt)
    page.drawRectangle({ x: X0, y: H - BASE, width: LARG, height: BASE - TOPO, borderColor: PRETO, borderWidth: 1 });

    // Créditos fora da borda, no espaço entre o corpo da DANFSe e o fim da página
    if (data.creditos !== false) {
        escrever("Powered by @node-sped-pdf", X0, BASE + 6, { size: 5.5, w: LARG, align: "right", cor: rgb(0.5, 0.5, 0.5) });
    }

    if (data.cancelada) marcaDagua("CANCELADA");
    else if (data.substituida) marcaDagua("SUBSTITUÍDA");

    return await doc.save();
}

export { DANFSe }
