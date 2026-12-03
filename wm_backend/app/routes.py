# -*- coding: utf-8 -*-
"""智能化化学实验室（IChemLab）

只提供工作流编辑器与数据日志。接口路径与原项目一致，之后可以按同样的两个页面接回去。
"""
import json
import logging
import os
import time

from fastapi import APIRouter
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from pydantic import BaseModel

logger = logging.getLogger("ichem.lab")
router = APIRouter()
STATIC_DIR = os.path.join(os.path.dirname(__file__), "..", "static")


class WorkflowAgentReq(BaseModel):
    message: str
    history: list[dict] | None = None
    workflow: dict | None = None
    model: str | None = None
    base_url: str | None = None
    api_key: str | None = None


class WorkflowValidateReq(BaseModel):
    workflow: dict


class WorkflowReq(BaseModel):
    cond: dict
    reaction: str = "CH4"


class WorkflowResp(BaseModel):
    ok: bool
    workflow: dict | None = None
    node_count: int = 0
    edge_count: int = 0
    summary: str = ""
    error: str = ""


@router.get("/api/health")
def health():
    return {"ok": True, "app": "IChemLab", "name": "智能化化学实验室"}


@router.get("/api/robot/state")
def robot_state():
    """控制器六个关节角（弧度）和地轨 Robot_XPosFB。只读。"""
    from . import robot_state as feed
    return feed.snapshot()


@router.get("/")
def root_page():
    return FileResponse(os.path.join(STATIC_DIR, "workflow_editor.html"))


@router.get("/workflow_editor")
@router.get("/workflow_editor.html")
def workflow_editor_html():
    return FileResponse(os.path.join(STATIC_DIR, "workflow_editor.html"))


@router.post("/api/generate-workflow")
def generate_workflow_endpoint(req: WorkflowReq):
    """调用 unilab-workflow-builder skill 的 prcxi_factory.py 生成合规工作流 JSON。
    前端不再自维护 planner，全部交给后端 skill 实现，保证工艺规则固化、唯一数据源。"""
    from . import unilab_generator as ug
    try:
        cond = dict(req.cond or {})
        cond.setdefault('reaction', req.reaction)
        wf = ug.generate_workflow(cond)
        nodes = wf['data']['nodes']
        edges = wf['data']['edges']
        # 统计
        pick = sum(1 for n in nodes if n['name'] == 'pick')
        place = sum(1 for n in nodes if n['name'] == 'place')
        solid_n = sum(1 for n in nodes if n['device_name'] == 'gn_solid_weighing' and (n['param'] or {}).get('cmd_type') == 11)
        titration_n = sum(1 for n in nodes if n['name'] == 'titration_liquid')
        summary = '节点=%d 边=%d pick=%d place=%d 固体加料=%d 滴注=%d pick↔place配对=%s' % (
            len(nodes), len(edges), pick, place, solid_n, titration_n,
            'YES' if pick == place and pick > 0 else 'NO')
        return WorkflowResp(ok=True, workflow=wf, node_count=len(nodes),
                            edge_count=len(edges), summary=summary)
    except Exception as e:
        logger.exception("generate_workflow failed")
        return WorkflowResp(ok=False, error=str(e))


@router.get("/api/workflow-agent/skill")
def workflow_agent_skill_info():
    """确认 unilab-workflow-builder skill 是否挂载。"""
    from . import workflow_agent as wa
    root = wa.skill_root()
    return {
        "ok": bool(root),
        "skill": str(root) if root else None,
        "name": "unilab-workflow-builder",
        "has_validate": bool(root and (root / "scripts" / "validate_workflow.py").is_file()),
        "has_factory": bool(root and (root / "scripts" / "prcxi_factory.py").is_file()),
    }


