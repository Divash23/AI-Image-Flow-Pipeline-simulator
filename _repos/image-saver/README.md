# ZMQ Image Saver

## Description

The service receives the MultiPart-ZMQ message via ZeroMQ from InspectionDataBackend, stores image from
this message in a special folder structure so that it can be uploaded by the aisee-uploader, and sends
zmq message to aisee-uploader.

## Table of Contents

-   [Description](#description)
-   [Installation](#installation)
-   [Usage](#usage)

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

To run backend in dev/watch mode, run

```bash
$ npm run dev
```

## DTO

Inspect the ./\_example/index.ts to see the data format for incoming data.

## Configuration

Configuration to control the system's file monitoring behaviour.

| Variable                    | Default | Explanation                                                                                     | Type    | Required |
| --------------------------- | ------- | ----------------------------------------------------------------------------------------------- | ------- | -------- |
| IMS_ZMQ_RR                  | ""      | Input ZMQ address for receiving from Result Router (RR)                                         | string  | yes      |
| IMS_ZMQ_BCK                 | ""      | Input ZMQ address for receiving from Backend (BCK)                                              | string  | yes      |
| IMS_ZMQ_UPL                 | ""      | Output ZMQ address for sending to Uploader (UPL)                                                | string  | yes      |
| IMS_UPL_ENABLED             | false   | Determines whether or not to send to Uploader (UPL) – will instead store locally by default     | boolean | no       |
| IMS_PATH_STORE_UPL          | ""      | Path where images will be stored for Uploader (UPL)                                             | string  | yes      |
| IMS_PATH_STORE_LOCAL        | ""      | Path where images will alternatively be stored locally                                          | string  | yes      |
| IMS_STORE_ORIGINAL_FILENAME | false   | Whether to retain the original file name when saving image – only relevant if UPL is not active | boolean | no       |

### Label Mapping (Config Hub)

`IMS_LABELS_MAPPING` is no longer required and should not be set. Label mappings are delivered dynamically by the config hub via Redis:

- On startup, image-saver reads `config:hub:labels` from Redis (if present)
- It subscribes to the `config:hub:updated` channel and reloads labels live on every update

If no label mapping is available when a result arrives, the event is dropped with an explicit error log. Configure tenant credentials in the frontend **Settings → Tenant Config** tab to populate the mapping.

Redis connection is configured via the same `REDIS_HOST` / `REDIS_PORT` variables used by the rest of the stack.

## Usage

### Through ZeroMQ, service receive image with metadata in this form:

```typescript
interface ImageSaveZMQDto {
    channels?: number;
    cols?: number;
    meta: {
        camIndex?: number;
        captureId: string;
        captureTimestamp?: number;
        componentId: string;
        componentTypeId?: string;
        confidence: number;
        createdAt: number;
        datestring?: string;
        imageCount?: number;
        inferenceResults?: string[];
        maxConfidence: number;
        prio?: boolean;
        result?: number;
        selectedForInference?: boolean;
    };
    rows?: number;
    timestamp: number;
    type: string;
}
```

However, not all of these keys are directly required by the service. The keys `componentId`,
`captureId` and `timestamp` are mandatory.

For example, the data that can be sent:

```typescript
imageSaverZmqDto = {
    channels: 1,
    cols: 4112,
    meta: {
        camIndex: 4,
        captureId: '17',
        captureTimestamp: 1000,
        componentId: 'EVAL_IO_169-1662967890',
        componentTypeId: '-1',
        confidence: 0.95,
        createdAt: 1234,
        datestring: '2023/05/25/14',
        imageCount: 25,
        inferenceResults: ['something'],
        maxConfidence: 0.85,
        prio: false,
        result: 1,
        selectedForInference: true,
    },
    rows: 3008,
    timestamp: 1685025280971,
    type: 'image',
};
```

### Store the image on disk

The name and path of the file to be saved consists of the following parts:

1. The first part is the date string, which consists of `year/month/day/hour`

    > **_2023/01/01/25_**/82050120594/original/PLC2.png

2. The second part is the `componentId`

    > 2023/01/01/25/**_82050120594_**/original/PLC2.png

3. The third part is the type of image, can be `original` and `compressed`

    > 2023/01/01/25/82050120594/**_original_**/PLC2.png

4. The fourth part is the `captureId`

    > 2023/01/01/25/82050120594/original/**_PLC2_**.png

5. The last part is the file type, which can be `.png` if the image type is `original`, and `.jpg` if it is `compressed`
    > 2023/01/01/25/82050120594/original/PLC2.**_.png_**

### Send the MultiPart-ZMQ message to aisee-uploader

The data is sent to the aisee-uploader in this form:

```typescript
interface IImageEvent {
    componentId: string;
    componentTypeId?: number;
    captureId: string;
    createdAt: number;
}
```

For example, the data that can be sent with changes:

```typescript
imageDataDto = {
    componentId: '82050120594',
    componentTypeId: -1,
    captureId: 'PLC4',
    createdAt: 1685025280971,
};
```
