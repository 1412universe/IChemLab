"""把控制器关节角、地轨位置和电爪开合交给仿真页面。

关节走艾利特 FB1 ``192.168.6.7:30004`` 的只读订阅。
地轨、锁紧四轴、换载具五轴走 PLC ``192.168.6.6``，读不到就只同步关节。
电爪开合走同一台控制器 29999 的全局变量「读取位置」，单位毫米。
锁紧夹爪开合读 ``Lock_JawPosition``，只读。
只发 ``variable -get``，不改这个变量，也不发开合或轴运动指令。
"""

from __future__ import annotations

import importlib.util
import logging
import os
import socket
import threading
import time

logger = logging.getLogger("ichem.lab")

_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
_ELITE_PATH = os.path.join(_ROOT, "wm_action", "elite_cs_state.py")
_HOST = os.environ.get("ELITE_JOINT_HOST", "192.168.6.7")
_OPC_URL = os.environ.get("GN_OPCUA_URL", "opc.tcp://192.168.6.6:4840")
_OPC_PREFIX = "ns=4;s=|var|Inovance-X86-Linux.Application.OPC_UA."
_RAIL_NODE = _OPC_PREFIX + "Robot_XPosFB"
_LOCK_AXES = (("x", "Lock_XPosFB"), ("y", "Lock_YPosFB"),
              ("z1", "Lock_Z1PosFB"), ("z2", "Lock_Z2PosFB"))
_QUICK_AXES = (("x", "QuickChange_XPosFB"), ("z1", "QuickChange_Z1PosFB"),
               ("z2", "QuickChange_Z2PosFB"), ("push", "QuickChange_PushPosFB"),
               ("z3", "QuickChange_Z3PosFB"))
_DASH_PORT = 29999
_GRIP_VAR = "读取位置"

_lock = threading.Lock()
_state = {
    "joints": None, "rail_x": None, "gripper_mm": None,
    "lock": None, "quick": None, "error": "", "updated": 0.0,
}
_started = False
_last_request = 0.0
_OFFLINE_SLEEP = 20.0