@router.post("/api/workflow-agent")
def workflow_agent_endpoint(req: WorkflowAgentReq):
    """工作流编辑器 Agent：加载 skill，批量生成/修改当前工作流。"""
    from . import workflow_agent as wa
    msg = (req.message or "").strip()
    if not msg:
        return JSONResponse(status_code=400, content={"ok": False, "error": "消息为空"})
    try:
        out = wa.run_agent(
            msg,
            history=req.history,
            workflow=req.workflow,
            model=req.model,
            base_url=req.base_url,
            api_key=req.api_key,
        )
        return out
    except Exception as e:
        logger.exception("workflow_agent failed")
        return JSONResponse(status_code=500, content={"ok": False, "error": str(e)[:400]})


@router.post("/api/workflow-validate")
def workflow_validate_endpoint(req: WorkflowValidateReq):
    """用 unilab-workflow-builder skill 校验器验收。"""
    from . import workflow_agent as wa
    if not req.workflow:
        return {"ok": False, "problems": ["缺少 workflow"], "summary": ""}
    return wa.validate_workflow_doc(req.workflow)


@router.get("/datalog")
@router.get("/datalog.html")
def datalog_html():
    """工作流运行日志：按工作流查看每次运行，并下载 xlsx。"""
    return FileResponse(os.path.join(STATIC_DIR, "datalog.html"))


# ------------------------------------------------------------
# 工作流编辑器：保存 / 列表 / 打开（用户手工编排的工作流）
# ------------------------------------------------------------
WORKFLOW_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "workflows")
os.makedirs(WORKFLOW_DIR, exist_ok=True)


def _safe_wf_name(name: str) -> str:
    """文件名白名单：仅中文/字母/数字/下划线/中划线/点，防路径穿越。"""
    import re as _re
    name = _re.sub(r"[^\w\u4e00-\u9fff.\- ]", "", name).strip()
    return name[:80] or "untitled"


@router.get("/api/workflow-list")
def workflow_list():
    """列出用户已保存的工作流（workflows/*.json），返回名称/大小/修改时间。"""
    items = []
    for f in sorted(os.listdir(WORKFLOW_DIR)):
        if not f.endswith(".json"):
            continue
        p = os.path.join(WORKFLOW_DIR, f)
        try:
            st = os.stat(p)
            items.append({"name": f[:-5], "size": st.st_size,
                          "mtime": int(st.st_mtime)})
        except OSError:
            continue
    return {"ok": True, "workflows": items}


@router.get("/api/workflow-open")
def workflow_open(name: str = ""):
    """读取已保存工作流。"""
    fn = _safe_wf_name(name) + ".json"
    p = os.path.join(WORKFLOW_DIR, fn)
    if not os.path.isfile(p):
        return {"ok": False, "error": "工作流不存在: %s" % name}
    try:
        with open(p, encoding="utf-8") as f:
            data = json.load(f)
        return {"ok": True, "name": name, "workflow": data}
    except Exception as e:
        return {"ok": False, "error": "读取失败: %s" % e}


@router.post("/api/workflow-save")
def workflow_save(req: dict):
    """保存工作流：body {name:str, workflow:dict} → workflows/{name}.json"""
    name = _safe_wf_name(str(req.get("name") or "untitled"))
    wf = req.get("workflow")
    if not isinstance(wf, dict):
        return {"ok": False, "error": "workflow 必须是 JSON 对象"}
    try:
        p = os.path.join(WORKFLOW_DIR, name + ".json")
        with open(p, "w", encoding="utf-8") as f:
            json.dump(wf, f, ensure_ascii=False, indent=2)
        _upsert_template(wf)
        return {"ok": True, "name": name, "path": p}
    except Exception as e:
        return {"ok": False, "error": "保存失败: %s" % e}


# 模版：插入到其它工作流里的是引用。内容只存一份，改这里，所有引用处展开时都是新的。
TPL_DIR = os.path.join(WORKFLOW_DIR, "templates")
os.makedirs(TPL_DIR, exist_ok=True)


def _tpl_id(wf_or_id) -> str:
    import re as _re
    if isinstance(wf_or_id, dict):
        raw = str(((wf_or_id.get("data") or {}).get("workflow_uuid")) or "")
    else:
        raw = str(wf_or_id or "")
    tid = _re.sub(r"[^0-9A-Za-z\-]", "", raw)[:80]
    return tid


