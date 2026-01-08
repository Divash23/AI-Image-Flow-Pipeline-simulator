#!/usr/bin/env python3
"""
Camera Simulator Service

Simulates a camera that:
1. Subscribes to Redis 'camera:trigger' channel for trigger messages
2. When triggered, generates a test image with metadata
3. Sends the image via ZMQ PUSH socket to the configured endpoint

This mimics the behavior of genicam-adapter for testing the recipe system
without real camera hardware.
"""

import os
import sys
import json
import time
import signal
import logging
from datetime import datetime
from typing import Optional, Dict, Any

import redis
import zmq
import numpy as np

# Configure logging to match other services
LOG_LEVEL = os.getenv('LOG_LEVEL', 'info').lower()
LOG_LEVELS = {
    'trace': logging.DEBUG,
    'debug': logging.DEBUG,
    'info': logging.INFO,
    'warn': logging.WARNING,
    'error': logging.ERROR,
    'fatal': logging.CRITICAL,
}

logging.basicConfig(
    level=LOG_LEVELS.get(LOG_LEVEL, logging.INFO),
    format='%(asctime)s [%(levelname)s] [%(name)s] %(message)s',
    datefmt='%Y-%m-%dT%H:%M:%S'
)
logger = logging.getLogger('CameraSimulator')


