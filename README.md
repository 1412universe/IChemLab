# 智能化化学实验室（IChemLab）

Intelligent Chemistry Laboratory。独立运行的化学实验工作流编辑器，以及对应的运行数据日志。

页面地址和接口与原系统一致，之后可以直接接回去，仍是这两个页面。

## 工作流编辑器

编排 510 工站的实验步骤：从节点库拖入设备动作，按阅读顺序连成执行线，折叠同设备步骤，插入和修改模版。

- 保存、打开、导入、导出工作流（JSON）
- 校验后按仿真档试运行，可暂停、继续、取消
- 仿真空间按两行摆放 510 设备；有模型的用真实外观，离心机和系统总控仍是方块
- 真机调试走同一套运行接口，默认不驱动硬件

打开：<http://127.0.0.1:8010/workflow_editor.html>

## 数据日志

每次工作流运行记成一行，按工作流分成表，可在页面查看并下载 xlsx。

打开：<http://127.0.0.1:8010/datalog.html>

## 启动

```bash
cd wm_backend
pip install -r ../requirements.txt
python main.py
```

服务在 <http://127.0.0.1:8010> 。

## 接口

路径保持不变，便于接回原界面。

| 用途 | 路径 |
| --- | --- |
| 工作流列表 / 打开 / 保存 | `/api/workflow-list` `/api/workflow-open` `/api/workflow-save` |
| 模版 | `/api/workflow-templates` |
| 校验、试运行、暂停与取消 | `/api/workflow-plan` `/api/workflow-run` |
| 运行记录 | `/api/datalog` |
| 510 设备状态与台面 | `/api/gn-adapter/status` `/api/gn-adapter/prcxi-deck` |