def _read_json(path: str):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def _tpl_summary(wf: dict, mtime: int, source: str) -> dict:
    data = wf.get("data") or {}
    nodes = data.get("nodes") or []
    embeds = data.get("embeds") or []
    return {
        "id": _tpl_id(wf),
        "name": wf.get("name") or data.get("workflow_name") or "未命名工作流",
        "nodes": len(nodes),
        "embeds": len(embeds),
        "mtime": mtime,
        "source": source,
        "as_template": bool(data.get("as_template")),
    }


def _upsert_template(wf: dict) -> str:
    tid = _tpl_id(wf)
    if not tid or not isinstance(wf, dict):
        return ""
    data = wf.setdefault("data", {})
    data["workflow_uuid"] = tid
    path = os.path.join(TPL_DIR, tid + ".json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(wf, f, ensure_ascii=False, indent=2)
    return tid


@router.get("/api/workflow-templates")
def workflow_templates():
    """可插入的模版：templates/ 优先，再并进已保存工作流里带 workflow_uuid 的。"""
    found = {}
    if os.path.isdir(TPL_DIR):
        for fn in os.listdir(TPL_DIR):
            if not fn.endswith(".json"):
                continue
            path = os.path.join(TPL_DIR, fn)
            try:
                wf = _read_json(path)
                tid = _tpl_id(wf) or fn[:-5]
                if not tid:
                    continue
                found[tid] = _tpl_summary(wf, int(os.stat(path).st_mtime), "template")
            except (OSError, ValueError, json.JSONDecodeError):
                continue
    for fn in os.listdir(WORKFLOW_DIR):
        if not fn.endswith(".json"):
            continue
        path = os.path.join(WORKFLOW_DIR, fn)
        try:
            wf = _read_json(path)
        except (OSError, ValueError, json.JSONDecodeError):
            continue
        tid = _tpl_id(wf)
        if not tid or tid in found:
            continue
        found[tid] = _tpl_summary(wf, int(os.stat(path).st_mtime), "saved")
    items = sorted(found.values(), key=lambda x: x.get("mtime") or 0, reverse=True)
    return {"ok": True, "templates": items}


@router.get("/api/workflow-templates/{tid}")
def workflow_template_get(tid: str):
    tid = _tpl_id(tid)
    if not tid:
        return {"ok": False, "error": "模版 id 无效"}
    path = os.path.join(TPL_DIR, tid + ".json")
    if not os.path.isfile(path):
        for fn in os.listdir(WORKFLOW_DIR):
            if not fn.endswith(".json"):
                continue
            p = os.path.join(WORKFLOW_DIR, fn)
            try:
                wf = _read_json(p)
            except (OSError, ValueError, json.JSONDecodeError):
                continue
            if _tpl_id(wf) == tid:
                return {"ok": True, "id": tid, "workflow": wf}
        return {"ok": False, "error": "模版不存在"}
    try:
        return {"ok": True, "id": tid, "workflow": _read_json(path)}
    except Exception as e:
        return {"ok": False, "error": "读取失败: %s" % e}


@router.put("/api/workflow-templates/{tid}")
def workflow_template_put(tid: str, req: dict):
    """写入模版正文。所有插入了这份模版的工作流下次展开都会用到这份内容。"""
    tid = _tpl_id(tid)
    wf = req.get("workflow") if isinstance(req, dict) else None
    if not tid or not isinstance(wf, dict):
        return {"ok": False, "error": "模版内容无效"}
    wf = json.loads(json.dumps(wf))
    wf.setdefault("data", {})["workflow_uuid"] = tid
    try:
        _upsert_template(wf)
        return {"ok": True, "id": tid}
    except Exception as e:
        return {"ok": False, "error": "保存模版失败: %s" % e}


def _drop_embed(wf: dict, tid: str) -> bool:
    """从一份工作流里拿掉对 tid 的插入。返回是否改过。"""
    data = wf.get("data") if isinstance(wf, dict) else None
    if not isinstance(data, dict):
        return False
    embeds = data.get("embeds") or []
    if not isinstance(embeds, list):
        return False
    kept = [e for e in embeds if not (isinstance(e, dict) and e.get("template_id") == tid)]
    if len(kept) == len(embeds):
        return False
    data["embeds"] = kept
    return True


@router.delete("/api/workflow-templates/{tid}")
def workflow_template_delete(tid: str):
    """从列表删除一份工作流，并拿掉其它工作流里对它的插入。"""
    tid = _tpl_id(tid)
    if not tid:
        return {"ok": False, "error": "模版 id 无效"}
    removed = 0
    path = os.path.join(TPL_DIR, tid + ".json")
    if os.path.isfile(path):
        os.remove(path)
        removed += 1
    for folder in (WORKFLOW_DIR, TPL_DIR):
        if not os.path.isdir(folder):
            continue
        for fn in list(os.listdir(folder)):
            if not fn.endswith(".json"):
                continue
            p = os.path.join(folder, fn)
            if not os.path.isfile(p):
                continue
            try:
                wf = _read_json(p)
            except (OSError, ValueError, json.JSONDecodeError):
                continue
            if _tpl_id(wf) == tid:
                try:
                    os.remove(p)
                    removed += 1
                except OSError:
                    pass
                continue
            if _drop_embed(wf, tid):
                try:
                    with open(p, "w", encoding="utf-8") as f:
                        json.dump(wf, f, ensure_ascii=False, indent=2)
                except OSError:
                    pass
    return {"ok": True, "id": tid, "removed": removed}


# ============================================================
# 工作流运行（并行调度）：dry-run 立即可跑，real 走 CWM-Lab 适配器接口
#   - 依赖推进 / 设备资源锁 / 并发下发 均在 app/workflow_runtime.py 内实现，
#     语义对齐 CWM-Lab：scheduler/dag_state.py（入度表 + 级联放出）与
#     workflow/resource_lock_key.py（device / named_resource 锁键）。
#   - mode="dry"  : DryRunDispatcher 按估算耗时压缩播放（默认 60×）
#   - mode="real" : UniLabOSDispatcher，接口已就位，需接线 ROS2 / HTTP 后可用
# ============================================================
from . import workflow_runtime as wfr


def _prep_workflow(wf) -> dict:
    """给节点补中文动作名（_label），供耗时估算与事件文案使用。"""
    if not isinstance(wf, dict):
        return {}
    try:
        return wfr.annotate_labels(wf)
    except Exception as e:                       # 节点库缺失不应阻塞运行
        logger.warning("annotate_labels 失败：%s", e)
        return wf


@router.post("/api/workflow-plan")
def workflow_plan(req: dict):
    """执行前预检：环检测 + 资源锁冲突计划 + 耗时估算（不下发任何任务）。

    前端「✅ 校验」按钮会带 workflow 调本接口，拿到与服务端一致的结论，
    避免前后端两套校验口径。body: {workflow:dict}
    """
    wf = _prep_workflow((req or {}).get("workflow") or {})
    data = wf.get("data") or {}
    nodes_all = data.get("nodes") or []
    nodes_live = [n for n in nodes_all if not n.get("disabled")]

    cycle: list = []
    try:
        probe = wfr.WorkflowRun(wf, mode="dry", speed=1e9)
        plan = probe.resource_plan()
        est = [{"uuid": u, "label": probe._name(u),
                "device": probe.nodes[u].get("device_name") or "",
                "est": round(wfr.estimate_duration(probe.nodes[u]), 2),
                "locks": sorted(probe.lock_keys.get(u, set()))}
               for u in probe.order]
        # 同设备串行总时长（乐观：该设备节点全串行）
        by_dev: dict = {}
        for e in est:
            by_dev.setdefault(e["device"], 0.0)
            by_dev[e["device"]] = round(by_dev[e["device"]] + e["est"], 2)
        return {
            "ok": True, "mode": "dry", "cycle": [],
            "resource_plan": plan, "nodes": est,
            "device_serial_duration": by_dev,
            "sum_duration": round(sum(e["est"] for e in est), 2),
            "count": len(nodes_live), "skipped": len(nodes_all) - len(nodes_live),
        }
    except wfr.WorkflowCycleError as e:
        return {"ok": False, "error": str(e), "cycle": getattr(e, "cycle", [])}
    except Exception as e:
        logger.exception("workflow-plan 失败")
        return {"ok": False, "error": "%s: %s" % (type(e).__name__, e)}


@router.post("/api/workflow-run")
def workflow_run(req: dict):
    """启动一次运行。body:

        {workflow: dict,
         mode: "dry" | "real",
         speed: number,                        # dry 档的时间加速倍率
         action_mode: "simulate" | "real",     # real 档的驱动动作档（默认 simulate）
         allow_real: bool,                     # 真实硬件总闸（默认取 GN_ALLOW_REAL）
         opcua_url: str}                       # 覆盖 GN_OPCUA_URL

    dry（默认）：按估算耗时压缩播放，用于验证并行结构与设备占用。
    real       ：走 UniLabOSDispatcher → CWM-Lab 的 GN 驱动。
                 **默认 action_mode=simulate**：驱动代码全跑，但不打开 OPC 会话，
                 用来验证「节点 → 驱动动作」的接线；要真动硬件必须再传
                 `action_mode:"real"` 且 `allow_real:true`（或环境变量 GN_ALLOW_REAL=1）。
    """
    req = req or {}
    mode = str(req.get("mode") or "dry").lower()
    if mode not in ("dry", "real"):
        return {"ok": False, "error": "mode 只能是 dry 或 real"}
    wf = _prep_workflow(req.get("workflow") or {})
    if not ((wf.get("data") or {}).get("nodes")):
        return {"ok": False, "error": "工作流为空：data.nodes 缺失或为空"}
    try:
        speed = float(req.get("speed") or 60.0)
    except (TypeError, ValueError):
        speed = 60.0
    speed = max(1.0, min(2000.0, speed))

    real_opts: dict = {}
    if mode == "real":
        am = str(req.get("action_mode") or "simulate").lower()
        if am not in ("simulate", "real"):
            return {"ok": False, "error": "action_mode 只能是 simulate 或 real"}
        # 真机档先做「配置可行性」检查，把错误在启动前就摆明，避免跑出一堆无意义的失败节点
        try:
            from .gn_adapter import config as gn_cfg
            from .gn_adapter import load as _gn_load
            cat = _gn_load()
        except Exception as e:
            return {"ok": False, "error": "GN 驱动装载失败：%s: %s" % (type(e).__name__, e)}
        if not cat.classes:
            return {"ok": False, "error": "GN 驱动目录一个驱动都没装载成功",
                    "load_errors": cat.errors}
        allow_real = req.get("allow_real")
        if allow_real is None:
            allow_real = gn_cfg.allow_real()
        if am == "real" and not allow_real:
            return {
                "ok": False,
                "error": ("真实硬件总闸未打开：action_mode=real 会驱动 510 硬件，"
                          "需要显式传 allow_real=true 或设置环境变量 GN_ALLOW_REAL=1。"
                          "要验证接线但不动硬件，请用 action_mode=simulate（默认）。"),
                "hint": {"action_mode": "simulate", "allow_real": False},
            }
        real_opts = {
            "action_mode": am,
            "allow_real": bool(allow_real),
            "url": str(req.get("opcua_url") or "").strip(),
        }

    try:
        run = wfr.REGISTRY.create(wf, mode=mode, speed=speed, real_opts=real_opts)
        run.start()
        out = {"ok": True, "run_id": run.run_id, "mode": run.mode,
               "dispatcher": run.dispatcher.name, "count": len(run.order)}
        if mode == "real":
            out["action_mode"] = real_opts.get("action_mode")
            out["hardware"] = real_opts.get("action_mode") == "real"
            out["opcua_url"] = real_opts.get("url") or "（默认 GN_OPCUA_URL）"
        return out
    except wfr.WorkflowCycleError as e:
        return {"ok": False, "error": str(e), "cycle": True}
    except Exception as e:
        logger.exception("workflow-run 启动失败")
        return {"ok": False, "error": "%s: %s" % (type(e).__name__, e)}


# ============================================================
# GN 510 后端适配器：诊断（只读，不驱动任何机构）
# ============================================================
@router.get("/api/gn-adapter/status")
def gn_adapter_status(device: str = ""):
    """适配器状态：配置快照 + 已装载驱动 + 逐设备动作清单。

    不连硬件即可回答「环境配好了没、哪些设备能跑、某设备有哪些可用动作」。
    """
    try:
        from .gn_adapter import config as gn_cfg
        from .gn_adapter import drivers as gn_drivers
        cat = gn_drivers.load()
    except Exception as e:
        return {"ok": False, "error": "%s: %s" % (type(e).__name__, e)}
    out = {"ok": True, "catalog": cat.status(),
           "device_specs": sorted(set(gn_drivers.DEVICE_SPECS) | set(gn_drivers.LOCAL_DEVICE_SPECS)),
           "config": gn_cfg.summary()}
    if device:
        try:
            out["actions"] = cat.actions(device)
        except Exception as e:
            out["actions_error"] = str(e)
    return out


@router.get("/api/gn-adapter/probe")
def gn_adapter_probe(device: str = "", action_mode: str = "simulate",
                     allow_real: bool = False, opcua_url: str = ""):
    """只读探针：验证 OPC 链路与整站就绪状态（`System_IsReady`）。

    `action_mode=simulate`（默认）时不会打开 OPC 会话，只回报「当前处于仿真档」。
    要看真机连通性，传 `action_mode=real`（读取是只读的，不会驱动机构）。
    """
    try:
        from .gn_adapter import get_station
        st = get_station(url=(opcua_url or None), action_mode=action_mode, allow_real=allow_real)
        return {"ok": True, "probe": st.probe(device or None)}
    except Exception as e:
        return {"ok": False, "error": "%s: %s" % (type(e).__name__, e)}


# ============================================================
# PRCXI 9320 deck 板位资源清单（只读，供编辑器 4×4 板位点选）
# ============================================================
@router.get("/api/gn-adapter/prcxi-deck")
def gn_adapter_prcxi_deck(process: str = "", action: str = "", refresh: bool = False):
    """PRCXI 9320 工作台 16 个物理板位的资源清单。

    - `process`: aus | autet | mof（台面工艺语义，默认 autet）
    - `action` : transfer_liquid / titration_liquid / move_plate 时额外给出角色定义
                 与逐板位可用性（source/target/tips 或 from/to）
    - `refresh=true`: 用现网真实工作流重算「板位→资源」实测证据（只读，不连硬件）

    板位几何源自驱动 `PRCXI9300Deck`（4 行 × 4 列 = 16 位，行主序 T1..T16）；
    资源实例取自真实工作流里 PRCXI 节点的 sources/targets/tip_racks。
    """
    try:
        from .gn_adapter import prcxi_deck as gn_deck
        out: dict = {}
        if refresh:
            out["refresh"] = gn_deck.refresh_from_workflows()
        out.update(gn_deck.snapshot(process=process or None, action=action or None))
        return out
    except Exception as e:
        return {"ok": False, "error": "%s: %s" % (type(e).__name__, e)}


# ============================================================
# GN 510 虚拟实时仿真（LIVE）：快照 / SSE 流 / 仿真指令注入
# ============================================================
@router.get("/api/gn-adapter/live")
def gn_adapter_live():
    """全站实时快照（仿真模型 + DMTP 镜像，不连硬件）。"""
    try:
        from .gn_adapter import live as gn_live
        return gn_live.snapshot()
    except Exception as e:
        return {"ok": False, "error": "%s: %s" % (type(e).__name__, e)}


@router.get("/api/gn-adapter/live/stream")
def gn_adapter_live_stream(interval: float = 1.0):
    """SSE 实时流：每 interval 秒推一次全站快照（前端 EventSource 订阅）。"""
    from fastapi.responses import StreamingResponse
    from .gn_adapter import live as gn_live
    interval = max(0.5, min(5.0, float(interval or 1.0)))
    return StreamingResponse(gn_live.event_stream(interval=interval),
                             media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache",
                                      "X-Accel-Buffering": "no"})


