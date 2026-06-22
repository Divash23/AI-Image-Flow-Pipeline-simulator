export class RedisPublishEventDTO {
    channel!: string;
    message!: string;
    key!: string;
    value!: string | number | boolean | Buffer;
}
