export function switchEnv<T>(
    testingEnvs: { testing?: T; e2e?: T },
    defaultEnv: T,
): T {
    switch (process.env.NODE_ENV) {
        case 'testing':
            return testingEnvs.testing || defaultEnv;
        case 'e2e':
            return testingEnvs.e2e || defaultEnv;
        default:
            return defaultEnv;
    }
}