@router.get("/api/gn-adapter/live/trace")
def gn_adapter_live_trace(limit: int = 50):
    """最近实时事件轨迹（新→旧）。"""
    try:
        from .gn_adapter import live as gn_live
        return {"ok": True, "trace": gn_live.trace(limit=max(1, min(200, limit)))}
    except Exception as e:
        return {"ok": False, "error": "%s: %s" % (type(e).__name__, e)}


@router.post("/api/gn-adapter/live/cmd")
def gn_adapter_live_cmd(body: dict = None):
    """仿真指令注入（**仅仿真档**，让总览设备卡读数真实变化）。

    body: {card: "liquid" | "tube" | ... , action: str, param: {...}}
    真机动作必须走 /api/workflow-run 的三层闸 —— 本接口绝不越权。
    """
    try:
        from .gn_adapter import live as gn_live
        body = body or {}
        card = str(body.get("card") or "").strip()
        if not card:
            return {"ok": False, "error": "缺少 card（设备卡 key）"}
        return gn_live.inject_command(card, body)
    except Exception as e:
        return {"ok": False, "error": "%s: %s" % (type(e).__name__, e)}


@router.get("/api/workflow-runs")
def workflow_runs():
    """列出内存中的运行记录（新→旧）。"""
    items = []
    for rid in reversed(list(getattr(wfr.REGISTRY, "_order", []))):
        r = wfr.REGISTRY.get(rid)
        if not r:
            continue
        items.append({"run_id": r.run_id, "workflow_name": r.workflow_name,
                      "mode": r.mode, "finished": r.finished,
                      "elapsed": round((r.ended_at or time.time()) - (r.started_at or time.time()), 2),
                      "counts": r.summary().get("counts", {})})
    return {"ok": True, "runs": items}


