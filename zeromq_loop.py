import json
import logging
import traceback
import zmq
import os
import numpy as np

from operator import itemgetter
from pathlib import Path

import engine.inference as inference

def zmqloop():
    context = zmq.Context()
    socket = context.socket(zmq.REP)
    retries = 0
    max_retries = 10
    rgb_input = os.getenv("ENGINE_RGB_INPUT", "False")
    rgb_input = rgb_input.lower() == "true" or rgb_input == "1" or rgb_input.lower() == "on"
    logging.info("RGB Mode: " + ("ON" if rgb_input else "OFF"))


    while True:
        try:
            IPCConnection_path = os.getenv("IPCConnection")
            if(IPCConnection_path.startswith("tcp://") or IPCConnection_path.startswith("ipc://") ):
                socket.bind(IPCConnection_path)
            else:
                Path(IPCConnection_path).mkdir(parents=True, exist_ok=True)
                socket.bind(f'ipc://{IPCConnection_path}/connection.ipc')

            logging.info("zeromq ipc successfully connected: " + os.getenv("IPCConnection"))
            break
        except Exception as excp:

            if(retries > 10): raise excp

            retries += 1
            print(excp)
            print(f'Failed to connect to zeromq socket. Retrying... {retries}/{max_retries}')
    while True:
        # note: messages[0] expected to contain bytes of cv2 decoded image (an array of shape (width, height, channels), type uint8 )
        messages = socket.recv_multipart(flags=0, copy=False) # will wait for the next message
        if type(messages[0]) is bytes or isinstance(messages[0], zmq.sugar.frame.Frame):
            try:
                image_meta_bytes = bytes(messages[1])
                rows, cols, channels = itemgetter('rows', 'cols', 'channels')(json.loads(image_meta_bytes))
        
                img = np.frombuffer(messages[0], dtype=np.uint8)
                img = np.reshape(img, (rows, cols, channels))
                if channels == 1:
                    img = np.concatenate((img,) * 3, axis=-1)

                if(rgb_input and channels == 3):
                    img = img[:, :, [2, 1, 0]]


                result = inference.predict_image(img)
                
                logging.info(json.dumps(result, indent=4))

                socket.send(json.dumps(result).encode('utf-8'), copy=False)
            except Exception as e:
                # to make sure that response was sent
                socket.send_string(f"failed to process request: {str(e)}")
                traceback.print_exc()
        else:
            socket.send_string(f"Wrong format:{type(messages[0])}")