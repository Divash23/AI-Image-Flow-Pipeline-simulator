FROM python:3.11-slim

LABEL maintainer="AISEE Team"
LABEL description="Camera Simulator for testing the recipe system"

WORKDIR /app

# Install dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application
COPY camera_simulator.py .

# Environment defaults (can be overridden by docker-compose)
ENV CAMERA_ID=sim-cam-1
ENV LOG_LEVEL=info

# Run the simulator
CMD ["python", "-u", "camera_simulator.py"]
