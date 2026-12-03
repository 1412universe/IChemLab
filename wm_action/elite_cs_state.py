"""艾利特 CS 控制器 30004 端口的只读六轴角。

30004 是 RTSI，不是把 30001 的端口号改掉。连上之后要先核对协议版本，
再只订阅输出项 ``actual_joint_positions``，然后发开始。控制器按约定频率
回数据包，类型 85，后面 6 个大端双精度，单位弧度。

只订输出，不订输入。输入订阅会往控制器写寄存器。
``192.168.6.6`` 是工站 PLC，这里拒绝。``192.168.6.7`` 是这台控制器的 FB1。
"""

from __future__ import annotations

import argparse
import socket
import struct

PORT = 30004
PLC_HOSTS = {"192.168.6.6"}
RECIPE = "actual_joint_positions"
FREQUENCY_HZ = 10.0

RTSI_PROTOCOL = 86
RTSI_SETUP_OUTPUTS = 79
RTSI_START = 83
RTSI_PAUSE = 80
RTSI_DATA = 85

_SAMPLE_RAD = (
    -0.0920670195557,
    -1.570796327,
    -1.5660333923882,
    -1.570796327,
    1.5707963270146,
    0.0,
)


def _packet(command: int, payload: bytes = b"") -> bytes:
    body = bytes([command]) + payload
    return struct.pack(">H", 2 + len(body)) + body


def parse_joint_positions(data: bytes) -> list[float] | None:
    """解析一包已经收齐的 RTSI 数据。不是关节包时返回 None。"""
    if len(data) < 2:
        return None
    size = struct.unpack_from(">H", data)[0]
    if size < 4 + 48 or size > len(data) or data[2] != RTSI_DATA:
        return None
    return list(struct.unpack_from(">6d", data, 4))


class EliteJointReader:
    """保持一条到控制器 30004 的只读订阅，逐帧读出六个关节角。"""

    def __init__(self, host: str, port: int = PORT, timeout: float = 2.0, frequency_hz: float = FREQUENCY_HZ):
        host = (host or "").strip()
        if not host:
            raise ValueError("需要控制器 FB1 的 IP")
        if host in PLC_HOSTS:
            raise ValueError(f"{host} 是工站 PLC，不是机械臂控制器")
        self.host = host
        self.port = port
        self.timeout = timeout
        self.frequency_hz = frequency_hz
        self._sock: socket.socket | None = None
        self._buf = bytearray()

    def connect(self) -> "EliteJointReader":
        sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        sock.settimeout(self.timeout)
        sock.connect((self.host, self.port))
        self._sock = sock
        self._buf.clear()
        self._expect(RTSI_PROTOCOL, _packet(RTSI_PROTOCOL, struct.pack(">H", 1)), "协议版本")
        setup = self._expect(
            RTSI_SETUP_OUTPUTS,
            _packet(RTSI_SETUP_OUTPUTS, struct.pack(">d", self.frequency_hz) + RECIPE.encode()),
            "订阅关节角",
        )
        if setup[4:] != b"VECTOR6D":
            raise RuntimeError(f"控制器不接受 {RECIPE}：{setup[4:].decode('latin1', errors='replace')}")
        self._expect(RTSI_START, _packet(RTSI_START), "开始订阅")
        return self

    def close(self) -> None:
        sock = self._sock
        self._sock = None
        if sock is None:
            return
        try:
            sock.sendall(_packet(RTSI_PAUSE))
        except OSError:
            pass
        sock.close()

    def __enter__(self) -> "EliteJointReader":
        return self.connect()

    def __exit__(self, exc_type, exc, tb) -> None:
        self.close()

    def read_joints(self) -> list[float]:
        """阻塞到下一帧，返回六个关节角（弧度）。"""
        if self._sock is None:
            self.connect()
        assert self._sock is not None
        while True:
            joints = self._take_joints()
            if joints is not None:
                return joints
            chunk = self._sock.recv(4096)
            if not chunk:
                raise ConnectionError("控制器关闭了 30004 连接")
            self._buf.extend(chunk)

    def _expect(self, command: int, request: bytes, step: str) -> bytes:
        assert self._sock is not None
        self._sock.sendall(request)
        while True:
            packet = self._next_packet()
            if packet[2] == command:
                if len(packet) < 4 or packet[3] == 0:
                    raise RuntimeError(f"RTSI {step} 被控制器拒绝")
                return packet

    def _next_packet(self) -> bytes:
        assert self._sock is not None
        while True:
            if len(self._buf) >= 2:
                size = struct.unpack_from(">H", self._buf)[0]
                if 3 <= size <= 65535 and len(self._buf) >= size:
                    packet = bytes(self._buf[:size])
                    del self._buf[:size]
                    return packet
                if size < 3 or size > 65535:
                    del self._buf[0]
                    continue
            chunk = self._sock.recv(4096)
            if not chunk:
                raise ConnectionError("控制器关闭了 30004 连接")
            self._buf.extend(chunk)

    def _take_joints(self) -> list[float] | None:
        while len(self._buf) >= 2:
            size = struct.unpack_from(">H", self._buf)[0]
            if size < 3 or size > 65535:
                del self._buf[0]
                continue
            if len(self._buf) < size:
                return None
            packet = bytes(self._buf[:size])
            del self._buf[:size]
            joints = parse_joint_positions(packet)
            if joints is not None:
                return joints
        return None


def sample_packet() -> bytes:
    """拼出一包 RTSI 关节数据，供离线核对。"""
    payload = bytes([1]) + struct.pack(">6d", *_SAMPLE_RAD)
    return _packet(RTSI_DATA, payload)


def self_test() -> None:
    joints = parse_joint_positions(sample_packet())
    if joints is None:
        raise AssertionError("样例报文没有解析出关节角")
    for got, expected in zip(joints, _SAMPLE_RAD):
        if abs(got - expected) > 1e-9:
            raise AssertionError(f"{got} != {expected}")
    try:
        EliteJointReader("192.168.6.6")
    except ValueError:
        pass
    else:
        raise AssertionError("PLC 地址应被拒绝")
    EliteJointReader("192.168.6.7")
    print("elite_cs_state self-test ok")
    print("joints_rad", [round(value, 6) for value in joints])


def main() -> None:
    parser = argparse.ArgumentParser(description="只读读取艾利特控制器六个关节角")
    parser.add_argument("--host", default="", help="控制器 FB1 的 IP，这台是 192.168.6.7")
    parser.add_argument("--port", type=int, default=PORT)
    parser.add_argument("--once", action="store_true", help="只打印一帧")
    parser.add_argument("--self-test", action="store_true", help="用样例核对解析，不连控制器")
    args = parser.parse_args()
    if args.self_test:
        self_test()
        return
    with EliteJointReader(args.host, args.port) as reader:
        while True:
            joints = reader.read_joints()
            print(" ".join(f"{value:.6f}" for value in joints))
            if args.once:
                return


if __name__ == "__main__":
    main()
