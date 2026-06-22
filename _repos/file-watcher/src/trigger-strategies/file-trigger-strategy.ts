import * as fs from 'fs';
import * as path from 'path';
import { Subject } from 'rxjs';
import { ComponentDataDto } from 'src/dto';

import { getConfiguration } from '../configuration';
import { Logger } from '../logger';
import { castVariableType, createParsingConfig, ParsingConfig } from '../utils/filename-parser';
import { ITriggerStrategy } from './interfaces';

export class FileTriggerStrategy implements ITriggerStrategy {
    private static instance: FileTriggerStrategy | undefined;
    events$ = new Subject<ComponentDataDto>();
    private watcher: NodeJS.Timeout | null = null;
    private processedFiles: Set<string> = new Set();
    private ignoreValues: Record<string, string[]> = {};
    private parsingConfig: ParsingConfig = {
        customRegex: /^$/,
        filenameSequence: [],
        typeSequence: [],
    };

    static init(folderPaths: string[], events: Subject<ComponentDataDto>): FileTriggerStrategy {
        this.instance = new FileTriggerStrategy();
        this.instance.events$ = events;

        // Parse ignore values from configuration
        const config = getConfiguration();
        try {
            this.instance.ignoreValues = JSON.parse(config.flwFilesNameSchemeIgnoreValues);
        } catch (err) {
            Logger.getInstance().error('Error parsing flwFilesNameSchemeIgnoreValues:', err);
            this.instance.ignoreValues = {};
        }

        // Initialize parsing configuration
        this.instance.parsingConfig = createParsingConfig(config.flwFilesNameScheme);

        for (const folderPath of folderPaths) this.instance.watchFolder(folderPath);
        return this.instance;
    }

    private shouldIgnoreFile(filePath: string): { ignore: boolean; reason?: string } {
        const config = getConfiguration();
        if (!config.flwFilesNameSchemeEnabled || Object.keys(this.ignoreValues).length === 0) {
            return { ignore: false };
        }

        const filename = path.basename(filePath);
        const match = filename.match(this.parsingConfig.customRegex);

        if (!match) {
            Logger.getInstance().debug(`File ${filename} does not match the expected format`);
            return { ignore: false };
        }

        // Check each variable in the scheme
        for (const variable of Object.keys(this.ignoreValues)) {
            const index = this.parsingConfig.filenameSequence.indexOf(variable);
            if (index === -1) continue;

            const value = castVariableType(
                match[index + 1],
                this.parsingConfig.typeSequence[index],
            );

            // Convert both the value and ignore values to strings for comparison
            const valueStr = String(value);
            if (this.ignoreValues[variable].some(ignoreVal => String(ignoreVal) === valueStr)) {
                return {
                    ignore: true,
                    reason: `${variable}=${value}`,
                };
            }
        }

        return { ignore: false };
    }

    private async deleteFile(filePath: string, reason: string): Promise<void> {
        try {
            await fs.promises.unlink(filePath);
            Logger.getInstance().info(`Deleted ignored file: ${filePath} (${reason})`);
        } catch (err) {
            Logger.getInstance().error(`Error deleting ignored file ${filePath}:`, err);
        }
    }

