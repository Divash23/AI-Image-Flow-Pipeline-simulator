import * as fs from 'fs';

import { MetaDataDto, PngBuffer } from '../dto';
import { Logger } from '../logger';

export class LocalStorageService {
    private imsPathStoreLocal: string;
    private imsStoreOriginalFilename: boolean;
    private readonly imagesSubdir: string;

    constructor(imsPathStoreLocal: string, imsStoreOriginalFilename: boolean) {
        this.imsPathStoreLocal = imsPathStoreLocal;
        this.imsStoreOriginalFilename = imsStoreOriginalFilename;
        this.imagesSubdir = `${this.imsPathStoreLocal}/images`;
    }

    initialize(): void {
        fs.mkdirSync(this.imagesSubdir, { recursive: true });
        fs.chmodSync(this.imagesSubdir, '0777');
    }

    store(image: PngBuffer, metadata: MetaDataDto): Promise<{ filename: string }> {
        let filename: string;

        if (this.imsStoreOriginalFilename) {
            const result = metadata.inspection_result ?? 'UNKNOWN';
            const extPosition = metadata.filename.lastIndexOf('.');
            if (extPosition === -1) {
                filename = `${metadata.filename}_${result}.png`;
            } else {
                filename = `${metadata.filename.slice(
                    0,
                    extPosition,
                )}_${result}${metadata.filename.slice(extPosition)}`;
            }
        } else {
            filename =
                metadata.storageFilename ||
                `${metadata.componentId}_${metadata.captureId}_${metadata.timestamp}_${
                    metadata.inspection_result ?? 'UNKNOWN'
                }.${metadata.image_type}`;
        }

        const filePath = `${this.imagesSubdir}/${filename}`;

        return new Promise((resolve, reject) => {
            fs.writeFile(filePath, image, err => {
                if (err) {
                    Logger.getInstance().error(`Failed to write file: ${err.message}`);
                    return reject(err);
                }
                fs.chmodSync(filePath, '0777');
                Logger.getInstance().info(`Image ${filename} saved locally at ${filePath}`);
                resolve({ filename });
            });
        });
    }

    getFilePath(filename: string): string {
        return `${this.imagesSubdir}/${filename}`;
    }
}
