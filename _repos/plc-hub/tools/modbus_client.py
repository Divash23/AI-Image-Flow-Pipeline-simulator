#!/usr/bin/env python3
"""
PLC Hub Modbus TCP Test Client

A simple Python Modbus client to connect to the PLC Hub and send trigger signals.
Sends a trigger every 5 seconds and reads back status registers.

Requirements:
    pip install pymodbus

Usage:
    python modbus_client.py [--host HOST] [--port PORT] [--interval SECONDS]

Register Map:
    Input Registers (client writes to Hub):
        0: Trigger signal
        1: Reset signal
        2: Recipe ID (required for trigger)

    Holding Registers (client reads from Hub):
        0: Heartbeat (0-255)
        1: System State (0=INIT, 1=READY, 2=BUSY, 99=ERROR)
        2: Result State (0=IDLE, 2=OK, 3=NOK, 4=ERROR)
        3: Processing Time Low (ms)
        4: Processing Time High (ms)
        5: Image Count
        6: Defect Count
        7: Capture Complete (0/1)
        8: Component ID (reserved)
        9: Error Code (0=NONE, 1=RECIPE_NOT_FOUND, 2=PP_TIMEOUT, 3=PP_ERROR, 4=MISSING_RECIPE_ID, 5=REDIS_FAILED)
"""

import argparse
import time
import sys
from datetime import datetime

try:
    from pymodbus.client import ModbusTcpClient
    from pymodbus.exceptions import ModbusException
except ImportError:
    print("Error: pymodbus is required. Install it with:")
    print("  pip install pymodbus")
    sys.exit(1)


# Register addresses
class InputRegisters:
    """Input registers - client writes to Hub"""
    TRIGGER = 0
    RESET = 1
    RECIPE_ID = 2


class HoldingRegisters:
    """Holding registers - client reads from Hub"""
    HEARTBEAT = 0
    SYSTEM_STATE = 1
    RESULT_STATE = 2
    PROCESSING_TIME_LOW = 3
    PROCESSING_TIME_HIGH = 4
    IMAGE_COUNT = 5
    DEFECT_COUNT = 6
    CAPTURE_COMPLETE = 7
    COMPONENT_ID = 8
    ERROR_CODE = 9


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


class PlcHubModbusClient:
    """Modbus TCP client for PLC Hub"""

    def __init__(self, host: str = "localhost", port: int = 502, unit_id: int = 1):
        self.host = host
        self.port = port
        self.unit_id = unit_id
        self.client = ModbusTcpClient(host=host, port=port)
        self.trigger_count = 0

    def connect(self) -> bool:
        """Connect to the Modbus server"""
        print(f"Connecting to {self.host}:{self.port}...")
        result = self.client.connect()
        if result:
            print("Connected successfully!")
        else:
            print("Connection failed!")
        return result

    def disconnect(self):
        """Disconnect from the Modbus server"""
        self.client.close()
        print("Disconnected.")

    def send_trigger(self, value: int = 1) -> bool:
        """
        Send trigger signal to the Hub.
        Writes to input register 0.
        """
        try:
            # Write single register - function code 6 (Write Single Register)
            # pymodbus uses write_register for this
            result = self.client.write_register(
                address=InputRegisters.TRIGGER,
                value=value,
                device_id=self.unit_id
            )

            if result.isError():
                print(f"Error sending trigger: {result}")
                return False

            timestamp = datetime.now().strftime("%H:%M:%S.%f")[:-3]
            # Only increment counter for actual triggers, not clears
            if value == 1:
                self.trigger_count += 1
                print(f"[{timestamp}] Trigger #{self.trigger_count} sent")
            else:
                print(f"[{timestamp}] Trigger cleared")
            return True

        except ModbusException as e:
            print(f"Modbus error: {e}")
            return False

    def send_reset(self, value: int = 1) -> bool:
        """
        Send reset signal to the Hub.
        Writes to input register 1.
        """
        try:
            result = self.client.write_register(
                address=InputRegisters.RESET,
                value=value,
                device_id=self.unit_id
            )

            if result.isError():
                print(f"Error sending reset: {result}")
                return False

            print(f"Reset signal sent (value={value})")
            return True

        except ModbusException as e:
            print(f"Modbus error: {e}")
            return False

    def send_recipe_id(self, recipe_id: int) -> bool:
        """
        Send recipe ID to the Hub.
        Writes to input register 2.
        Recipe ID must be set before sending trigger.
        """
        try:
            result = self.client.write_register(
                address=InputRegisters.RECIPE_ID,
                value=recipe_id,
                device_id=self.unit_id
            )

            if result.isError():
                print(f"Error sending recipe ID: {result}")
                return False

            timestamp = datetime.now().strftime("%H:%M:%S.%f")[:-3]
            print(f"[{timestamp}] Recipe ID set to {recipe_id}")
            return True

        except ModbusException as e:
            print(f"Modbus error: {e}")
            return False

    def read_status(self) -> dict | None:
        """
        Read all holding registers from the Hub.
        Returns dict with status values.
        """
        try:
            # Read 10 holding registers starting from 0
            result = self.client.read_holding_registers(
                address=0,
                count=10,
                device_id=self.unit_id
            )

            if result.isError():
                print(f"Error reading status: {result}")
                return None

            regs = result.registers

            # Combine processing time from two 16-bit registers
            processing_time = regs[HoldingRegisters.PROCESSING_TIME_LOW] | \
                              (regs[HoldingRegisters.PROCESSING_TIME_HIGH] << 16)

            status = {
                "heartbeat": regs[HoldingRegisters.HEARTBEAT],
                "system_state": regs[HoldingRegisters.SYSTEM_STATE],
                "system_state_name": SYSTEM_STATE_NAMES.get(
                    regs[HoldingRegisters.SYSTEM_STATE], "UNKNOWN"
                ),
                "result_state": regs[HoldingRegisters.RESULT_STATE],
                "result_state_name": RESULT_STATE_NAMES.get(
                    regs[HoldingRegisters.RESULT_STATE], "UNKNOWN"
                ),
                "processing_time_ms": processing_time,
                "image_count": regs[HoldingRegisters.IMAGE_COUNT],
                "defect_count": regs[HoldingRegisters.DEFECT_COUNT],
                "capture_complete": bool(regs[HoldingRegisters.CAPTURE_COMPLETE]),
                "error_code": regs[HoldingRegisters.ERROR_CODE],
                "error_code_name": ERROR_CODE_NAMES.get(
                    regs[HoldingRegisters.ERROR_CODE], "UNKNOWN"
                ),
            }

            return status

        except ModbusException as e:
            print(f"Modbus error reading status: {e}")
            return None

    def print_status(self):
        """Read and print current status"""
        status = self.read_status()
        if status:
            print("-" * 50)
            print(f"  Heartbeat:        {status['heartbeat']}")
            print(f"  System State:     {status['system_state_name']} ({status['system_state']})")
            print(f"  Result State:     {status['result_state_name']} ({status['result_state']})")
            print(f"  Processing Time:  {status['processing_time_ms']} ms")
            print(f"  Image Count:      {status['image_count']}")
            print(f"  Defect Count:     {status['defect_count']}")
            print(f"  Capture Complete: {status['capture_complete']}")
            print(f"  Error Code:       {status['error_code_name']} ({status['error_code']})")
            print("-" * 50)