    private async watchFolder(folderPath: string): Promise<void> {
        Logger.getInstance().info(`Start watching '${folderPath}'`);
        Logger.getInstance().info(
            '=== LOKALE ENTWICKLUNGSUMGEBUNG AKTIV - ORDNER WIRD ÜBERWACHT ===',
        );

        const validExtensions = new Set(['.bmp', '.tif', '.tiff', '.jpeg', '.jpg', '.png']);
        let isProcessing = false;
        // Map to track file sizes and modification times
        const fileTracker = new Map<
            string,
            { size: number; lastModified: number; stable: boolean; attempts: number }
        >();

        // Process existing files
        try {
            const files = await fs.promises.readdir(folderPath);
            for (const file of files) {
                const ext = path.extname(file).toLowerCase();
                if (validExtensions.has(ext)) {
                    const filePath = path.join(folderPath, file);
                    await this.processFile(filePath);
                    this.processedFiles.add(filePath);
                }
            }
        } catch (err) {
            Logger.getInstance().error(`Error reading directory ${folderPath}:`, err);
        }

        // Set up interval-based file checking
        this.watcher = setInterval(async () => {
            if (isProcessing) return; // Skip if still processing previous files

            try {
                isProcessing = true;
                const files = await fs.promises.readdir(folderPath);
                const currentFiles = new Set<string>();

                // Check all files in the directory
                for (const file of files) {
                    const ext = path.extname(file).toLowerCase();
                    if (validExtensions.has(ext)) {
                        const filePath = path.join(folderPath, file);
                        currentFiles.add(filePath);

                        // Skip already processed files
                        if (this.processedFiles.has(filePath)) {
                            continue;
                        }

                        try {
                            // Get file stats
                            const stats = await fs.promises.stat(filePath);

                            // If we're already tracking this file
                            if (fileTracker.has(filePath)) {
                                const trackedInfo = fileTracker.get(filePath)!;

                                // Check if file size has changed
                                if (stats.size !== trackedInfo.size) {
                                    // File is still being written, update tracking info
                                    fileTracker.set(filePath, {
                                        size: stats.size,
                                        lastModified: stats.mtimeMs,
                                        stable: false,
                                        attempts: trackedInfo.attempts,
                                    });
                                    Logger.getInstance().debug(
                                        `File ${filePath} is still being written (size: ${stats.size} bytes)`,
                                    );
                                } else if (stats.mtimeMs !== trackedInfo.lastModified) {
                                    // File size is the same but modification time changed
                                    fileTracker.set(filePath, {
                                        size: stats.size,
                                        lastModified: stats.mtimeMs,
                                        stable: false,
                                        attempts: trackedInfo.attempts,
                                    });
                                    Logger.getInstance().debug(
                                        `File ${filePath} modification time changed but size is stable`,
                                    );
                                } else {
                                    // File size and modification time are stable
                                    if (!trackedInfo.stable) {
                                        // Mark as stable if this is the first time we've seen it stable
                                        fileTracker.set(filePath, {
                                            size: stats.size,
                                            lastModified: stats.mtimeMs,
                                            stable: true,
                                            attempts: trackedInfo.attempts,
                                        });
                                        Logger.getInstance().debug(
                                            `File ${filePath} appears to be stable (size: ${stats.size} bytes)`,
                                        );
                                    } else {
                                        // File is stable and was already marked as such, process it
                                        Logger.getInstance().info(
                                            `File ${filePath} is ready for processing`,
                                        );
                                        try {
                                            await this.processFile(filePath);
                                            this.processedFiles.add(filePath);
                                            fileTracker.delete(filePath);
                                        } catch (err) {
                                            // Increment attempt counter
                                            const newAttempts = trackedInfo.attempts + 1;
                                            if (newAttempts >= 3) {
                                                // Give up after 3 attempts
                                                Logger.getInstance().error(
                                                    `Failed to process file ${filePath} after ${newAttempts} attempts, giving up:`,
                                                    err,
                                                );
                                                this.processedFiles.add(filePath); // Mark as processed to avoid further attempts
                                                fileTracker.delete(filePath);
                                            } else {
                                                // Update attempt counter and try again next time
                                                fileTracker.set(filePath, {
                                                    ...trackedInfo,
                                                    attempts: newAttempts,
                                                });
                                                Logger.getInstance().error(
                                                    `Error processing file ${filePath} (attempt ${newAttempts}):`,
                                                    err,
                                                );
                                            }
                                        }
                                    }
                                }
                            } else {
                                // Start tracking this new file
                                fileTracker.set(filePath, {
                                    size: stats.size,
                                    lastModified: stats.mtimeMs,
                                    stable: false,
                                    attempts: 0,
                                });
                                Logger.getInstance().debug(
                                    `Started tracking new file ${filePath} (size: ${stats.size} bytes)`,
                                );
                            }
                        } catch (err) {
                            Logger.getInstance().error(`Error checking file ${filePath}:`, err);
                        }
                    }
                }

                // Clean up tracking for files that no longer exist
                for (const trackedFile of fileTracker.keys()) {
                    if (!currentFiles.has(trackedFile)) {
                        fileTracker.delete(trackedFile);
                        Logger.getInstance().debug(
                            `Stopped tracking file ${trackedFile} as it no longer exists`,
                        );
                    }
                }
            } catch (err) {
                Logger.getInstance().error(`Error checking directory ${folderPath}:`, err);
            } finally {
                isProcessing = false;
            }
        }, 1000); // Check every second
    }

    private async processFile(filePath: string): Promise<void> {
        try {
            const ignoreResult = this.shouldIgnoreFile(filePath);
            if (ignoreResult.ignore) {
                Logger.getInstance().info(
                    `Skipping ignored file: ${filePath} (${ignoreResult.reason})`,
                );

                const config = getConfiguration();
                if (config.flwFilesNameSchemeIgnoreDelete) {
                    await this.deleteFile(filePath, ignoreResult.reason || '');
                }
                return;
            }

            Logger.getInstance().info(`Processing file: ${filePath}`);
            const componentData: ComponentDataDto = {
                imagePath: filePath,
            };
            this.events$.next(componentData);
        } catch (err) {
            Logger.getInstance().error(`Error processing file ${filePath}:`, err);
            // Optionally: Add retry mechanism here
        }
    }

    static getInstance(): FileTriggerStrategy {
        if (!this.instance) {
            throw new Error('FileTriggerStrategy not initialized. Please call init first!');
        }
        return this.instance;
    }

    disconnect(): void {
        if (this.watcher) {
            clearInterval(this.watcher);
            this.watcher = null;
        }
        this.processedFiles.clear();
    }
}
