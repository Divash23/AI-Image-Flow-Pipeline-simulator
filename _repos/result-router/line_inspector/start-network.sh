#!/bin/bash

REDIS_CONTAINER="redis"
MYSQL_CONTAINER="mysql"

# Check if Redis container is running
if [ -z "$(docker ps -q -f name=^/${REDIS_CONTAINER}$)" ]; then
    echo "Starting Redis container..."
    docker-compose -f line_inspector/docker-compose.network.yml up -d redis
else
    echo "Redis container is already running."
fi

# Check if MySQL container is running
if [ -z "$(docker ps -q -f name=^/${MYSQL_CONTAINER}$)" ]; then
    echo "Starting MySQL container..."
    docker-compose -f line_inspector/docker-compose.network.yml up -d mysql
else
    echo "MySQL container is already running."
fi
