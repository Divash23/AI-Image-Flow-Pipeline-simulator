#!/usr/bin/env python3
"""
PLC Hub OPC UA Test Client

A simple Python OPC UA client to connect to the PLC Hub and send trigger signals.
Sends a trigger every 5 seconds and reads back status nodes.

Requirements:
    pip install opcua
    # or for Python 3.7+:
    pip install asyncua

Usage:
    python opcua_client.py [--url URL] [--interval SECONDS] [--recipe RECIPE_ID]

Node Structure:
    PLCHub/
    ├── System/
    │   ├── State (UInt32)
    │   ├── Heartbeat (Byte)
    │   └── Warnings (String - JSON array)
    ├── Inspection/
    │   └── CaptureComplete (Boolean)
    ├── Result/
    │   ├── ComponentId (String)
    │   ├── OverallState (UInt32)
    │   ├── TotalProcessingTime (UInt32)
    │   ├── ImageCount (UInt32)
    │   ├── DefectCount (UInt32)
    │   └── FeaturesJson (String - JSON array)
    ├── Control/
    │   ├── Trigger (Boolean) - Writable
    │   └── Reset (Boolean) - Writable
    └── Job/
        └── RecipeId (String) - Writable (REQUIRED for trigger)
"""

import argparse
import time
import sys
import json
from datetime import datetime

try:
    from opcua import Client, ua
except ImportError:
    try:
        # Try asyncua (modern async library)
        print("Note: 'opcua' not found, trying 'asyncua' synchronous wrapper...")
        from asyncua.sync import Client
        import asyncua.ua as ua
    except ImportError:
        print("Error: OPC UA library required. Install with:")
        print("  pip install opcua")
        print("  # or for Python 3.7+:")
        print("  pip install asyncua")
        sys.exit(1)


# Node IDs (matching plc-hub constants)
NODE_IDS = {
    # System
    "system_state": "ns=1;s=PLCHub.System.State",
    "system_heartbeat": "ns=1;s=PLCHub.System.Heartbeat",
    "system_warnings": "ns=1;s=PLCHub.System.Warnings",
    # Inspection
    "capture_complete": "ns=1;s=PLCHub.Inspection.CaptureComplete",
    # Result
    "component_id": "ns=1;s=PLCHub.Result.ComponentId",
    "overall_state": "ns=1;s=PLCHub.Result.OverallState",
    "processing_time": "ns=1;s=PLCHub.Result.TotalProcessingTime",
    "image_count": "ns=1;s=PLCHub.Result.ImageCount",
    "defect_count": "ns=1;s=PLCHub.Result.DefectCount",
    "features_json": "ns=1;s=PLCHub.Result.FeaturesJson",
    # Control (writable)
    "trigger": "ns=1;s=PLCHub.Control.Trigger",
    "reset": "ns=1;s=PLCHub.Control.Reset",
    # Job (writable)
    "recipe_id": "ns=1;s=PLCHub.Job.RecipeId",
}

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


