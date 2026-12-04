# -*- coding: utf-8 -*-
"""动作下发前的行程检查。

数字来自 data/Datalog_Workflow/PLC-12-3-2.xml 里已经打开的软限位
（bSWLimitEnable=TRUE），以及 PLC-12-3.xml 里固体加样下料高度的步数保护。
软限位仍是模板默认值、并且开关关闭的轴，不在这里拦。
"""
from __future__ import annotations

from typing import Any, Dict, Optional


def _num(value: Any) -> Optional[float]:
    if value is None or isinstance(value, bool) or value == "":
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _fmt(value: float) -> str:
    rounded = round(value)
    if abs(value - rounded) < 1e-6:
        return str(int(rounded))
    text = "%.1f" % value
    return text.rstrip("0").rstrip(".")


def _stop(where: str, value: float, lo: float, hi: float, why: str) -> str:
    return (
        "%s要去 %s，允许范围是 %s 到 %s。%s这一步已停住，动作没有下发。"
        % (where, _fmt(value), _fmt(lo), _fmt(hi), why)
    )


# Axis_RobotTrackX，单位与工站绝对坐标相同。
_ARM_LO = -13329.5987
_ARM_HI = 6367.0
_ARM_X = {
    "oven": (-13278, -13278, "常规烘箱"),
    "locking": (-13278, -13278, "锁紧"),
    "quick_change": (-10478, -10478, "快换"),
    "centrifuge": (-8582, -8582, "离心机"),
    "vacuum_oven": (-6726, -6726, "真空烘箱"),
    "nine9320": (-3926, -3926, "9320"),
    "tube": (-1326, 874, "离心管液体处理"),
    "stack": (3270, 2473, "堆栈"),
    "solid": (6318, 5971, "固体加样"),
    "finished_area": (5318, 5318, "成品放置区"),
}

# Axis_ReplaceOutZ 收到的是顶出位置取反。轴允许 -600～40，所以填的数只能在 -40～600。
_TOP_Z_LO = -40.0
_TOP_Z_HI = 600.0
# Axis_ReplaceInZ 直接收接料升降 QuickChange_PushZPosSet。
_PUSH_Z_LO = -573.1100
_PUSH_Z_HI = 20000.0

# 固体加样下料：diZMaxSafe 初始 300000 步，小于等于 0 或超过它就当非法目标。
_SOLID_Z_LO = 1.0
_SOLID_Z_HI = 300000.0


def _arm_x(station: Any, item_type: Any) -> Optional[tuple]:
    row = _ARM_X.get(str(station or "").strip())
    if row is None:
        return None
    plate, bottle, name = row
    use_bottle = str(item_type or "").strip().lower() == "bottle"
    return (bottle if use_bottle else plate, name)


def _check_arm(kwargs: Dict[str, Any]) -> Optional[str]:
    item = kwargs.get("item_type")
    targets = []
    one = _arm_x(kwargs.get("station"), item)
    if one is not None:
        targets.append(one)
    for key, label in (("source", "起点"), ("target", "终点")):
        hit = _arm_x(kwargs.get(key), item)
        if hit is not None:
            x, name = hit
            targets.append((x, "%s%s" % (label, name)))
    for x, name in targets:
        if x < _ARM_LO or x > _ARM_HI:
            return _stop(
                "机械臂去%s的地轨目标" % name, x, _ARM_LO, _ARM_HI,
                "再往外会碰到地轨软限位。",
            )
    return None


def _check_quick(kwargs: Dict[str, Any]) -> Optional[str]:
    cmd = _num(kwargs.get("cmd_type"))
    if cmd == 11:
        top = _num(kwargs.get("top_z_pos"))
        if top is not None and (top < _TOP_Z_LO or top > _TOP_Z_HI):
            return _stop(
                "快换顶出位置", top, _TOP_Z_LO, _TOP_Z_HI,
                "PLC 会把这个数取反后交给顶出轴，轴只允许 -600 到 40。",
            )
    if cmd == 12:
        push_z = _num(kwargs.get("push_z_pos"))
        if push_z is not None and (push_z < _PUSH_Z_LO or push_z > _PUSH_Z_HI):
            return _stop(
                "快换接料升降", push_z, _PUSH_Z_LO, _PUSH_Z_HI,
                "这个数会直接交给接料升降轴，超出后电机会被软限位拦住。",
            )
    return None


def _check_solid(kwargs: Dict[str, Any]) -> Optional[str]:
    if _num(kwargs.get("cmd_type")) != 11:
        return None
    z = _num(kwargs.get("material_z_pos"))
    if z is None:
        return None
    if z < _SOLID_Z_LO or z > _SOLID_Z_HI:
        return _stop(
            "固体加样下料高度", z, _SOLID_Z_LO, _SOLID_Z_HI,
            "高度按步数算，0 和负数、以及超过 300000 步，PLC 都会当成非法目标停掉。",
        )
    return None


def travel_fault(device_id: str, method: Optional[str], kwargs: Optional[Dict[str, Any]]) -> Optional[str]:
    """超限时返回一句人话。没超限、或这台设备没有启用的行程，返回 None。"""
    kw = kwargs or {}
    dev = str(device_id or "")
    if dev == "gn_robotic_arm" and method in ("pick", "place", "move_to_station", "transfer"):
        return _check_arm(kw)
    if dev == "gn_quick_carrier_exchange":
        return _check_quick(kw)
    if dev == "gn_solid_weighing":
        return _check_solid(kw)
    return None
