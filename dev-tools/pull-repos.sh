#!/bin/bash

# Service repositories are bundled in ./_repos for this assignment.
if [ ! -d "./_repos/aisee-assist-backend" ]; then
    echo "Error: ./_repos is missing. Re-clone the assignment repository."
    exit 1
fi

echo "Service repositories are already included in ./_repos."
