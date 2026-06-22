# Feature Flags System

## Overview
The Assist HMI uses a static, deployment-based feature flag system. Features are shipped in code but can be enabled/disabled via environment variables.

## Naming Convention
All feature flags must use the prefix: `ASSIST_FEATURE_*`

## Configuration
Feature flags are configured in the `.env` file:
- `true` = feature enabled
- `false` = feature disabled
- Missing = defaults to `false`

## Available Flags

### ASSIST_FEATURE_AUTHENTICATION
Controls authentication/login functionality.
- `false`: No login screen, all endpoints unauthenticated
- `true`: Authentication required

### ASSIST_FEATURE_STATISTICS_COLLECT
Controls background statistics collection.
- `false`: No statistics collected
- `true`: Statistics collected in background

### ASSIST_FEATURE_STATISTICS_UI
Controls statistics UI visibility.
- `false`: Statistics tab hidden, endpoints disabled
- `true`: Statistics UI visible

## Example .env Configuration

```env
# Assist Feature Flags
# All flags default to false if not set

# Authentication feature
ASSIST_FEATURE_AUTHENTICATION=false

# Statistics features
ASSIST_FEATURE_STATISTICS_COLLECT=true
ASSIST_FEATURE_STATISTICS_UI=false
```

## Adding New Features

1. Add flag to `.env`:
   ```
   ASSIST_FEATURE_NEW_FEATURE=false
   ```

2. Update backend `FeatureFlagsService`:
   ```typescript
   newFeature: this.parseBoolean(
     process.env.ASSIST_FEATURE_NEW_FEATURE,
     false
   ),
   ```

3. Update frontend `featureFlagsStore.ts` interface

4. Use in code:
   - Backend: `featureFlagsService.isNewFeatureEnabled()`
   - Frontend: `useFeatureFlag('assist.newFeature')`

5. Document in this file

## Collect vs Show Pattern

Some features support two levels:
- **Collect**: Background operation (e.g., statistics collection)
- **UI**: User-visible interface

Example:
```
ASSIST_FEATURE_STATISTICS_COLLECT=true  # Collect data
ASSIST_FEATURE_STATISTICS_UI=false      # Don't show UI
```

This allows collecting data without exposing it to users until the feature is purchased.

## API Endpoint

The backend exposes feature flags via:
```
GET /api/config/features
```

Returns:
```json
{
  "assist": {
    "authentication": false,
    "statistics": {
      "collect": true,
      "ui": false
    }
  }
}
```

## Frontend Usage

```typescript
import { useFeatureFlag } from './hooks/useFeatureFlag';

// In component
const isAuthEnabled = useFeatureFlag('assist.authentication');
const showStatistics = useFeatureFlag('assist.statistics.ui');

// Conditional rendering
{showStatistics && <StatisticsTab />}
```

## Backend Usage

```typescript
import { FeatureFlagsService } from './modules/feature-flags/feature-flags.service';

// In constructor
constructor(private featureFlags: FeatureFlagsService) {}

// Check feature
if (!this.featureFlags.isStatisticsUIEnabled()) {
  throw new NotFoundException('Statistics feature is not enabled');
}
```

## Important Notes

- All features are shipped in code
- Flags only control visibility/activation
- Backend must always enforce logic (security)
- Frontend hiding is for UX convenience
- No dynamic switching - requires restart after .env changes
