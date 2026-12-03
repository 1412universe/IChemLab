"""艾利特 CS 控制器 30001 端口的只读六轴角。

连上控制器 FB1 的 ``IP:30001`` 后，控制器每 100 ms 推一帧状态。
关节子报文长度 347、类型 1，六个实际关节角是每段 57 字节里的前 8 字节，
大端双精度，单位弧度。

本模块只接收，不向 30001 发送任何字节。发送脚本会让真机运动。
``192.168.6.6`` 和 ``192.168.6.7`` 是工站 PLC，这里直接拒绝。
"""

from __future__ import annotations

import argparse
import socket
import struct

PORT = 30001
PLC_HOSTS = {"192.168.6.6", "192.168.6.7"}
JOINT_MARK = bytes.fromhex("0000015b01")
JOINT_PACKET_LEN = 347
JOINT_STRIDE = 57

# 艾利特文档里的一帧关节角，用来在没有控制器时核对解析。
_SAMPLE_JOINTS = (
    bytes.fromhex("bfb791b4460838a1"),
    bytes.fromhex("bff921fb54524550"),
    bytes.fromhex("bff90e7907cc0457"),
    bytes.fromhex("bff921fb54524550"),
    bytes.fromhex("3ff921fb54524550"),
    bytes.fromhex("0000000000000000"),
)
_SAMPLE_RAD = (
    -0.0920670195557,
    -1.570796327,
    -1.5660333923882,
    -1.570796327,
    1.5707963270146,
    0.0,
)


class EliteJointReader:
    """保持一条到控制器 30001 的只读连接，逐帧读出六个关节角。"""

    def __init__(self, host: str, port: int = PORT, timeout: float = 2.0):
        host = (host or "").strip()
        if not host:
            raise ValueError("需要控制器 FB1 的 IP")
        if host in PLC_HOSTS:
            raise ValueError(f"{host} 是工站 PLC，不是机械臂控制器")
        self.host = host
        self.port = port
        self.timeout = timeout
        self._sock: socket.socket | None = None
        self._buf = bytearray()

    def connect(self) -> "EliteJointReader":
        sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        sock.settimeout(self.timeout)
        sock.connect((self.host, self.port))
        self._sock = sock
        self._buf.clear()
        return self

    def close(self) -> None:
        sock = self._sock
        self._sock = None
        if sock is not None:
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
            joints = take_joints(self._buf)
            if joints is not None:
                return joints
            chunk = self._sock.recv(4096)
            if not chunk:
                raise ConnectionError("控制器关闭了 30001 连接")
            self._buf.extend(chunk)
            if len(self._buf) > 200_000:
                del self._buf[:-4096]


def take_joints(buf: bytearray) -> list[float] | None:
    """从缓冲区取出一帧六个关节角。数据不够时返回 None，并留下未解析的尾巴。"""
    start = buf.find(JOINT_MARK)
    if start < 0:
        if len(buf) > len(JOINT_MARK):
            del buf[: len(buf) - (len(JOINT_MARK) - 1)]
        return None
    end = start + JOINT_PACKET_LEN
    if end > len(buf):
        if start:
            del buf[:start]
        return None
    base = start + len(JOINT_MARK)
    joints = [struct.unpack_from(">d", buf, base + index * JOINT_STRIDE)[0] for index in range(6)]
    del buf[:end]
    return joints


def parse_joint_positions(data: bytes) -> list[float] | None:
    """解析一段已经收齐的状态数据。没有完整关节子报文时返回 None。"""
    return take_joints(bytearray(data))


def sample_packet() -> bytes:
    """拼出文档中的关节子报文，供离线核对。"""
    body = bytearray()
    for angle in _SAMPLE_JOINTS:
        body.extend(angle)
        body.extend(b"\x00" * (JOINT_STRIDE - len(angle)))
    packet = JOINT_MARK + body
    if len(packet) != JOINT_PACKET_LEN:
        raise RuntimeError(f"样例报文长度是 {len(packet)}，应为 {JOINT_PACKET_LEN}")
    return bytes(packet)


def self_test() -> None:
    packet = b"\x00\x11" + sample_packet() + b"\xff"
    joints = parse_joint_positions(packet)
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
    print("elite_cs_state self-test ok")
    print("joints_rad", [round(value, 6) for value in joints])


def main() -> None:
    parser = argparse.ArgumentParser(description="只读读取艾利特控制器六个关节角")
    parser.add_argument("--host", default="", help="控制器 FB1 的 IP")
    parser.add_argument("--port", type=int, default=PORT)
    parser.add_argument("--once", action="store_true", help="只打印一帧")
    parser.add_argument("--self-test", action="store_true", help="用文档样例核对解析，不连控制器")
    args = parser.parse_args()
    if args.self_test:
        self_test()
        return
    reader = EliteJointReader(args.host, args.port)
    with reader:
        while True:
            joints = reader.read_joints()
            print(" ".join(f"{value:.6f}" for value in joints))
            if args.once:
                return


if __name__ == "__main__":
    main()