def _load_reader():
    spec = importlib.util.spec_from_file_location("elite_cs_state", _ELITE_PATH)
    if spec is None or spec.loader is None:
        raise RuntimeError("找不到 elite_cs_state.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.EliteJointReader


def _read_rail(client):
    node = client.get_node(_RAIL_NODE)
    return int(node.get_value())


def _read_axes(client, pairs):
    out = {}
    for key, name in pairs:
        out[key] = int(client.get_node(_OPC_PREFIX + name).get_value())
    return out


def _read_stations(client):
    """锁紧、换载具的轴反馈。只读。某一台读失败就让那一台空着。"""
    lock = quick = None
    try:
        lock = _read_axes(client, _LOCK_AXES)
        try:
            lock["jaw"] = float(client.get_node(_OPC_PREFIX + "Lock_JawPosition").get_value())
        except Exception:
            lock["jaw"] = None
    except Exception as exc:  # noqa: BLE001
        logger.warning("锁紧轴反馈读不到：%s", exc)
        lock = None
    try:
        quick = _read_axes(client, _QUICK_AXES)
    except Exception as exc:  # noqa: BLE001
        logger.warning("换载具轴反馈读不到：%s", exc)
        quick = None
    return lock, quick


def _dash_connect():
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.settimeout(1.0)
    sock.connect((_HOST, _DASH_PORT))
    sock.settimeout(0.3)
    try:
        while sock.recv(4096):
            pass
    except socket.timeout:
        pass
    sock.settimeout(1.0)
    return sock


def _read_gripper_mm(sock):
    sock.sendall(f"variable -get {_GRIP_VAR}\n".encode())
    buf = b""
    while b"\n" not in buf:
        chunk = sock.recv(256)
        if not chunk:
            raise ConnectionError("dashboard 断开")
        buf += chunk
    line = buf.split(b"\n", 1)[0].decode("utf-8", "replace").strip()
    return float(line)


_last_log = {"joint": 0.0, "opc": 0.0, "grip": 0.0}


def _warn_sometimes(key: str, message: str, exc: Exception) -> None:
    now = time.time()
    if now - _last_log[key] < 30.0:
        return
    _last_log[key] = now
    logger.warning(message, exc)


def _port_open(host: str, port: int, timeout: float = 0.4) -> bool:
    """线拔掉时端口不会应答。先用短超时探一下，避免整段协议握手把进程堵住。"""
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.settimeout(timeout)
    try:
        sock.connect((host, port))
        return True
    except OSError:
        return False
    finally:
        sock.close()


def _mark_offline(message: str) -> None:
    with _lock:
        _state["joints"] = None
        _state["rail_x"] = None
        _state["gripper_mm"] = None
        _state["lock"] = None
        _state["quick"] = None
        _state["error"] = message


def _loop():
    reader_cls = _load_reader()
    reader = None
    opc = None
    dash = None
    next_opc = 0.0
    next_grip = 0.0
    while True:
        if time.time() - _last_request > 8.0:
            time.sleep(1.0)
            continue
        if reader is None and not _port_open(_HOST, 30004, 0.4):
            _warn_sometimes("joint", "关节订阅中断：%s", TimeoutError("控制器未连接"))
            if opc is not None:
                try:
                    opc.disconnect()
                except Exception:
                    pass
                opc = None
            if dash is not None:
                try:
                    dash.close()
                except Exception:
                    pass
                dash = None
            _mark_offline("控制器未连接")
            time.sleep(_OFFLINE_SLEEP)
            continue
        started = time.time()
        try:
            if reader is None:
                reader = reader_cls(_HOST, timeout=0.8)
                reader.connect()
            joints = reader.read_joints()
            with _lock:
                _state["joints"] = [float(v) for v in joints]
                _state["error"] = ""
                _state["updated"] = time.time()
        except Exception as exc:  # noqa: BLE001
            _warn_sometimes("joint", "关节订阅中断：%s", exc)
            if reader is not None:
                reader.close()
            reader = None
            with _lock:
                _state["error"] = str(exc)
            time.sleep(5.0)
            continue
        # 控制器正常是大约 10 帧一秒。包已经在缓冲区里时这次读取会立刻返回，这里让出时间，避免空转占满一个核。
        spent = time.time() - started
        if spent < 0.05:
            time.sleep(0.05 - spent)
        now = time.time()
        if now < next_opc:
            continue
        try:
            if opc is None:
                from opcua import Client
                opc = Client(_OPC_URL, timeout=2)
                opc.connect()
            rail = _read_rail(opc)
            lock_fb, quick_fb = _read_stations(opc)
            with _lock:
                _state["rail_x"] = rail
                _state["lock"] = lock_fb
                _state["quick"] = quick_fb
            next_opc = now + 0.2
        except Exception as exc:  # noqa: BLE001
            _warn_sometimes("opc", "地轨反馈读不到：%s", exc)
            if opc is not None:
                try:
                    opc.disconnect()
                except Exception:
                    pass
            opc = None
            with _lock:
                _state["rail_x"] = None
                _state["lock"] = None
                _state["quick"] = None
            next_opc = now + _OFFLINE_SLEEP
        if now < next_grip:
            continue
        try:
            if dash is None:
                dash = _dash_connect()
            opening = _read_gripper_mm(dash)
            with _lock:
                _state["gripper_mm"] = opening
            next_grip = now + 0.3
        except Exception as exc:  # noqa: BLE001
            _warn_sometimes("grip", "电爪开合读不到：%s", exc)
            if dash is not None:
                try:
                    dash.close()
                except Exception:
                    pass
            dash = None
            next_grip = now + _OFFLINE_SLEEP


def snapshot() -> dict:
    global _started, _last_request
    _last_request = time.time()
    with _lock:
        if not _started:
            threading.Thread(target=_loop, name="robot-state", daemon=True).start()
            _started = True
        joints = _state["joints"]
        return {
            "ok": joints is not None,
            "joints": joints,
            "rail_x": _state["rail_x"],
            "gripper_mm": _state["gripper_mm"],
            "lock": _state["lock"],
            "quick": _state["quick"],
            "error": _state["error"],
            "age": (time.time() - _state["updated"]) if _state["updated"] else None,
        }
