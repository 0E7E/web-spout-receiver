"""Receive a Windows Spout stream and publish JPEG frames over WebSocket.

Requires Python 3.13+ because the liru Spout binding currently targets that
runtime. Run this script on Windows, on the same GPU as the Spout sender.
"""

from __future__ import annotations

import argparse
import asyncio
import io
import sys
import time

import liru
import moderngl
from PIL import Image
from websockets.asyncio.server import ServerConnection, serve


class SpoutWebSocketBridge:
    def __init__(self, sender_name: str, jpeg_quality: int, max_fps: float) -> None:
        self.context = moderngl.create_standalone_context()
        self.receiver = liru.Receiver(sender_name)
        self.texture = self.context.texture((1, 1), components=4)
        self.clients: set[ServerConnection] = set()
        self.sender_name = ""
        self.jpeg_quality = jpeg_quality
        self.frame_interval = 1 / max_fps if max_fps > 0 else 0
        self.next_frame_at = 0.0

    async def add_client(self, connection: ServerConnection) -> None:
        self.clients.add(connection)
        try:
            if self.sender_name:
                await connection.send(self.info_message())
            await connection.wait_closed()
        finally:
            self.clients.discard(connection)

    def info_message(self) -> str:
        # Sender names are supplied by the local Spout SDK, but repr-like JSON
        # escaping is still needed for a valid status message.
        import json

        return json.dumps({"type": "info", "name": self.sender_name})

    async def broadcast(self, payload: str | bytes) -> None:
        if not self.clients:
            return
        results = await asyncio.gather(
            *(client.send(payload) for client in self.clients), return_exceptions=True
        )
        for client, result in zip(tuple(self.clients), results, strict=False):
            if isinstance(result, Exception):
                self.clients.discard(client)

    def resize_texture(self, width: int, height: int) -> None:
        self.texture.release()
        self.texture = self.context.texture((width, height), components=4)

    def capture_jpeg(self) -> bytes | None:
        """Return an encoded new frame, or None while no sender/frame is ready."""
        now = time.monotonic()
        if now < self.next_frame_at:
            return None

        # liru returns the connected sender's dimensions. A 1x1 texture lets
        # us discover them; after resizing, the following call fills the texture.
        width, height = self.receiver.receive_texture(self.texture.glo)
        if not width or not height:
            return None
        if self.receiver.is_updated() or self.texture.size != (width, height):
            self.resize_texture(width, height)
            return None

        name = self.receiver.active_sender
        if name != self.sender_name:
            self.sender_name = name

        # liru exposes the received Spout texture in display orientation.  Do
        # not flip here: VRChat Stream Camera already arrives top-to-bottom.
        image = Image.frombytes("RGBA", (width, height), self.texture.read(alignment=1)).convert("RGB")
        output = io.BytesIO()
        image.save(output, format="JPEG", quality=self.jpeg_quality, optimize=False)
        self.next_frame_at = now + self.frame_interval
        return output.getvalue()

    async def run(self) -> None:
        announced_name = ""
        while True:
            try:
                frame = self.capture_jpeg()
                if self.sender_name != announced_name:
                    announced_name = self.sender_name
                    print(f"Receiving {announced_name} ({self.receiver.width}x{self.receiver.height})")
                    await self.broadcast(self.info_message())
                if frame:
                    await self.broadcast(frame)
            except Exception as error:
                # Sender shutdowns and GPU/device resets should not terminate
                # the WebSocket server. Keep waiting for the next sender frame.
                print(f"Spout frame skipped: {error}", file=sys.stderr)
                await asyncio.sleep(0.25)
            await asyncio.sleep(0)


async def main() -> None:
    parser = argparse.ArgumentParser(description="Spout to browser WebSocket bridge")
    parser.add_argument("sender", nargs="?", default="", help="Spout sender name (default: active sender)")
    parser.add_argument("--host", default="127.0.0.1", help="listen address (default: localhost only)")
    parser.add_argument("--port", type=int, default=8080)
    parser.add_argument("--quality", type=int, default=82, choices=range(1, 96), metavar="1..95")
    parser.add_argument("--max-fps", type=float, default=30, help="JPEG output cap; 0 means unlimited")
    options = parser.parse_args()

    bridge = SpoutWebSocketBridge(options.sender, options.quality, options.max_fps)
    async with serve(bridge.add_client, options.host, options.port, max_size=None):
        print(f"WebSocket relay: ws://{options.host}:{options.port}")
        print("Waiting for a Spout sender. Press Ctrl+C to stop.")
        await bridge.run()


if __name__ == "__main__":
    if sys.platform != "win32":
        raise SystemExit("This bridge requires Windows because Spout is Windows-only.")
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
