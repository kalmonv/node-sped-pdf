declare module "qrcode/lib/core/qrcode.js" {
    const QRCode: {
        create(value: string): {
            modules: {
                size: number;
                data: Uint8Array;
            };
        };
    };

    export default QRCode;
}
