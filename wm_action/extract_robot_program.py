"""从艾利特示教任务抽出可回放的关节路点。

读取 ``main_1.task``（以及 ``default.configuration`` 里的原点），
按子任务顺序写成 ``robot_program.json``。这里只有示教路点，
没有控制器当前关节角。
"""

from __future__ import annotations

import argparse
import json
import math
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXPORT_DIR = ROOT / "data" / "Datalog_Workflow" / "国纳机械臂示教器导出文件"
DEFAULT_TASK = EXPORT_DIR / "main_1.task"
DEFAULT_CONFIG = EXPORT_DIR / "default.configuration"
DEFAULT_OUT = ROOT / "data" / "Datalog_Workflow" / "robot_program.json"

MOVE_NAME = {
    "JOINT_MOVEMENT": "MoveJ",
    "LINEAR_MOVEMENT": "MoveL",
}


def _parse_joints(text: str | None) -> list[float] | None:
    if not text:
        return None
    parts = [part.strip() for part in text.split(",")]
    if len(parts) != 6:
        return None
    values: list[float] = []
    for part in parts:
        if part.lower() == "nan":
            return None
        value = float(part)
        if not math.isfinite(value):
            return None
        values.append(value)
    return values


def _parse_pose(element: ET.Element | None) -> dict[str, float] | None:
    if element is None:
        return None
    pose: dict[str, float] = {}
    for key, attr in (("x", "X"), ("y", "Y"), ("z", "Z"), ("rx", "RX"), ("ry", "RY"), ("rz", "RZ")):
        raw = element.get(attr)
        if raw is None:
            return None
        pose[key] = float(raw)
    return pose


def _metric(element: ET.Element | None, tag: str) -> float | None:
    if element is None:
        return None
    child = element.find(tag)
    if child is None or child.get("value") is None:
        return None
    return float(child.get("value"))


def _load_home(config_path: Path) -> dict:
    root = ET.parse(config_path).getroot()
    manager = root.find("HomesManager")
    if manager is None:
        raise ValueError(f"{config_path} 里没有 HomesManager")
    active = manager.get("Active")
    chosen = None
    for home in manager:
        if home.get("uuid") == active:
            chosen = home
            break
    if chosen is None:
        raise ValueError(f"{config_path} 里没有当前原点 {active}")
    position = chosen.find("position")
    joints = _parse_joints(position.get("value") if position is not None else None)
    if joints is None:
        raise ValueError(f"原点 {chosen.get('name')} 没有六个关节角")
    return {"name": chosen.get("name") or "原点", "joints": joints}


def _point_record(node: ET.Element, move: ET.Element | None) -> dict | None:
    internal = node.find("internalPosition")
    if internal is None:
        return None
    joint_node = internal.find("jointPositions")
    joints = _parse_joints(None if joint_node is None else joint_node.get("joints"))
    if joints is None:
        return None
    flange_node = internal.find("flangePose")
    tool_node = internal.find("toolPose")
    flange = _parse_pose(flange_node)
    if flange is None:
        flange = _parse_pose(tool_node)
    movement_type = move.get("movementType") if move is not None else None
    record = {
        "name": node.get("name") or "",
        "move": MOVE_NAME.get(movement_type, movement_type),
        "joints": joints,
        "flange_pose_mm_rad": flange,
        "joint_speed_rad_s": _metric(node, "jointSpeed") or _metric(move, "jointSpeed"),
        "joint_acceleration_rad_s2": _metric(node, "jointAcceleration") or _metric(move, "jointAcceleration"),
        "cartesian_speed_m_s": _metric(node, "cartesianSpeed") or _metric(move, "cartesianSpeed"),
        "cartesian_acceleration_m_s2": _metric(node, "cartesianAcceleration") or _metric(move, "cartesianAcceleration"),
    }
    describe = (move.get("describe") or "").strip() if move is not None else ""
    if describe:
        record["describe"] = describe
    return record


def _home_record(node: ET.Element, move: ET.Element | None, home: dict) -> dict:
    movement_type = move.get("movementType") if move is not None else "JOINT_MOVEMENT"
    return {
        "name": node.get("typeName") or home["name"],
        "move": MOVE_NAME.get(movement_type, movement_type),
        "joints": home["joints"],
        "flange_pose_mm_rad": None,
        "joint_speed_rad_s": _metric(node, "jointSpeed") or _metric(move, "jointSpeed"),
        "joint_acceleration_rad_s2": _metric(node, "jointAcceleration") or _metric(move, "jointAcceleration"),
        "cartesian_speed_m_s": None,
        "cartesian_acceleration_m_s2": None,
        "describe": "activated_home",
    }


def extract(task_path: Path, config_path: Path) -> dict:
    root = ET.parse(task_path).getroot()
    home = _load_home(config_path)
    programs: list[dict] = []
    skipped = 0

    def bucket(name: str) -> dict:
        for program in programs:
            if program["name"] == name:
                return program
        program = {"name": name, "waypoints": [], "taught_points": []}
        programs.append(program)
        return program

    def walk(element: ET.Element, move: ET.Element | None, program_name: str) -> None:
        nonlocal skipped
        if element.tag == "subTask":
            program_name = element.get("name") or "未命名子任务"
            bucket(program_name)
            move = None
        elif element.tag == "MoveNode":
            move = element
        elif element.tag == "HomeNode":
            bucket(program_name)["waypoints"].append(_home_record(element, move, home))
        elif element.tag in ("WaypointNode", "waypointReference"):
            record = _point_record(element, move if element.tag == "WaypointNode" else None)
            if record is None:
                skipped += 1
            else:
                key = "waypoints" if element.tag == "WaypointNode" and move is not None else "taught_points"
                if element.tag == "waypointReference":
                    record["move"] = None
                bucket(program_name)[key].append(record)
        for child in list(element):
            walk(child, move, program_name)

    walk(root, None, "主任务")
    for program in programs:
        for key in ("waypoints", "taught_points"):
            for index, record in enumerate(program[key]):
                record["index"] = index
    programs = [program for program in programs if program["waypoints"] or program["taught_points"]]
    return {
        "robot_type": root.get("robotType"),
        "robot_sn": root.get("robotSN"),
        "task_name": root.get("name"),
        "saved_time": root.get("savedTime"),
        "source_task": task_path.name,
        "units": {
            "joints": "rad",
            "flange_pose_xyz": "mm",
            "flange_pose_rpy": "rad",
        },
        "note": "示教路点。实时六轴角走控制器 FB1 的 30004，订阅 actual_joint_positions。192.168.6.6 是 PLC。",
        "home": home,
        "skipped_untaught": skipped,
        "programs": programs,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="从艾利特示教任务抽出关节路点")
    parser.add_argument("--task", type=Path, default=DEFAULT_TASK)
    parser.add_argument("--config", type=Path, default=DEFAULT_CONFIG)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    args = parser.parse_args()
    program = extract(args.task, args.config)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(program, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    waypoint_count = sum(len(item["waypoints"]) for item in program["programs"])
    point_count = sum(len(item["taught_points"]) for item in program["programs"])
    print(f"wrote {args.out}")
    print(f"programs={len(program['programs'])} waypoints={waypoint_count} taught_points={point_count} skipped={program['skipped_untaught']}")
    for item in program["programs"]:
        print(f"  {item['name']}: waypoints={len(item['waypoints'])} taught_points={len(item['taught_points'])}")


if __name__ == "__main__":
    main()