class CameraSimulator:
    """Simulates camera behavior for testing the recipe system."""

    def __init__(self):
        # Configuration from environment (aligned with .env patterns)
        self.camera_id = os.getenv('CAMERA_ID', 'sim-cam-1')

        # Redis configuration
        self.redis_host = os.getenv('REDIS_HOST', os.getenv('CAM_SIM_REDIS_HOST', 'redis'))
        self.redis_port = int(os.getenv('REDIS_PORT', os.getenv('CAM_SIM_REDIS_PORT', '6379')))
        self.redis_password = os.getenv('REDIS_PASSWORD', os.getenv('CAM_SIM_REDIS_PASSWORD', ''))

        # ZMQ endpoint where images are sent (matches FLW_ZMQ_OUTPUT / EVC_ZMQ_INPUT)
        self.zmq_endpoint = os.getenv('CAM_SIM_ZMQ_OUTPUT', os.getenv('ZMQ_IMAGE_ENDPOINT', 'ipc:///signals/nwf.1'))
        self.zmq_timeout_ms = int(os.getenv('CAM_SIM_ZMQ_TIMEOUT', '5000'))

        # Socket type: 'push' for PUSH/PULL, 'req' for REQ/REP, 'pub' for PUB/SUB pattern
        self.zmq_socket_type = os.getenv('CAM_SIM_ZMQ_SOCKET_TYPE', 'push').lower()

        # Trigger channel to subscribe (camera:trigger from Camera Orchestrator)
        self.camera_trigger_channel = os.getenv('CAM_SIM_TRIGGER_CHANNEL', 'camera:trigger')

        # Image settings
        self.image_width = int(os.getenv('CAM_SIM_IMAGE_WIDTH', '640'))
        self.image_height = int(os.getenv('CAM_SIM_IMAGE_HEIGHT', '480'))
        self.image_channels = int(os.getenv('CAM_SIM_IMAGE_CHANNELS', '3'))

        # Test pattern mode: gradient, noise, solid, checkerboard
        self.test_pattern = os.getenv('CAM_SIM_TEST_PATTERN', 'gradient')

        # Internal state
        self.frame_counter = 0
        self.running = False
        self.redis_client: Optional[redis.Redis] = None
        self.redis_pubsub: Optional[redis.client.PubSub] = None
        self.zmq_context: Optional[zmq.Context] = None
        self.zmq_socket: Optional[zmq.Socket] = None

    def setup_redis(self) -> bool:
        """Set up Redis connection and subscriptions."""
        max_retries = 10
        retry_delay = 2

        for attempt in range(max_retries):
            try:
                logger.info(f"Connecting to Redis at {self.redis_host}:{self.redis_port} (attempt {attempt + 1}/{max_retries})")
                self.redis_client = redis.Redis(
                    host=self.redis_host,
                    port=self.redis_port,
                    password=self.redis_password if self.redis_password else None,
                    decode_responses=True,
                    socket_connect_timeout=5
                )
                # Test connection
                self.redis_client.ping()
                logger.info(f"Connected to Redis at {self.redis_host}:{self.redis_port}")

                # Set up pub/sub
                self.redis_pubsub = self.redis_client.pubsub()
                self.redis_pubsub.subscribe(self.camera_trigger_channel)
                logger.info(f"Subscribed to channel: {self.camera_trigger_channel}")

                return True
            except redis.ConnectionError as e:
                logger.warning(f"Redis connection failed: {e}")
                if attempt < max_retries - 1:
                    logger.info(f"Retrying in {retry_delay} seconds...")
                    time.sleep(retry_delay)
                else:
                    logger.error(f"Failed to connect to Redis after {max_retries} attempts")
                    return False
            except Exception as e:
                logger.error(f"Unexpected error connecting to Redis: {e}")
                return False

    def setup_zmq(self) -> bool:
        """Set up ZMQ socket for sending images."""
        try:
            self.zmq_context = zmq.Context()

            # Create socket based on configured type
            if self.zmq_socket_type == 'req':
                self.zmq_socket = self.zmq_context.socket(zmq.REQ)
                self.zmq_socket.setsockopt(zmq.RCVTIMEO, self.zmq_timeout_ms)
                logger.info(f"Using ZMQ REQ socket (request/reply pattern)")
            elif self.zmq_socket_type == 'pub':
                self.zmq_socket = self.zmq_context.socket(zmq.PUB)
                logger.info(f"Using ZMQ PUB socket (publish/subscribe pattern)")
            else:
                self.zmq_socket = self.zmq_context.socket(zmq.PUSH)
                logger.info(f"Using ZMQ PUSH socket (push/pull pattern)")

            self.zmq_socket.setsockopt(zmq.SNDTIMEO, self.zmq_timeout_ms)
            self.zmq_socket.setsockopt(zmq.LINGER, 1000)

            # Connect to endpoint
            logger.info(f"Connecting ZMQ socket to {self.zmq_endpoint}")
            self.zmq_socket.connect(self.zmq_endpoint)
            logger.info(f"ZMQ socket connected to {self.zmq_endpoint}")

            return True
        except Exception as e:
            logger.error(f"Failed to set up ZMQ: {e}")
            return False

    def generate_test_image(self) -> np.ndarray:
        """Generate a test image based on the configured pattern."""
        logger.debug(f"Generating test image: {self.image_width}x{self.image_height}, pattern={self.test_pattern}")

        if self.test_pattern == 'noise':
            image = np.random.randint(0, 256,
                (self.image_height, self.image_width, self.image_channels),
                dtype=np.uint8)
        elif self.test_pattern == 'solid':
            color = [(self.frame_counter * 10) % 256,
                     (self.frame_counter * 20) % 256,
                     (self.frame_counter * 30) % 256]
            image = np.full(
                (self.image_height, self.image_width, self.image_channels),
                color, dtype=np.uint8)
        elif self.test_pattern == 'checkerboard':
            block_size = 32
            image = np.zeros((self.image_height, self.image_width, self.image_channels), dtype=np.uint8)
            for y in range(0, self.image_height, block_size):
                for x in range(0, self.image_width, block_size):
                    if ((x // block_size) + (y // block_size)) % 2 == 0:
                        image[y:y+block_size, x:x+block_size] = [255, 255, 255]
        else:
            # Default: gradient
            gradient = np.linspace(0, 255, self.image_width, dtype=np.uint8)
            image = np.tile(gradient, (self.image_height, 1))
            if self.image_channels == 3:
                image = np.stack([image, image, image], axis=-1)
            else:
                image = image.reshape(self.image_height, self.image_width, 1)

        return image

    def build_metadata(self, trigger_data: Dict[str, Any], capture_id: str) -> Dict[str, Any]:
        """Build image metadata based on trigger data."""
        timestamp = int(time.time() * 1000)

        # Extract fields from trigger data
        trigger_uid = trigger_data.get('triggerUid', trigger_data.get('sequence', {}).get('uid', ''))
        sequence_uid = trigger_data.get('sequenceUid', trigger_uid)

        # Build component ID from trigger data or use sequence_uid
        # All captures in the same sequence should share the same componentId
        component_id = trigger_data.get('componentId', f"component-{sequence_uid}" if sequence_uid else f"component-{timestamp}")

        # Get capture ID from trigger or use provided
        trigger_capture_id = trigger_data.get('captureId', capture_id)

        metadata = {
            'counter': self.frame_counter,
            'timestamp': timestamp,
            'cols': self.image_width,
            'rows': self.image_height,
            'channels': self.image_channels,
            'componentId': component_id,
            'cameraId': self.camera_id,
            'captureId': trigger_capture_id,
            'filename': trigger_data.get('filename', f"sim_{self.camera_id}_{self.frame_counter:06d}.jpg"),
            'capture_duration_ms': 10,
            # Recipe system fields
            'triggerUid': trigger_uid,
            'sequenceUid': sequence_uid,
        }

        # Merge any additional metadata from trigger
        if 'metadata' in trigger_data:
            metadata.update(trigger_data['metadata'])

        return metadata

    def send_image(self, image: np.ndarray, metadata: Dict[str, Any]) -> bool:
        """Send image via ZMQ socket with metadata."""
        try:
            image_bytes = image.tobytes()
            metadata_json = json.dumps(metadata)

            logger.debug(f"Sending image: {len(image_bytes)} bytes")
            logger.debug(f"Metadata: {metadata_json}")

            # Send multipart message: [image_bytes, metadata_json]
            self.zmq_socket.send(image_bytes, zmq.SNDMORE)
            self.zmq_socket.send_string(metadata_json)

            # For REQ socket, wait for acknowledgment
            if self.zmq_socket_type == 'req':
                try:
                    reply = self.zmq_socket.recv_string()
                    logger.debug(f"Received acknowledgment: {reply}")
                except zmq.Again:
                    logger.warning("Timeout waiting for acknowledgment, resetting socket")
                    self._reset_zmq_socket()
                    return False

            logger.info(f"Image sent successfully: captureId={metadata.get('captureId')}, componentId={metadata.get('componentId')}")
            return True

        except zmq.Again:
            logger.error("ZMQ send timeout")
            return False
        except Exception as e:
            logger.error(f"Error sending image: {e}")
            return False

    def _reset_zmq_socket(self):
        """Reset ZMQ socket after error."""
        try:
            self.zmq_socket.close()
            if self.zmq_socket_type == 'req':
                self.zmq_socket = self.zmq_context.socket(zmq.REQ)
                self.zmq_socket.setsockopt(zmq.RCVTIMEO, self.zmq_timeout_ms)
            elif self.zmq_socket_type == 'pub':
                self.zmq_socket = self.zmq_context.socket(zmq.PUB)
            else:
                self.zmq_socket = self.zmq_context.socket(zmq.PUSH)
            self.zmq_socket.setsockopt(zmq.SNDTIMEO, self.zmq_timeout_ms)
            self.zmq_socket.setsockopt(zmq.LINGER, 1000)
            self.zmq_socket.connect(self.zmq_endpoint)
            logger.info("ZMQ socket reset successfully")
        except Exception as e:
            logger.error(f"Failed to reset ZMQ socket: {e}")

    def handle_trigger(self, trigger_data: Dict[str, Any]) -> None:
        """Handle a trigger message by capturing and sending image(s)."""
        # Check if this trigger is for our camera
        target_camera = trigger_data.get('cameraId', '*')
        if target_camera != '*' and target_camera != self.camera_id:
            logger.debug(f"Ignoring trigger for camera {target_camera} (we are {self.camera_id})")
            return

        logger.info(f"Processing trigger for camera {self.camera_id}")
        logger.debug(f"Trigger data: {json.dumps(trigger_data)}")

        # Determine number of images to capture
        image_count = trigger_data.get('image_count', 1)
        image_interval_ms = trigger_data.get('image_interval_ms', 0)

        for i in range(image_count):
            self.frame_counter += 1
            capture_id = trigger_data.get('captureId', f"{self.camera_id}-{self.frame_counter:06d}")

            if image_count > 1:
                capture_id = f"{capture_id}-{i}"

            # Generate test image
            image = self.generate_test_image()

            # Build metadata
            metadata = self.build_metadata(trigger_data, capture_id)
            metadata['image_index'] = i
            metadata['image_count'] = image_count

            # Send image
            success = self.send_image(image, metadata)
            if success:
                logger.info(f"Sent image {i+1}/{image_count}: captureId={capture_id}")
            else:
                logger.error(f"Failed to send image {i+1}/{image_count}: captureId={capture_id}")

            # Wait between images if multiple
            if i < image_count - 1 and image_interval_ms > 0:
                time.sleep(image_interval_ms / 1000.0)

    def handle_camera_trigger(self, message: str) -> None:
        """Handle camera:trigger message from Camera Orchestrator."""
        try:
            trigger_data = json.loads(message)
            logger.info(f"Received camera trigger: cameraId={trigger_data.get('cameraId')}, captureId={trigger_data.get('captureId')}")
            self.handle_trigger(trigger_data)
        except json.JSONDecodeError as e:
            logger.error(f"Invalid JSON in camera trigger: {e}")
        except Exception as e:
            logger.error(f"Error handling camera trigger: {e}")

    def run(self) -> None:
        """Main run loop - listen for Redis messages."""
        logger.info("=" * 60)
        logger.info("Camera Simulator Starting")
        logger.info("=" * 60)
        logger.info(f"Camera ID: {self.camera_id}")
        logger.info(f"Redis: {self.redis_host}:{self.redis_port}")
        logger.info(f"ZMQ endpoint: {self.zmq_endpoint}")
        logger.info(f"ZMQ socket type: {self.zmq_socket_type}")
        logger.info(f"Trigger channel: {self.camera_trigger_channel}")
        logger.info(f"Image size: {self.image_width}x{self.image_height}x{self.image_channels}")
        logger.info(f"Test pattern: {self.test_pattern}")
        logger.info("=" * 60)

        if not self.setup_redis():
            logger.error("Failed to set up Redis, exiting")
            sys.exit(1)

        if not self.setup_zmq():
            logger.error("Failed to set up ZMQ, exiting")
            sys.exit(1)

        self.running = True
        logger.info("Camera Simulator ready and waiting for triggers...")

        try:
            while self.running:
                message = self.redis_pubsub.get_message(timeout=1.0)
                if message and message['type'] == 'message':
                    channel = message['channel']
                    data = message['data']
                    logger.debug(f"Received message on channel {channel}")

                    if channel == self.camera_trigger_channel:
                        self.handle_camera_trigger(data)

        except KeyboardInterrupt:
            logger.info("Received keyboard interrupt")
        except Exception as e:
            logger.error(f"Error in main loop: {e}")
        finally:
            self.shutdown()

    def shutdown(self) -> None:
        """Clean up resources."""
        logger.info("Shutting down Camera Simulator...")
        self.running = False

        if self.redis_pubsub:
            try:
                self.redis_pubsub.close()
            except:
                pass
        if self.redis_client:
            try:
                self.redis_client.close()
            except:
                pass
        if self.zmq_socket:
            try:
                self.zmq_socket.close()
            except:
                pass
        if self.zmq_context:
            try:
                self.zmq_context.term()
            except:
                pass

        logger.info("Camera Simulator shutdown complete")


def main():
    """Entry point."""
    simulator = CameraSimulator()

    def signal_handler(signum, frame):
        logger.info(f"Received signal {signum}")
        simulator.running = False

    signal.signal(signal.SIGTERM, signal_handler)
    signal.signal(signal.SIGINT, signal_handler)

    simulator.run()


if __name__ == '__main__':
    main()
