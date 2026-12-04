import type { PDFDocument, PDFFont, PDFImage } from "pdf-lib"

// Funções compartilhadas entre os geradores de PDF.

/** Imagem: URL (http/https), data URL, base64 ou bytes de um PNG/JPG. */
export type FonteImagem = string | Uint8Array | ArrayBuffer;

/**
 * Carrega os bytes de uma imagem a partir de:
 * - URL http(s), blob: ou caminho relativo (via fetch; funciona no Node e no browser);
 * - data URL ("data:image/png;base64,...") ou base64 puro;
 * - bytes (Uint8Array/Buffer ou ArrayBuffer).
 */
export async function carregarImagem(src: FonteImagem): Promise<Uint8Array> {
    if (src instanceof Uint8Array) return src;
    if (src instanceof ArrayBuffer) return new Uint8Array(src);
    const s = String(src).trim();
    if (/^(https?:|blob:)/i.test(s) || s.startsWith("/") || s.startsWith("./")) {
        const res = await fetch(s);
        if (!res.ok) throw new Error(`Não foi possível carregar a imagem (${res.status}): ${s}`);
        return new Uint8Array(await res.arrayBuffer());
    }
    const bin = atob(s.replace(/^data:[^,]*,/, "").replace(/\s/g, ""));
    return Uint8Array.from(bin, c => c.charCodeAt(0));
}

/** Carrega e incorpora uma imagem PNG ou JPG no documento, identificando o formato pelo conteúdo. */
export async function incorporarImagem(doc: PDFDocument, src: FonteImagem): Promise<PDFImage> {
    const bytes = await carregarImagem(src);
    if (bytes[0] === 0x89 && bytes[1] === 0x50) return doc.embedPng(bytes);
    if (bytes[0] === 0xff && bytes[1] === 0xd8) return doc.embedJpg(bytes);
    throw new Error("Imagem inválida: utilize PNG ou JPG.");
}

// ------------------------- Datas -------------------------
// As datas do XML já vêm no horário local do emissor (ex.: "2026-11-17T23:30:00-03:00").
// Lê-las direto da string evita que `new Date()` as converta para o fuso do servidor
// (ex.: servidor em UTC mostraria 18/11 02:30) e que datas puras ("2026-12-17") voltem um dia.

const RE_DATA = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/;

function partesData(v: any): string[] | null {
    if (v === undefined || v === null || v === "") return null;
    if (v instanceof Date) {
        if (isNaN(v.getTime())) return null;
        const p = (n: number) => String(n).padStart(2, "0");
        return [String(v.getFullYear()), p(v.getMonth() + 1), p(v.getDate()), p(v.getHours()), p(v.getMinutes()), p(v.getSeconds())];
    }
    const m = RE_DATA.exec(String(v).trim());
    if (!m) return null;
    return [m[1], m[2], m[3], m[4] ?? "", m[5] ?? "", m[6] ?? (m[4] ? "00" : "")];
}

/** "2026-11-17T23:30:00-03:00" → "17/11/2026". Vazio quando não há data válida. */
export function dataBR(v: any): string {
    const p = partesData(v);
    return p ? `${p[2]}/${p[1]}/${p[0]}` : "";
}

/** "2026-11-17T23:30:00-03:00" → "23:30:00". Vazio quando não há horário. */
export function horaBR(v: any): string {
    const p = partesData(v);
    return p && p[3] ? `${p[3]}:${p[4]}:${p[5]}` : "";
}

/** "2026-11-17T23:30:00-03:00" → "17/11/2026 23:30:00". */
export function dataHoraBR(v: any): string {
    return [dataBR(v), horaBR(v)].filter(Boolean).join(" ");
}

// ------------------------- Fontes -------------------------

const cacheFontes = new WeakMap<PDFDocument, Map<string, Promise<PDFFont>>>();

/**
 * Incorpora uma fonte padrão uma única vez por documento.
 * Chamar `doc.embedFont()` a cada texto cria um objeto de fonte novo no PDF a cada chamada.
 */
export function fontePadrao(doc: PDFDocument, nome: string): Promise<PDFFont> {
    let fontes = cacheFontes.get(doc);
    if (!fontes) {
        fontes = new Map();
        cacheFontes.set(doc, fontes);
    }
    let fonte = fontes.get(nome);
    if (!fonte) {
        fonte = doc.embedFont(nome);
        fontes.set(nome, fonte);
    }
    return fonte;
}

// ------------------------- Texto -------------------------

const charsets = new WeakMap<PDFFont, Set<number>>();

/**
 * Substitui por "?" os caracteres que a fonte padrão (WinAnsi) não consegue codificar,
 * como emojis, evitando o erro "WinAnsi cannot encode".
 */
export function limparTexto(texto: string, fonte: PDFFont): string {
    let set = charsets.get(fonte);
    if (!set) {
        set = new Set(fonte.getCharacterSet());
        charsets.set(fonte, set);
    }
    return Array.from(String(texto ?? "")).map(c => {
        if (c === "\n" || c === "\r" || c === "\t") return " ";
        return set!.has(c.codePointAt(0)!) ? c : "?";
    }).join("");
}