class PlcHubOpcuaClient:
    """OPC UA client for PLC Hub"""

    def __init__(self, url: str = "opc.tcp://localhost:4840"):
        self.url = url
        self.client = Client(url)
        self.trigger_count = 0
        self._nodes = {}

    def connect(self) -> bool:
        """Connect to the OPC UA server"""
        print(f"Connecting to {self.url}...")
        try:
            self.client.connect()
            print("Connected successfully!")
            # Cache node references
            self._cache_nodes()
            return True
        except Exception as e:
            print(f"Connection failed: {e}")
            return False

    def disconnect(self):
        """Disconnect from the OPC UA server"""
        try:
            self.client.disconnect()
            print("Disconnected.")
        except Exception as e:
            print(f"Error disconnecting: {e}")

    def _cache_nodes(self):
        """Cache node references for faster access"""
        for name, node_id in NODE_IDS.items():
            try:
                self._nodes[name] = self.client.get_node(node_id)
            except Exception as e:
                print(f"Warning: Could not get node {name}: {e}")

    def _get_node(self, name: str):
        """Get a cached node by name"""
        return self._nodes.get(name)

    def send_trigger(self, value: bool = True) -> bool:
        """
        Send trigger signal to the Hub.
        Writes to Control.Trigger node.
        """
        try:
            node = self._get_node("trigger")
            if node:
                node.set_value(ua.DataValue(ua.Variant(value, ua.VariantType.Boolean)))
                self.trigger_count += 1
                timestamp = datetime.now().strftime("%H:%M:%S.%f")[:-3]
                print(f"[{timestamp}] Trigger #{self.trigger_count} sent (value={value})")
                return True
            return False
        except Exception as e:
            print(f"Error sending trigger: {e}")
            return False

    def send_reset(self, value: bool = True) -> bool:
        """
        Send reset signal to the Hub.
        Writes to Control.Reset node.
        """
        try:
            node = self._get_node("reset")
            if node:
                node.set_value(ua.DataValue(ua.Variant(value, ua.VariantType.Boolean)))
                print(f"Reset signal sent (value={value})")
                return True
            return False
        except Exception as e:
            print(f"Error sending reset: {e}")
            return False

    def set_recipe_id(self, recipe_id: str) -> bool:
        """
        Set the recipe ID for inspections.
        Writes to Job.RecipeId node.
        MUST be set before sending trigger.
        """
        try:
            node = self._get_node("recipe_id")
            if node:
                node.set_value(ua.DataValue(ua.Variant(recipe_id, ua.VariantType.String)))
                print(f"Recipe ID set to: {recipe_id}")
                return True
            return False
        except Exception as e:
            print(f"Error setting recipe ID: {e}")
            return False

    def read_status(self) -> dict | None:
        """
        Read all status nodes from the Hub.
        Returns dict with status values.
        """
        try:
            status = {}

            # Read system nodes
            heartbeat_node = self._get_node("system_heartbeat")
            state_node = self._get_node("system_state")
            warnings_node = self._get_node("system_warnings")

            if heartbeat_node:
                status["heartbeat"] = heartbeat_node.get_value()
            if state_node:
                state_val = state_node.get_value()
                status["system_state"] = state_val
                status["system_state_name"] = SYSTEM_STATE_NAMES.get(state_val, "UNKNOWN")
            if warnings_node:
                warnings_json = warnings_node.get_value()
                status["warnings"] = json.loads(warnings_json) if warnings_json else []

            # Read inspection nodes
            capture_node = self._get_node("capture_complete")
            if capture_node:
                status["capture_complete"] = capture_node.get_value()

            # Read result nodes
            component_node = self._get_node("component_id")
            result_node = self._get_node("overall_state")
            time_node = self._get_node("processing_time")
            image_node = self._get_node("image_count")
            defect_node = self._get_node("defect_count")

            if component_node:
                status["component_id"] = component_node.get_value()
            if result_node:
                result_val = result_node.get_value()
                status["result_state"] = result_val
                status["result_state_name"] = RESULT_STATE_NAMES.get(result_val, "UNKNOWN")
            if time_node:
                status["processing_time_ms"] = time_node.get_value()
            if image_node:
                status["image_count"] = image_node.get_value()
            if defect_node:
                status["defect_count"] = defect_node.get_value()

            return status

        except Exception as e:
            print(f"Error reading status: {e}")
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
            if status.get('warnings'):
                print(f"  Warnings:         {status['warnings']}")
            print("-" * 50)


def main():
    parser = argparse.ArgumentParser(
        description="PLC Hub OPC UA Test Client",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
    python opcua_client.py                          # Connect to localhost:4840, recipe=42
    python opcua_client.py --recipe 42              # Use specific recipe ID
    python opcua_client.py --url opc.tcp://192.168.1.10:4840  # Connect to specific host
    python opcua_client.py --interval 10            # Trigger every 10 seconds
    python opcua_client.py --once                   # Send single trigger and exit
        """
    )
    parser.add_argument(
        "--url", "-u",
        default="opc.tcp://localhost:4840",
        help="OPC UA server URL (default: opc.tcp://localhost:4840)"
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

    client = PlcHubOpcuaClient(url=args.url)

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
            client.send_trigger()
            time.sleep(0.5)
            client.print_status()

        else:
            print(f"\nSending trigger every {args.interval} seconds with recipe '{args.recipe}'...")
            print("Press Ctrl+C to stop\n")

            # Set recipe ID once at start
            client.set_recipe_id(args.recipe)

            while True:
                # Send trigger
                client.send_trigger(True)

                # Read and display status
                client.print_status()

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
