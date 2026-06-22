# Engine Vision Connector

## General description

Through ZeroMQ, the service receives images from sources, sends these images to the engine, which processes them and returns the labels.
The service sends this data along with the labels to the backend service.

## DTO

Inspect the ./\_example/index.ts to see the data format for incoming data.

## Configuration

All config variables can be set using environment variables by using UPPER_SNAKE_CASE naming instead of camelCase. For example, set --aiSeeCoreHost with the env var AI_SEE_CORE_HOST'. See env.example.

There are three categories of configuration variables: for inspection, for logging, and for service.

Configuration to control the system's file monitoring behaviour:

| Variable                    | Default | Explanation                                    | Type    | Required |
| --------------------------- | ------- | ---------------------------------------------- | ------- | -------- |
| EVC_ZMQ_INPUT               | ""      | File Watcher ZMQ address                       | string  | yes      |
| EVC_ZMQ_INPUT_2             | ""      | Optional second File Watcher ZMQ address       | string  | no       |
| EVC_ZMQ_ENGINE              | ""      | Engine ZMQ address                             | string  | yes      |
| EVC_ZMQ_OUTPUT              | ""      | Backend ZMQ address                            | string  | yes      |
| EVC_NET_ENGINE_URL          | ""      | Engine base URL                                | string  | yes      |
| EVC_NET_ENGINE_PORT         | 0       | Engine Port                                    | number  | yes      |
| EVC_REDIS_HOST              | ""      | Redis host                                     | string  | yes      |
| EVC_REDIS_PORT              | 0       | Redis Port                                     | number  | yes      |
| EVC_ENABLE_MOCK_ENGINE_JSON | false   | Whether to append mock predicted polygons      | boolean | no       |
| EVC_RECORD_ENGINE_RESULTS   | false   | Whether to record engine results to JSON files | boolean | no       |
