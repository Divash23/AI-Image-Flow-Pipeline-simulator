import { Controller, Get, Res } from '@nestjs/common';
import { Response } from 'express';
import { join } from 'path';

@Controller('commissioning')
export class FrontendController {
    private readonly clientDistPath: string;

    constructor() {
        this.clientDistPath = join(__dirname, '..', '..', 'client', 'dist', 'client');
    }

    @Get()
    serveClient(@Res() res: Response): void {
        res.sendFile(join(this.clientDistPath, 'index.html'));
    }
}
