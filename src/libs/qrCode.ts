import { rgb, type PDFPage } from "pdf-lib";
import QRCode from "qrcode/lib/core/qrcode.js";

type QRCodeMatrix = {
    modules: {
        size: number;
        data: Uint8Array;
    };
};

type QREncoder = {
    create(value: string): QRCodeMatrix;
};

export function drawQRCode(page: PDFPage, value: string, x: number, y: number, size: number) {
    const matrix = (QRCode as unknown as QREncoder).create(value).modules;
    const quietZone = 4;
    const moduleSize = size / (matrix.size + quietZone * 2);

    for (let row = 0; row < matrix.size; row++) {
        let moduleStart = -1;

        for (let column = 0; column <= matrix.size; column++) {
            const isDark = matrix.data[row * matrix.size + column] === 1;
            if (isDark && moduleStart === -1) {
                moduleStart = column;
            } else if (!isDark && moduleStart !== -1) {
                page.drawRectangle({
                    x: x + (quietZone + moduleStart) * moduleSize,
                    y: page.getHeight() - y - (quietZone + row + 1) * moduleSize,
                    width: (column - moduleStart) * moduleSize,
                    height: moduleSize,
                    color: rgb(0, 0, 0)
                });
                moduleStart = -1;
            }
        }
    }
}
