/** Imagem: URL (http/https), data URL, base64 ou bytes de um PNG/JPG. */
type FonteImagem = string | Uint8Array | ArrayBuffer;

type DANFeOptions = {
    /** XML da NF-e (nfeProc ou NFe). */
    xml?: string;
    /** XML de retorno da consulta de situação; detecta o cancelamento (evento 110111). */
    consulta?: string;
    /** Logo do emitente: URL (http/https), data URL, base64 ou bytes de uma imagem PNG/JPG. */
    logo?: FonteImagem | null;
    /** Imagem de marca d'água (ex.: "SEM VALOR FISCAL"), nos mesmos formatos da logo. */
    imgDemo?: FonteImagem | null;
    /** Exibe "Powered by @node-sped-pdf". Padrão: true. */
    creditos?: boolean;
    /** Imprime a marca de cancelada mesmo sem o XML de consulta. */
    cancelada?: boolean;
};
declare const DANFe: (data?: DANFeOptions) => Promise<Uint8Array>;

type DANFCeOptions = {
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
};
declare const DANFCe: (data?: DANFCeOptions) => Promise<Uint8Array>;

interface XmlData {
    [key: string]: any;
}
type DAV55Options = {
    /** Dados do documento (objeto, não XML). Veja docs/DAV.md. */
    xml: XmlData;
    /** Logo do emitente: URL (http/https), data URL, base64 ou bytes de uma imagem PNG/JPG. */
    logo?: FonteImagem | null;
    /** Imagem de marca d'água, nos mesmos formatos da logo. */
    imgDemo?: FonteImagem | null;
    /** Imprime como orçamento. */
    orcamento?: boolean;
    /** Exibe "Powered by @node-sped-pdf". Padrão: true. */
    creditos?: boolean;
};
declare const DAV55: (data?: DAV55Options) => Promise<Uint8Array>;

/**
 * DANFSe v2.0 - Documento Auxiliar da NFS-e (padrão nacional).
 * Leiaute conforme Nota Técnica SE/CGNFS-e nº 008 (DANFSe) e domínios da NT nº 007.
 */
type DANFSeOptions = {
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
};
declare const DANFSe: (data?: DANFSeOptions) => Promise<Uint8Array>;

export { DANFCe, type DANFCeOptions, DANFSe, type DANFSeOptions, DANFe, type DANFeOptions, DAV55, type DAV55Options, type FonteImagem, type XmlData };
