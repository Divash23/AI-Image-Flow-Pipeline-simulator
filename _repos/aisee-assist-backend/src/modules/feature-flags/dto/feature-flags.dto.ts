export interface FeatureFlagsDto {
    assist: {
        authentication: boolean;
        analytics: {
            collect: boolean;
            ui: boolean;
        };
        /** Enable custom sequence editing (SequenceConfigurator) */
        customSequences: boolean;
        /** Enable custom recipe/evaluation profile management */
        customRecipes: boolean;
        /** Enable dynamic threshold configuration per defect class */
        dynamicThresholds: boolean;
        /** Enable PLC Diagnostics & I/O Control Panel (ADMIN only) */
        plcDiagnostics: boolean;
        /** Enable configurable component parameters (operator input fields before sequence) */
        componentParameters: boolean;
    };
}
