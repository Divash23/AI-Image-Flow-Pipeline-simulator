#!/usr/bin/env python3
"""
PLC Hub HTTP Test Client

A simple Python HTTP client to connect to the PLC Hub and send trigger signals.
Sends a trigger every 5 seconds and reads back status via REST API.

Requirements:
    pip3 install requests
    # or: python3 -m pip install requests

Usage:
    python http_client.py [--url URL] [--interval SECONDS] [--recipe RECIPE_ID]

API Endpoints:
    GET  /api/http/signals              - Get all outbound signals
    GET  /api/http/signals/system        - Get system signals
    GET  /api/http/signals/inspection    - Get inspection signals
    GET  /api/http/signals/result        - Get result signals
    GET  /api/http/signals/{category}/{signal} - Get specific signal
    POST /api/http/signals/inbound      - Send inbound signal
"""

import argparse
import time
import sys
import json
from datetime import datetime

try:
    import requests
except ImportError:
    print("Error: requests is required. Install it with:")
    print("  pip3 install requests")
    print("  # or: python3 -m pip install requests")
    sys.exit(1)


# State mappings
SYSTEM_STATE_NAMES = {
    0: "INITIALIZING",
    1: "READY",
    2: "BUSY",
    99: "ERROR",
}

RESULT_STATE_NAMES = {
    0: "IDLE",
    2: "OK",
    3: "NOK",
    4: "ERROR",
}

ERROR_CODE_NAMES = {
    0: "NONE",
    1: "RECIPE_NOT_FOUND",
    2: "POST_PROCESSOR_TIMEOUT",
    3: "POST_PROCESSOR_ERROR",
    4: "MISSING_RECIPE_ID",
    5: "REDIS_PUBLISH_FAILED",
}


class PlcHubHttpClient:
    """HTTP client for PLC Hub"""

    def __init__(self, base_url: str = "http://localhost:5010", api_base: str = "/api/http"):
        self.base_url = base_url.rstrip('/')
        self.api_base = api_base.rstrip('/')
        self.trigger_count = 0
        self.session = requests.Session()
        self.session.headers.update({
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        })

    def _get_url(self, endpoint: str) -> str:
        """Build full URL from endpoint"""
        return f"{self.base_url}{self.api_base}{endpoint}"

    def connect(self) -> bool:
        """Verify connection to the HTTP server"""
        print(f"Connecting to {self.base_url}...")
        try:
            # Try to access health endpoint
            response = self.session.get(f"{self.base_url}/health", timeout=5)
            if response.status_code == 200:
                print("Connected successfully!")
                return True
            else:
                print(f"Connection failed: HTTP {response.status_code}")
                return False
        except requests.exceptions.RequestException as e:
            print(f"Connection failed: {e}")
            return False

    def disconnect(self):
        """Close the HTTP session"""
        self.session.close()
        print("Disconnected.")

    def send_inbound_signal(self, path: str, value) -> bool:
        """
        Send inbound signal to the Hub.
        POST to /api/http/signals/inbound
        """
        try:
            url = self._get_url("/signals/inbound")
            payload = {
                "path": path,
                "value": value
            }
            
            response = self.session.post(url, json=payload, timeout=5)
            
            if response.status_code == 200:
                result = response.json()
                timestamp = datetime.now().strftime("%H:%M:%S.%f")[:-3]
                if path == "control.trigger" and value:
                    self.trigger_count += 1
                    print(f"[{timestamp}] Trigger #{self.trigger_count} sent")
                else:
                    print(f"[{timestamp}] Signal sent: {path} = {value}")
                return True
            else:
                print(f"Error sending signal: HTTP {response.status_code}")
                try:
                    error_msg = response.json().get('message', response.text)
                    print(f"  {error_msg}")
                except:
                    print(f"  {response.text}")
                return False

        except requests.exceptions.RequestException as e:
            print(f"HTTP error: {e}")
            return False

    def send_trigger(self, value: bool = True) -> bool:
        """
        Send trigger signal to the Hub.
        """
        return self.send_inbound_signal("control.trigger", value)

    def send_reset(self, value: bool = True) -> bool:
        """
        Send reset signal to the Hub.
        """
        return self.send_inbound_signal("control.reset", value)

    def set_recipe_id(self, recipe_id: str) -> bool:
        """
        Set the recipe ID for inspections.
        MUST be set before sending trigger.
        """
        return self.send_inbound_signal("job.recipeId", recipe_id)

    def read_all_signals(self) -> dict | None:
        """
        Read all outbound signals from the Hub.
        Returns dict with all signal values.
        """
        try:
            url = self._get_url("/signals")
            response = self.session.get(url, timeout=5)
            
            if response.status_code == 200:
                return response.json()
            else:
                print(f"Error reading signals: HTTP {response.status_code}")
                return None

        except requests.exceptions.RequestException as e:
            print(f"HTTP error reading signals: {e}")
            return None

    def read_status(self) -> dict | None:
        """
        Read all status signals from the Hub and format them.
        Returns dict with status values.
        """
        signals = self.read_all_signals()
        if not signals:
            return None

        try:
            status = {
                # System signals
                "heartbeat": signals.get("system", {}).get("heartbeat", 0),
                "system_state": None,
                "system_state_name": "UNKNOWN",
                "warnings": signals.get("system", {}).get("warnings", []),
                "error_code": signals.get("system", {}).get("errorCode", 0),
                "error_code_name": ERROR_CODE_NAMES.get(
                    signals.get("system", {}).get("errorCode", 0), "UNKNOWN"
                ),
                # Inspection signals
                "capture_complete": signals.get("inspection", {}).get("captureComplete", False),
                # Result signals
                "component_id": signals.get("result", {}).get("componentId", ""),
                "result_state": signals.get("result", {}).get("overallState", 0),
                "result_state_name": RESULT_STATE_NAMES.get(
                    signals.get("result", {}).get("overallState", 0), "UNKNOWN"
                ),
                "processing_time_ms": signals.get("result", {}).get("totalProcessingTime", 0),
                "image_count": signals.get("result", {}).get("imageCount", 0),
                "defect_count": signals.get("result", {}).get("defectCount", 0),
                "features": signals.get("result", {}).get("features", []),
            }

            # Convert system state
            system_state_str = signals.get("system", {}).get("state", "")
            if system_state_str in SYSTEM_STATE_NAMES.values():
                # Find numeric value for string state
                for num, name in SYSTEM_STATE_NAMES.items():
                    if name == system_state_str:
                        status["system_state"] = num
                        status["system_state_name"] = name
                        break
            else:
                # If it's already numeric
                status["system_state"] = system_state_str
                status["system_state_name"] = SYSTEM_STATE_NAMES.get(system_state_str, "UNKNOWN")

            return status

        except Exception as e:
            print(f"Error parsing status: {e}")
            return None

    def print_status(self):
        """Read and print current status"""
        status = self.read_status()
        if status:
            print("-" * 50)
            print(f"  Heartbeat:        {status.get('heartbeat', 'N/A')}")
            print(f"  System State:     {status.get('system_state_name', 'N/A')} ({status.get('system_state', 'N/A')})")
            print(f"  Component ID:     {status.get('component_id', 'N/A')}")
            print(f"  Result State:     {status.get('result_state_name', 'N/A')} ({status.get('result_state', 'N/A')})")
            print(f"  Processing Time:  {status.get('processing_time_ms', 'N/A')} ms")
            print(f"  Image Count:      {status.get('image_count', 'N/A')}")
            print(f"  Defect Count:     {status.get('defect_count', 'N/A')}")
            print(f"  Capture Complete: {status.get('capture_complete', 'N/A')}")
            print(f"  Error Code:       {status.get('error_code_name', 'N/A')} ({status.get('error_code', 'N/A')})")
            if status.get('warnings'):
                print(f"  Warnings:         {status['warnings']}")
            if status.get('features'):
                print(f"  Features:         {len(status['features'])} defect(s) found")
            print("-" * 50)
        else:
            print("Failed to read status")