@router.get("/api/datalog")
def datalog_list():
    """已落盘日志：按工作流汇总。xlsx 在 data/Datalog_Workflow。"""
    from .run_datalog import list_runs, list_workflows, DATALOG_DIR
    return {
        "ok": True,
        "dir": DATALOG_DIR,
        "workflows": list_workflows(),
        "runs": list_runs(),
    }


@router.get("/api/datalog/workflow/{workflow_name}")
def datalog_workflow(workflow_name: str):
    from .run_datalog import workflow_detail
    hit = workflow_detail(workflow_name)
    if not hit:
        return {"ok": False, "error": "没有这份工作流日志"}
    hit["ok"] = True
    return hit


@router.get("/api/datalog/workflow/{workflow_name}/xlsx")
def datalog_workflow_xlsx(workflow_name: str):
    from .run_datalog import workflow_xlsx_path
    path = workflow_xlsx_path(workflow_name)
    if not path:
        return {"ok": False, "error": "xlsx 不存在"}
    return FileResponse(
        path,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        filename=os.path.basename(path),
    )


@router.get("/api/datalog/{run_id}")
def datalog_detail(run_id: str):
    from .run_datalog import run_detail
    hit = run_detail(run_id)
    if not hit:
        return {"ok": False, "error": "没有这份运行日志"}
    hit["ok"] = True
    return hit