def main():
    parser = argparse.ArgumentParser(
        description="PLC Hub Modbus TCP Test Client",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
    python modbus_client.py --recipe-id 42      # Trigger with recipe ID 42 (default)
    python modbus_client.py --host 192.168.1.10 # Connect to specific host
    python modbus_client.py --interval 10       # Trigger every 10 seconds
    python modbus_client.py --once              # Send single trigger and exit

Available Factory Recipes:
    42 - Default Inspection Recipe
        """
    )
    parser.add_argument(
        "--host", "-H",
        default="localhost",
        help="Modbus server host (default: localhost)"
    )
    parser.add_argument(
        "--port", "-p",
        type=int,
        default=1502,
        help="Modbus server port (default: 1502)"
    )
    parser.add_argument(
        "--interval", "-i",
        type=float,
        default=5.0,
        help="Trigger interval in seconds (default: 5)"
    )
    parser.add_argument(
        "--unit-id", "-u",
        type=int,
        default=1,
        help="Modbus unit/slave ID (default: 1)"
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
        "--recipe-id", "-r",
        type=int,
        default=42,
        help="Recipe ID to use for triggers (default: 42)"
    )

    args = parser.parse_args()

    client = PlcHubModbusClient(
        host=args.host,
        port=args.port,
        unit_id=args.unit_id
    )

    if not client.connect():
        print(f"Failed to connect to {args.host}:{args.port}")
        sys.exit(1)

    try:
        if args.status_only:
            print("\nReading status...")
            client.print_status()

        elif args.once:
            print(f"\nSending single trigger with recipe ID {args.recipe_id}...")
            # Set recipe ID first (required for trigger)
            # Wait for PLC Hub to poll and process the recipe ID before sending trigger
            client.send_recipe_id(args.recipe_id)
            time.sleep(0.2)  # Allow time for PLC Hub to poll recipe ID
            client.send_trigger()
            time.sleep(0.5)
            client.print_status()

        else:
            print(f"\nSending trigger every {args.interval} seconds with recipe ID {args.recipe_id}...")
            print("Press Ctrl+C to stop\n")

            while True:
                # Read and display status BEFORE triggering to see previous results
                # (after trigger, values like result_state get reset)
                client.print_status()

                # Set recipe ID before each trigger to ensure it's always current
                # Wait for PLC Hub to poll and process the recipe ID before sending trigger
                client.send_recipe_id(args.recipe_id)
                time.sleep(0.2)  # Allow time for PLC Hub to poll recipe ID

                # Send trigger
                client.send_trigger()

                # Clear trigger after a short delay (edge-triggered)
                time.sleep(0.1)
                client.send_trigger(value=0)

                # Wait for next interval
                time.sleep(args.interval - 0.1)

    except KeyboardInterrupt:
        print("\n\nInterrupted by user")
    finally:
        client.disconnect()


if __name__ == "__main__":
    main()