def main():
    parser = argparse.ArgumentParser(
        description="PLC Hub HTTP Test Client",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
    python http_client.py                          # Connect to localhost:5010, recipe=42
    python http_client.py --recipe 42              # Use specific recipe ID
    python http_client.py --url http://192.168.1.10:5010  # Connect to specific host
    python http_client.py --interval 10            # Trigger every 10 seconds
    python http_client.py --once                   # Send single trigger and exit
    python http_client.py --api-base /api/http     # Use custom API base path

Available Factory Recipes:
    42 - Default Inspection Recipe
        """
    )
    parser.add_argument(
        "--url", "-u",
        default="http://localhost:5010",
        help="PLC Hub base URL (default: http://localhost:5010)"
    )
    parser.add_argument(
        "--api-base", "-a",
        default="/api/http",
        help="API base path (default: /api/http)"
    )
    parser.add_argument(
        "--interval", "-i",
        type=float,
        default=5.0,
        help="Trigger interval in seconds (default: 5)"
    )
    parser.add_argument(
        "--once",
        action="store_true",
        help="Send single trigger and exit"
    )
    parser.add_argument(
        "--status-only",
        action="store_true",
        help="Only read and display status, don't send triggers"
    )
    parser.add_argument(
        "--recipe", "-r",
        default="42",
        help="Recipe ID to use for triggers (default: 42)"
    )

    args = parser.parse_args()

    client = PlcHubHttpClient(base_url=args.url, api_base=args.api_base)

    if not client.connect():
        print(f"Failed to connect to {args.url}")
        sys.exit(1)

    try:
        if args.status_only:
            print("\nReading status...")
            client.print_status()

        elif args.once:
            print(f"\nSending single trigger with recipe '{args.recipe}'...")
            client.set_recipe_id(args.recipe)
            time.sleep(0.2)  # Allow time for recipe ID to be processed
            client.send_trigger()
            time.sleep(0.5)
            client.print_status()

        else:
            print(f"\nSending trigger every {args.interval} seconds with recipe '{args.recipe}'...")
            print("Press Ctrl+C to stop\n")

            # Set recipe ID once at start
            client.set_recipe_id(args.recipe)
            time.sleep(0.2)

            while True:
                # Read and display status BEFORE triggering to see previous results
                client.print_status()

                # Send trigger
                client.send_trigger(True)

                # Clear trigger after a short delay (edge-triggered)
                time.sleep(0.1)
                client.send_trigger(False)

                # Wait for next interval
                time.sleep(args.interval - 0.1)

    except KeyboardInterrupt:
        print("\n\nInterrupted by user")
    finally:
        client.disconnect()


if __name__ == "__main__":
    main()