@router.get("/api/datalog/{run_id}/xlsx")
def datalog_xlsx(run_id: str):
    from .run_datalog import xlsx_path
    path = xlsx_path(run_id)
    if not path:
        return {"ok": False, "error": "xlsx 不存在"}
    return FileResponse(
        path,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        filename=os.path.basename(path),
    )


@router.get("/api/workflow-run/{run_id}")
def workflow_run_state(run_id: str):
    """取运行快照（节点状态 / 时序 / 占用锁 / 事件 / 汇总）。"""
    r = wfr.REGISTRY.get(run_id)
    if not r:
        return {"ok": False, "error": "运行不存在或已过期: %s" % run_id}
    snap = r.snapshot()
    snap["ok"] = True
    return snap


@router.post("/api/workflow-run/{run_id}/pause")
def workflow_run_pause(run_id: str):
    """停在当前正在执行的节点。未开始的节点保持不动，运行不结束。"""
    ok = wfr.REGISTRY.pause(run_id)
    return {"ok": bool(ok), "run_id": run_id, "paused": True} if ok else {
        "ok": False, "error": "运行不存在，或已经结束"}


@router.post("/api/workflow-run/{run_id}/resume")
def workflow_run_resume(run_id: str):
    """从暂停时正在执行的节点接着跑。"""
    ok = wfr.REGISTRY.resume(run_id)
    return {"ok": bool(ok), "run_id": run_id, "paused": False} if ok else {
        "ok": False, "error": "运行不存在，或当前没有暂停"}


