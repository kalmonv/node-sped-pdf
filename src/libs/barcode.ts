import { rgb, type PDFPage } from "pdf-lib";
import JsBarcode from "jsbarcode";

type BarcodeEncoding = {
    data: string;
};

type BarcodeRenderTarget = {
    encodings?: BarcodeEncoding[];
};

export function drawCode128(
    page: PDFPage,
    value: string,
    x: number,
    y: number,
    width: number,
    height: number
) {
    const target: BarcodeRenderTarget = {};
    const renderBarcode = JsBarcode as unknown as (
        element: object,
        text: string,
        options: Record<string, unknown>
    ) => void;

    renderBarcode(target, value, {
        format: "CODE128",
        displayValue: false,
        width: 1,
        margin: 0
    });

    const modules = target.encodings?.map(encoding => encoding.data).join("");
    if (!modules) {
        throw new Error("Não foi possível gerar o código de barras CODE128.");
    }

    const quietZone = width * 0.03;
    const moduleWidth = (width - quietZone * 2) / modules.length;
    const barHeight = height * 0.84;
    const barY = page.getHeight() - y - (height + barHeight) / 2;
    let barStart = -1;

    for (let index = 0; index <= modules.length; index++) {
        const isBar = modules[index] === "1";
        if (isBar && barStart === -1) {
            barStart = index;
        } else if (!isBar && barStart !== -1) {
            page.drawRectangle({
                x: x + quietZone + barStart * moduleWidth,
                y: barY,
                width: (index - barStart) * moduleWidth,
                height: barHeight,
                color: rgb(0, 0, 0)
            });
            barStart = -1;
        }
    }
}
