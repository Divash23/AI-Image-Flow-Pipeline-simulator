# Result Router
## Table of Contents

- [Description](#description)
- [Installation](#installation)
- [Configuration](#configuration)
- [Usage](#usage)
- [Simulation](#simulation)
- [Online mode](#online-mode)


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

## Configuration

| Variable                                            | Default | Explanation                                                          | Type    | Range       | Required |
|-----------------------------------------------------|---------|----------------------------------------------------------------------|---------|-------------|---------|
| RR_ZMQ_INPUT                             | ""      | ZeroMQ address of the backend server                                 | string  |             | yes     |
| RR_ZMQ_IMS                   | ""      | ZMQ address of Image Saver (IMS)                                        | string  |             | no**    |
| RR_ZMQ_TRP | ""      | ZMQ address of the TCP Result Pusher (TRP)            | string  |             | no***   |
| RR_CAPTURE_IDS_MAPPING                 | "{}"    | JSON mapping between original captureIds and mapped values                | string  |             | no      |
| BACKEND_SOCKET_PORT                                 | 0       | socket connection port                                               | number  |             | yes     |
| BACKEND_NOK_CONFIDENCE_THRESHOLD                    | 0       | confidence threshold for NOK                                         | number  | 0-1         | yes*    |
| BACKEND_IMAGES_STORE_PATH                           | ""      | path of folder for image storage                                     | string  |             | yes     |
| BACKEND_PORT                                        | 8082    | port of the backend server                                           | number  |             | no      |
| RR_UPL_ENABLED                                         | false   | determines whether or not Uploader (UPL) will be integrated                                               | boolean | true, false | no      |
| USE_ORIGINAL_FILENAME                               | false   | determines whether to retain the original file name when saving image | boolean | true, false | no     |
| DO_NOT_STORE_IMAGES                                 | false   | determines whether to save the image                                 | boolean | true, false | no      |
| DO_NOT_SEND_RAW_IMAGE_TO_FRONTEND                   | false   | determines whether to send the raw image to the frontend             | boolean | true, false | no      |
| SEND_FULL_INSPECTION_RESULT_TO_FRONTEND             | true    | whether to send full inspection result to frontend                   | boolean | true, false | no      |
| REDIS_HOST                                          | ""      | redis host                                                           | string  |             | yes     |
| REDIS_PORT                                          | 0       | redis port                                                           | number  |             | yes     |

\* a confidence threshold of 0 is not functional.
\*\* needs to be set if RR_UPL_ENABLED is set to true.
\*\*\* if not explicitly set, ZmqToTcpResultPusherService will not be initialized.

### captureId Mapping

The `RR_CAPTURE_IDS_MAPPING` environment variable allows you to map incoming captureIds to different values before they are processed. This is useful when you need to standardize or translate captureIds from different sources.

Example usage:
```json
RR_CAPTURE_IDS_MAPPING='{"PLC2":"CAMERA_1","PLC4":"CAMERA_2"}'
```

With this configuration, any incoming images with captureId "PLC2" will have it changed to "CAMERA_1", and "PLC4" will be mapped to "CAMERA_2" before further processing occurs.

## Usage

### Through ZeroMQ, service receive image with metadata in this form:

```typescript
const imageMeta = {
    componentId: string,
    captureId: string,
    inspection_result: 'OK' | 'NOK',
    inspectionJson: {
        version: number,
        labels: LabelsInterface,
    },
    timestamp: number,
}
```

The values `componentId` and `timestamp` are taken from the filename parsing.
`captureId` is the pointer to the source of the image, these values are hard-coded
as "PLC2" and "PLC4".
`inspectionJson` is the data coming from the engine.
The `inspection_result` value shows whether the image is Ok or not Ok, according to
its confidence, which is compared to the available confidence threshold.

For example, the data that can be sent:

```typescript
outgoingMetadata = {
    componentId: '82050120594',
    captureId: 'PLC2',
    inspection_result: 'NOK',
    inspectionJson: {
        version: 2,
        labels: {
            '123456': {
                vid: '1',
                confidence: 1,
                flg: 1,
                is_grid: true,
                name: 'name',
                z: [],
                xy: [2, 0, 0, 10, 10],
                av: { '1': '2' },
            },
        },
    },
    timestamp: 20220802,
}
```

### An overall inspection of confidence of the image is performed.

This checks whether the confidence of the label is greater than the confidence threshold,
and if so, the `inspection_result` is changed.


### Store the image on disk

The name of the file to be saved consists of the following parts:

1. The first part is the `componentId`
> ***82050120594***_PLC2_20220802_OK_MNOK.png

2. The second part is the `captureId`
> 82050120594_***PLC2***_20220802_OK_MNOK.png

3. The third part is the date when this image was saved
> 82050120594_PLC2_***20220802***_OK_MNOK.png

4. The fourth part is the `inspection_result`
> 82050120594_PLC2_20220802_***OK***_MNOK.png

5. The fifth part is the `manualInspectionResult`
> 82050120594_PLC2_20220802_OK_***MNOK***.png

Images are saved to the appropriate folders depending on the `inspection_result` and 
`manualInspectionResult`: 

1. If the `inspection_result`is ***NOK*** and the `manualInspectionResult` is ***MNOK*** the image is 
saved to the `TP` folder.

2. If the `inspection_result`is ***NOK*** and the `manualInspectionResult` is ***MOK*** the image is
saved to the `FP` folder.

3. If the `inspection_result`is ***OK*** and the `manualInspectionResult` is ***MNOK*** the image is
saved to the `FN` folder.

4. If the `inspection_result`is ***OK*** and the `manualInspectionResult` is ***MOK*** the image is
saved to the `TN` folder.

### Send image with metadata to frontend

The `confidenceThreshold` value is added to the metadata and the data is sent to the
frontend in this form:

```typescript
const metadata = {
    componentId: string,
    captureId: string,
    inspection_result: 'OK' | 'NOK',
    inspectionJson: {
        version: number,
        labels: LabelsInterface,
    },
    timestamp: number,
    confidenceThreshold: number,
}
```

For example, the data that can be sent with changes:

```typescript
outgoingMetadata = {
    componentId: '82050120594',
    captureId: 'PLC2',
    inspection_result: 'NOK',
    inspectionJson: {
        version: 2,
        labels: {
            '123456': {
                vid: '1',
                confidence: 1,
                flg: 1,
                is_grid: true,
                name: 'name',
                z: [],
                xy: [2, 0, 0, 10, 10],
                av: { '1': '2' },
            },
        },
    },
    timestamp: 20220802,
    confidenceThreshold: 0.5,
}
```

### Receive manual annotations from frontend

The service receives manual annotations from the frontend, where user manually selects whether there
are defects in the image or not.

The data is sent from the frontend in this form:

```typescript
const manualAnnotationsDto = {
    componentId: string,
    captureId: string,
    manualInspectionResult: 'MOK' | 'MNOK',
    inspection_result: 'OK' | 'NOK',
}
```

Values `componentId`, `captureId` and `inspection_result` are the data that was previously sent to 
the frontend.
The value `manualInspectionResult` is the result of manual inspection of the image, and it can return
"MOK" if the image is free of defects, and "MNOK" if it is.

For example, the data that can be sent:

```typescript
manualAnnotationsDto = {
    componentId: '82050120594',
    captureId: 'PLC2',
    manualInspectionResult: 'MNOK',
    inspection_result: 'NOK',
}
```


## Simulation

In order to simulate sending a zmq message tho the backend to test its operation, the following query
is used:

```bash
$ npm run dev:sendImage
```

The zmq address, image file path and metadata are default. However, you can change their values through
the optional parameters:

1. To change the zmq address use `--zmqAddress`
> npm run dev:sendImage ***--zmqAddress***='tcp://127.0.0.1:3000'

2. To change path to image file use `--imageFilePath`
> npm run dev:sendImage ***--imageFilePath***='./satelitte.jpg'

3. To change component id use `--componentId`
> npm run dev:sendImage ***--componentId***='82050120594'

4. To change capture id use `--captureId`
> npm run dev:sendImage ***--captureId***='PLC2'

5. To change inspection result use `--inspection_result`
> npm run dev:sendImage ***--inspection_result***='NOK'

6. To change inspection json use `--inspectionJson`
> npm run dev:sendImage ***--inspectionJson***='{"labels":{"123456":{"vid":"1","confidence":1,"flg":1,"is_grid":true,"name":"name","z":[],"xy":[2,0,0,10,10],"av":{"1":"2"}}},"version":2}'

7. To change timestamp use `--timestamp`
> npm run dev:sendImage ***--timestamp***=20220802

You can also combine them.


## Online mode

The online mode gives you the possibility to use the aisee-uploader. The backend use ZMQImageSaver. 
This service gets the MultiPart-ZMQ message passed to it and stores the image in a special folder 
structure so that it can be uploaded by the aisee-uploader.

The data is sent to the ZMQImageSaver in this form:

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

However, not all of these keys are directly required by the service. The keys `componentId` and 
`captureId` are mandatory. And this data is sent from the engine-vision-connector.

For example, the data that can be sent to ZMQImageSaver:

```typescript
imageSaverZmqDto = {
    "channels": 1, 
    "cols": 4112,
    "meta": {
        "camIndex": 4,
        "captureId": "17",
        "captureTimestamp": 1000,
        "componentId": "EVAL_IO_169-1662967890",
        "componentTypeId": "-1",
        "confidence": 0.95,
        "createdAt": 1234,
        "datestring": "2023/05/25/14",
        "imageCount": 25,
        "inferenceResults": ["something"],
        "maxConfidence": 0.85,
        "prio": false,
        "result": 1,
        "selectedForInference": true
    },
    "rows": 3008,
    "timestamp": 1685025280971,
    "type": "image"
}
```

When this mode is active, the backend does not save images, nor does it move other images in the 
folders where images are stored when the online mod is inactive.
