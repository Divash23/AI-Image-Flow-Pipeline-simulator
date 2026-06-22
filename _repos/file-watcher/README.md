# Generic FileWatcher

## Description

The service checks for new images/videos and, if there are any, sends them via ZeroMQ to the next
service.

## Table of Contents

- [Generic FileWatcher](#generic-filewatcher)
  - [Description](#description)
  - [Table of Contents](#table-of-contents)
  - [Installation](#installation)
    - [Docker shell](#docker-shell)
    - [Install required dependencies](#install-required-dependencies)
    - [Backend Development](#backend-development)
  - [Configuration](#configuration)
      - [Operational Config](#operational-config)
  - [Usage](#usage)
  - [Parsing filename](#parsing-filename)
    - [How it works](#how-it-works)
    - [Ignoring Files by Pattern](#ignoring-files-by-pattern)

## Installation

### Docker shell

Local development is done in a Docker shell, which ensures all
required dependencies are present (e.g. correct Node version).

This requires Docker and `docker-compose` to be installed.

```bash
$ npm run shell
```

In the shell, the CWD will be the mounted project directory.

### Install required dependencies

To install required dependencies run

```bash
$ npm install
```

### Backend Development

To run service in dev/watch mode, run

```bash
$ npm run dev
```

An example of setting up a service in `docker-compose.yml`:

```yaml
networkfilewatcherplc2:
image: file-watcher:latest
env_file:
    - ./.env
environment:
    - FLW_ZMQ_OUTPUT=${EVC_SOURCE_CONNECTION_1}
    - FLW_WATCH_DIRS=["/images"]
    - FLW_FILES_COLOR_MODE=IMAGE_GREY
volumes:
    - ./testDataPLC2:/images
    - line-inspector:/signals
ipc: 'host'
restart: unless-stopped
```

## Configuration

All config variables can be set using environment variables by using UPPER_SNAKE_CASE naming instead of camelCase. For example, set --aiSeeCoreHost with the env var AI_SEE_CORE_HOST'.

There are three categories of configuration variables: for inspection, for logging, and for service.

#### Operational Config

Configuration to control the system's file monitoring behaviour.

| Variable                            | Default                                            | Explanation                                                         | Type     | Range                       | Required |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------- | -------- | --------------------------- | -------- |
| FLW_ZMQ_OUTPUT                      | "tcp://0.0.0.0:4444"                               | ZMQ address for network connections                                 | string   |                             | no       |
| FLW_WATCH_STRATEGY                  | ""                                                 | Trigger strategy                                                    | string   |                             | no       |
| FLW_WATCH_DIRS                      | ["./images"]                                       | Folders the file watcher will monitor                               | string[] |                             | no       |
| FLW_FILES_NAME_SCHEME_ENABLED       | false                                              | Enables parsing meta information from filename                      | boolean  |                             | no       |
| FLW_FILES_NAME_SCHEME               | "filename;counter;timestamp;captureId;componentId" | Filename scheme for proper parsing                                  | string   |                             | no       |
| FLW_FILES_STATIC_CAPTURE_ID_ENABLED | true                                               | Whether to use static capture ID                                    | boolean  |                             | no       |
| FLW_FILES_STATIC_CAPTURE_ID         | ""                                                 | Static capture ID                                                   | string   |                             | no       |
| FLW_FILES_COLOR_MODE                | "IMAGE_GREY"                                       | Input image type                                                    | string   | "IMAGE_GREY", "IMAGE_COLOR" | no       |
| FLW_FILES_DELETE_PROCESSED_ENABLED  | false                                              | Whether to delete successfully processed images                     | boolean  |                             | no       |
| FLW_REDIS_HOST                      | "127.0.0.1"                                        | Redis host                                                          | string   |                             | no       |
| FLW_REDIS_PORT                      | 6379                                               | Redis port                                                          | number   |                             | no       |
| FLW_SEARCH_VARIABLE                 | "barcode"                                          | The variable that the RedisTriggerStrategy will look for on message | string   |                             | no       |
| FLW_REDIS_SUBSCRIBE_CHANNEL         | "newComponent"                                     | The channel that the RedisTriggerStrategy subscribes to             | string   |                             | no       |
| FLW_SCALE_FACTOR                    | 1.0                                                | Factor to resize images before sending them further                 | number   |                             | no       |
| FLW_DATE_FORMAT                     | "yyyymmdd"                                         | The date format that is parsed from new files                       | string   |                             | no       |
| FLW_FILES_NAME_SCHEME_IGNORE_VALUES | "{}"                                              | JSON string containing values to ignore for each filename scheme variable | string |                         | no       |
| FLW_FILES_NAME_SCHEME_IGNORE_DELETE | false                                             | Whether to delete files matching ignore patterns                    | boolean  |                             | no       |

## Usage

The service checks for new images in folders. When new image is added to the folder, the service is
triggered, checks the `inputType`, reads the image and transform it depending on the type, and sends
it via ZeroMQ to the next service.

Through ZeroMQ, service send image with information in this form:

```typescript
{
    filename: string;
    rows: number;
    cols: number;
    channels: number;
}
```

For example, the data can be sent:

```typescript
const information = {
    filename: 'plm_998_20220802_bc_82050120594.png',
    rows: 10,
    cols: 10,
    channels: 1,
};
```

## Parsing filename

For correct parsing of the filename, need to specify the scheme in the env variable `FLW_FILES_NAME_SCHEME`.
Values in this scheme must be separated by semicolons.
The value `componentId` is required. If the project doesn't use a static capture, then `captureId` is
also required.

### How it works

For example, there is a scheme like this:

```typescript
FLW_FILES_NAME_SCHEME = 'filename;counter;timestamp;captureId;componentId';
```

Based on it, the following regex is created to check the filename for a match:

```typescript
regex = /^([a-zA-Z0-9]+)_([0-9]+)_([0-9]+)_([a-zA-Z0-9]+)_([a-zA-Z0-9]+)\.(bmp|jpeg|jpg|png)$/;
```

The regex is constructed in such a way that the values `timastamp` and `counter` can contain only
numbers **([0-9]+)**, and other values can contain letters and numbers **([a-zA-Z0-9]+)**.

This example of a filename will be acceptable for the scheme:

```typescript
plm_998_20220802_PLC2_82050120594.png;
```

As a result of parsing the filename, the following data will be obtained:

```typescript
component = {
    filename: 'plm',
    counter: 998,
    timestamp: 20220802,
    captureId: 'PLC2',
    componentId: '82050120594',
};
```

### Ignoring Files by Pattern

You can configure the service to ignore (and optionally delete) files based on their parsed values using the `FLW_FILES_NAME_SCHEME_IGNORE_VALUES` configuration. This setting accepts a JSON string that maps scheme variables to arrays of values that should be ignored.

For example, to ignore files with specific capture IDs:

```typescript
FLW_FILES_NAME_SCHEME = 'filename;counter;timestamp;captureId;componentId';
FLW_FILES_NAME_SCHEME_IGNORE_VALUES = '{"captureId": ["PLC1", "PLC2"]}';
```

With this configuration, any file with a capture ID of either "PLC1" or "PLC2" will be ignored. For example, these files would be ignored:
- `plm_998_20220802_PLC1_82050120594.png`
- `test_123_20220803_PLC2_82050120595.png`

You can configure ignore values for any variable in your filename scheme. Multiple variables can be specified:

```typescript
FLW_FILES_NAME_SCHEME_IGNORE_VALUES = '{"captureId": ["PLC1"], "componentId": ["82050120594", "82050120595"]}';
```

Additionally, you can set `FLW_FILES_NAME_SCHEME_IGNORE_DELETE=true` to automatically delete files that match the ignore patterns. When enabled:
1. Files matching ignore patterns will be logged
2. Matching files will be deleted from the filesystem
3. Deletion status will be logged for monitoring

Note: The ignore functionality only works when `FLW_FILES_NAME_SCHEME_ENABLED` is set to `true`.
