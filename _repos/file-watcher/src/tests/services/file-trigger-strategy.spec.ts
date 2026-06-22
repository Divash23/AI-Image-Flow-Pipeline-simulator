/* eslint-disable simple-import-sort/imports */
import * as fs from 'fs';
import { first, Subject } from 'rxjs';

import { IConfiguration, mockConfiguration } from 'src/configuration';
import { ComponentDataDto } from 'src/dto';
import { LogLevels } from 'src/logger/log-levels';
import { FileTriggerStrategy } from '../../trigger-strategies/file-trigger-strategy';

const baseTestConfig: Partial<IConfiguration> = {
    logLevel: LogLevels.Debug,
    eventLogFile: 'events.log',
};

describe('FileWatcherTrigger', () => {
    let service: FileTriggerStrategy;
    const mockedImage = Buffer.alloc(1, 'mocked image');
    const mockEvents = new Subject<ComponentDataDto>();

    const folderPath = 'test-images';

    beforeAll(() => {
        fs.mkdirSync(folderPath);
        mockConfiguration((<Partial<IConfiguration>>{
            ...baseTestConfig,
        }) as IConfiguration);

        service = FileTriggerStrategy.init([folderPath], mockEvents);
    });

    it.skip('should process the image with right extension .bmp', async () => {
        setTimeout(() => fs.writeFileSync(`${folderPath}/mocked-image.bmp`, mockedImage), 500);
        const componentData = await service.events$.pipe(first()).toPromise();
        const imagePath = componentData?.imagePath || undefined;

        expect(imagePath).toMatch(/test-images\/mocked-image\.bmp$/i);
    });

    it.skip('should process the image with right extension .jpeg', async () => {
        setTimeout(() => fs.writeFileSync(`${folderPath}/mocked-image.jpeg`, mockedImage), 500);
        const componentData = await service.events$.pipe(first()).toPromise();
        const imagePath = componentData?.imagePath || undefined;

        expect(imagePath).toMatch(/test-images\/mocked-image\.jpeg$/i);
    });

    it.skip('should process the image with right extension .jpg', async () => {
        setTimeout(() => fs.writeFileSync(`${folderPath}/mocked-image.jpg`, mockedImage), 500);
        const componentData = await service.events$.pipe(first()).toPromise();
        const imagePath = componentData?.imagePath || undefined;

        expect(imagePath).toMatch(/test-images\/mocked-image\.jpg$/i);
    });

    it.skip('should process the image with right extension .png', async () => {
        setTimeout(() => fs.writeFileSync(`${folderPath}/mocked-image.png`, mockedImage), 500);
        const componentData = await service.events$.pipe(first()).toPromise();
        const imagePath = componentData?.imagePath || undefined;

        expect(imagePath).toMatch(/test-images\/mocked-image\.png$/i);
    });

    it.skip('should not process the file with wrong extension', async done => {
        setTimeout(() => fs.writeFileSync(`${folderPath}/mocked-image.001`, mockedImage), 500);

        setTimeout(() => done(), 4000);

        service.events$.subscribe(() => {
            done.fail();
        });
    }, 5000);

    afterAll(async () => {
        fs.rmdirSync(folderPath, { recursive: true });
        service.events$.unsubscribe();
        await service.disconnect();
    });
});
