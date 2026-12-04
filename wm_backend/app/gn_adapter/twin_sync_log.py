# -*- coding: utf-8 -*-
"""真机调试成功的一步，追加一行到 data/twin_sync/runs.csv。失败不写。"""
from __future__ import annotations

import csv
import threading
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, Optional

_LOCK = threading.Lock()
_COLUMNS = ("时间", "运行ID", "节点", "设备", "指令", "设定毫米", "反馈毫米", "秒数")

_POS_KEYS = (
    "x_pos", "y_pos", "z_pos", "z1_pos", "z2_pos", "z3_pos", "z4_pos",
    "top_z_pos", "take_z_pos", "push_pos", "push_z_pos", "inner_z_pos",
    "material_z_pos", "gripper_z_pos", "door_pos", "r_pos", "p1_pos", "p2_pos",
    "m_pos", "target_x",
)

_FB_NODES = {
    "gn_quick_carrier_exchange": (
        ("x", "QuickChange_XPosFB"),
        ("z1", "QuickChange_Z1PosFB"),
        ("z2", "QuickChange_Z2PosFB"),
        ("push", "QuickChange_PushPosFB"),
        ("z3", "QuickChange_Z3PosFB"),
    ),
    "gn_locking_mechanism": (
        ("x", "Lock_XPosFB"),
        ("y", "Lock_YPosFB"),
        ("z1", "Lock_Z1PosFB"),
        ("z2", "Lock_Z2PosFB"),
    ),
    "gn_robotic_arm": (("x", "Robot_XPosFB"),),
    "gn_centrifuge": (
        ("y", "Centrifuge_YPosFB"),
        ("z", "Centrifuge_ZPosFB"),
    ),
    "gn_stack": (
        ("r", "Stack_RPosFB"),
        ("z", "Stack_ZPosFB"),
    ),
    "gn_rotary_stack": (("r", "Stack_RPosFB"),),
    "gn_solid_weighing": (
        ("x", "Solid_XPosFB"),
        ("y", "Solid_YPosFB"),
        ("material_z", "Solid_MaterialZPosFB"),
        ("gripper_z", "Solid_GripperZPosFB"),
    ),
}


def _table_path() -> Path:
    here = Path(__file__).resolve()
    return here.parents[3] / "data" / "twin_sync" / "runs.csv"


def _num(value: Any) -> Optional[str]:
    if value is None or value == "" or isinstance(value, bool):
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        return str(value)
    if abs(number - round(number)) < 1e-6:
        return str(int(round(number)))
    return ("%.3f" % number).rstrip("0").rstrip(".")


def _join(pairs) -> str:
    return ";".join("%s=%s" % (key, value) for key, value in pairs if value is not None)


def setpoint_text(device_id: str, kwargs: Dict[str, Any]) -> str:
    pairs = []
    for key in _POS_KEYS:
        if key not in kwargs:
            continue
        shown = _num(kwargs.get(key))
        if shown is not None:
            pairs.append((key, shown))
    if device_id == "gn_robotic_arm":
        station = kwargs.get("station")
        item = kwargs.get("item_type")
        if station not in (None, ""):
            pairs.append(("station", station))
        if item not in (None, ""):
            pairs.append(("item", item))
        try:
            from .travel_limits import _arm_x
            hit = _arm_x(station, item)
        except Exception:
            hit = None
        if hit is not None:
            pairs.append(("x", _num(hit[0])))
    return _join(pairs)


def feedback_text(device_id: str, driver: Any) -> str:
    nodes = _FB_NODES.get(device_id) or ()
    read = getattr(driver, "get_node_value", None)
    if not callable(read):
        return ""
    pairs = []
    for key, node in nodes:
        try:
            pairs.append((key, _num(read(node, force_read=True))))
        except Exception:
            pairs.append((key, None))
    return _join(pairs)


def append_success(
    *,
    run_id: str,
    node_name: str,
    device_name: str,
    device_id: str,
    action: str,
    cmd_type: Any,
    kwargs: Dict[str, Any],
    driver: Any,
    seconds: float,
) -> None:
    cmd = "" if cmd_type is None else str(cmd_type)
    if action and cmd:
        command = "%s %s" % (action, cmd)
    else:
        command = action or cmd
    row = {
        "时间": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "运行ID": run_id or "",
        "节点": node_name or "",
        "设备": device_name or device_id or "",
        "指令": command,
        "设定毫米": setpoint_text(device_id, kwargs or {}),
        "反馈毫米": feedback_text(device_id, driver),
        "秒数": _num(seconds) or "",
    }
    path = _table_path()
    with _LOCK:
        path.parent.mkdir(parents=True, exist_ok=True)
        new_file = not path.exists()
        with path.open("a", newline="", encoding="utf-8-sig") as handle:
            writer = csv.DictWriter(handle, fieldnames=_COLUMNS)
            if new_file:
                writer.writeheader()
            writer.writerow(row)