@router.post("/api/workflow-run/{run_id}/cancel")
def workflow_run_cancel(run_id: str):
    """请求取消：运行中的节点不再级联放出后继，未开始节点标记为 canceled。"""
    ok = wfr.REGISTRY.cancel(run_id)
    return {"ok": bool(ok), "run_id": run_id} if ok else {"ok": False, "error": "运行不存在"}


@router.get("/api/workflow-run/{run_id}/resource-plan")
def workflow_run_resource_plan(run_id: str):
    """该运行涉及的设备/资源锁占用计划（谁和谁必须串行）。"""
    r = wfr.REGISTRY.get(run_id)
    if not r:
        return {"ok": False, "error": "运行不存在: %s" % run_id}
    return {"ok": True, "run_id": run_id, "plan": r.resource_plan()}


@router.get("/api/workflow-run/{run_id}/stream")
def workflow_run_stream(run_id: str, interval: float = 0.25):
    """SSE 事件流：前端据此实时给节点着色、画并行甘特、刷设备占用。

    事件类型：snapshot（增量快照） / done（运行结束，发完即关）。
    用同步生成器即可（Starlette 会放到线程池执行），无需 asyncio 队列。
    """
    r = wfr.REGISTRY.get(run_id)
    if not r:
        return JSONResponse({"ok": False, "error": "运行不存在: %s" % run_id}, status_code=404)

    step = max(0.08, min(2.0, float(interval or 0.25)))

    def _gen():
        last_len = -1
        last_states = None
        last_fb = None
        try:
            yield "event: hello\ndata: %s\n\n" % json.dumps(
                {"run_id": run_id, "mode": r.mode, "dispatcher": r.dispatcher.name,
                 "count": len(r.order)}, ensure_ascii=False)
            while True:
                snap = r.snapshot()
                states_key = json.dumps(snap["states"], sort_keys=True)
                fb_key = json.dumps(snap.get("lock_fb"), sort_keys=True)
                if (len(snap["events"]) != last_len or states_key != last_states
                        or fb_key != last_fb):
                    last_len = len(snap["events"])
                    last_states = states_key
                    last_fb = fb_key
                    yield "event: snapshot\ndata: %s\n\n" % json.dumps(snap, ensure_ascii=False)
                if r.finished:
                    yield "event: done\ndata: %s\n\n" % json.dumps(
                        {"run_id": run_id, "summary": r.summary()}, ensure_ascii=False)
                    break
                time.sleep(step)
        except GeneratorExit:                     # 前端断开
            return
        except Exception as e:                    # noqa: BLE001
            logger.warning("workflow-run stream 异常：%s", e)
            return

    return StreamingResponse(_gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache",
                                      "X-Accel-Buffering": "no",
                                      "Connection": "keep-alive"})

