#!/bin/bash
IMAGE=typescriptdocker:latest

docker build -t ${IMAGE} .

docker run --rm --network host -it  ${IMAGE} 