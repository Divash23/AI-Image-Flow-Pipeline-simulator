import { Injectable } from '@nestjs/common';
import { FeatureFlagsDto } from './dto/feature-flags.dto';

@Injectable()
export class FeatureFlagsService {
    private readonly staticFlags: FeatureFlagsDto['assist'];

    constructor() {
        this.staticFlags = this.loadStaticFlags();
    }

    private loadStaticFlags(): FeatureFlagsDto['assist'] {
        return {
            authentication: this.parseBoolean(
                process.env.ASSIST_FEATURE_AUTHENTICATION,
                false,
            ),
            analytics: {
                collect: this.parseBoolean(
                    process.env.ASSIST_FEATURE_ANALYTICS_COLLECT,
                    true, // Enabled by default so historical data is available
                ),
                ui: this.parseBoolean(
                    process.env.ASSIST_FEATURE_ANALYTICS_UI,
                    false,
                ),
            },
            customSequences: this.parseBoolean(
                process.env.ASSIST_FEATURE_CUSTOM_SEQUENCES,
                true, // Enabled by default for POC/development
            ),
            customRecipes: this.parseBoolean(
                process.env.ASSIST_FEATURE_CUSTOM_RECIPES,
                true, // Enabled by default for POC/development
            ),
            dynamicThresholds: this.parseBoolean(
                process.env.ASSIST_FEATURE_DYNAMIC_THRESHOLDS,
                false,
            ),
            plcDiagnostics: this.parseBoolean(
                process.env.ASSIST_FEATURE_PLC_DIAGNOSTICS,
                false,
            ),
            componentParameters: this.parseBoolean(
                process.env.ASSIST_FEATURE_COMPONENT_PARAMETERS,
                false,
            ),
        };
    }

    private parseBoolean(
        value: string | undefined,
        defaultValue: boolean,
    ): boolean {
        if (!value) return defaultValue;
        return value.toLowerCase() === 'true';
    }

    async getFeatureFlags(): Promise<FeatureFlagsDto> {
        return {
            assist: this.staticFlags,
        };
    }

    // Helper methods for specific features
    isAuthenticationEnabled(): boolean {
        return this.staticFlags.authentication;
    }

    isAnalyticsCollectEnabled(): boolean {
        return this.staticFlags.analytics.collect;
    }

    isAnalyticsUIEnabled(): boolean {
        return this.staticFlags.analytics.ui;
    }

    isCustomSequencesEnabled(): boolean {
        return this.staticFlags.customSequences;
    }

    isCustomRecipesEnabled(): boolean {
        return this.staticFlags.customRecipes;
    }

    isDynamicThresholdsEnabled(): boolean {
        return this.staticFlags.dynamicThresholds;
    }

    isPlcDiagnosticsEnabled(): boolean {
        return this.staticFlags.plcDiagnostics;
    }
}
