# -*- coding: utf-8 -*-
"""智能化化学实验室（Intelligent Chemistry Laboratory / IChemLab）

独立运行工作流编辑器与数据日志。
启动：python main.py
页面：http://127.0.0.1:8010/workflow_editor.html
      http://127.0.0.1:8010/datalog.html
"""
import os
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app.routes import router

app = FastAPI(
    title="智能化化学实验室",
    description="Intelligent Chemistry Laboratory (IChemLab)：工作流编辑器与数据日志",
    version="1.0.0",
)


@app.middleware("http")
async def _no_cache_static(request, call_next):
    resp = await call_next(request)
    p = request.url.path
    if p.startswith(("/assets/", "/static/", "/workflow_editor.html", "/datalog.html", "/")):
        resp.headers.update({
            "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
            "Pragma": "no-cache",
            "Expires": "0",
        })
        if "etag" in resp.headers:
            del resp.headers["etag"]
    return resp


STATIC_DIR = os.path.join(os.path.dirname(__file__), "static")
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
app.mount("/assets", StaticFiles(directory=os.path.join(STATIC_DIR, "assets")), name="assets")
app.include_router(router)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8010, reload=False)
