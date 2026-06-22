import Redis from 'ioredis';
import * as process from 'process';

(async () => {
    const redisClient = new Redis();
    const newComponent = {
        // imagePath: './images/s1_1000_20230601_bc_1234567.bmp',
        // componentId: '12345',
        barcode: '987987',
    };
    await redisClient.publish('newComponent', JSON.stringify(newComponent));
    process.exit();
})();
