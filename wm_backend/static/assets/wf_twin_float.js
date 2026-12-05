/* ============================================================================
 * wf_twin_float.js — 工作流运行期「510 仿真空间」
 * 嵌入与总览-510 相同的 World3D（真实设备模型），非方块示意。
 * ========================================================================== */
(function () {
  'use strict';

  var ROOT_ID = 'wf-twin-float';
  var POS_KEY = 'cwm_wf_twin_pos';

  // 与 index.html / app.js 一致的 510 GN 设备（含布局坐标与 type，供 World3D builder）
  // 坐标这里只作兜底。前排只放六轴机械臂，后排按下面顺序从左到右放其余设备。
  // 后排：常规烘箱 → 锁紧 → 快换 → 离心机 → 真空烘箱 → 9320 → 离心管移液 → 堆栈 → 固体加样 → 系统总控
  var LINE_ORDER = ['oven', 'lock', 'quick', 'centrifuge', 'vacuum', 'liquid', 'tube', 'stack', 'solid', 'robot', 'system'];
  var TWIN_DEVICES = [
    { key: 'system', name: '系统总控', x: 0.015, y: 0.04, w: 0.1365, h: 0.1394, color: '#0f766e', type: 'system', zone: 'ctrl' },
    { key: 'stack', name: '旋转堆栈·耗材仓', x: 0.205, y: 0.04, w: 0.1365, h: 0.1394, color: '#64748b', type: 'stack', zone: 'ctrl' },
    { key: 'liquid', name: '9320 液体处理模块', x: 0.395, y: 0.04, w: 0.1365, h: 0.1394, color: '#38bdf8', type: 'liquid', zone: 'syn' },
    { key: 'robot', name: '六轴机械臂', x: 0.585, y: 0.04, w: 0.1365, h: 0.1394, color: '#a855f7', type: 'robot', zone: 'exec' },
    { key: 'solid', name: '粉末加样仪', x: 0.775, y: 0.04, w: 0.1365, h: 0.1394, color: '#3b82f6', type: 'balance', zone: 'syn' },
    { key: 'tube', name: '离心管液体处理系统', x: 0.015, y: 0.27, w: 0.1365, h: 0.1394, color: '#06b6d4', type: 'tube', zone: 'syn' },
    { key: 'quick', name: '快速载具更换模块', x: 0.205, y: 0.27, w: 0.1365, h: 0.1394, color: '#f97316', type: 'quick', zone: 'sep' },
    { key: 'centrifuge', name: '自动定位离心机', x: 0.395, y: 0.27, w: 0.1365, h: 0.1394, color: '#14b8a6', type: 'centri', zone: 'sep' },
    { key: 'lock', name: '锁紧机构', x: 0.585, y: 0.27, w: 0.1365, h: 0.1394, color: '#dc2626', type: 'lock', zone: 'sep' },
    { key: 'oven', name: '常规烘箱', x: 0.775, y: 0.27, w: 0.1365, h: 0.1394, color: '#d97706', type: 'furnace', zone: 'dry' },
    { key: 'vacuum', name: '真空烘箱', x: 0.015, y: 0.50, w: 0.1365, h: 0.1394, color: '#7c3aed', type: 'voven', zone: 'dry' }
  ];

  var ALIAS = {
    gn_system: 'system',
    gn_rotary_stack: 'stack', gn_stack: 'stack',
    gn_liquid: 'liquid', PRCXI: 'liquid',
    gn_solid_weighing: 'solid', gn_solid: 'solid',
    gn_centrifuge_tube_liquid_handling: 'tube', gn_tube: 'tube',
    gn_quick_carrier_exchange: 'quick', gn_quick: 'quick',
    gn_centrifuge: 'centrifuge',
    gn_locking_mechanism: 'lock', gn_lock: 'lock',
    gn_standard_oven: 'oven', gn_oven: 'oven',
    gn_vacuum_oven: 'vacuum', gn_vacuum: 'vacuum',
    gn_robotic_arm: 'robot', gn_robot: 'robot',
    system: 'system', stack: 'stack', liquid: 'liquid', solid: 'solid',
    tube: 'tube', quick: 'quick', centrifuge: 'centrifuge', lock: 'lock',
    oven: 'oven', vacuum: 'vacuum', robot: 'robot'
  };

  var el = null;
  var stageEl = null;
  var statusEl = null;
  var tipEl = null;
  var visible = false;
  var expanded = false;
  var dragging = false;
  var dragOff = { x: 0, y: 0 };
  var world = null;
  var worldReady = false;
  var bootPromise = null;
  var activeKey = null;
  var lastByKey = {};
  var glowMats = {};
  var fakeChar = { nx: 0.5, ny: 0.3, x: 0, y: 0, hold: false };

  function resolveKey(deviceName) {
    if (!deviceName) return null;
    var d = String(deviceName);
    if (ALIAS[d]) return ALIAS[d];
    if (d.indexOf('stack') >= 0) return 'stack';
    if (d.indexOf('robot') >= 0) return 'robot';
    if (d.indexOf('solid') >= 0) return 'solid';
    if (d.indexOf('tube') >= 0) return 'tube';
    if (d.indexOf('quick') >= 0) return 'quick';
    if (d.indexOf('centrifuge') >= 0 && d.indexOf('tube') < 0) return 'centrifuge';
    if (d.indexOf('lock') >= 0) return 'lock';
    if (d.indexOf('vacuum') >= 0) return 'vacuum';
    if (d.indexOf('oven') >= 0) return 'oven';
    if (d.indexOf('liquid') >= 0 || d === 'PRCXI') return 'liquid';
    if (d.indexOf('system') >= 0) return 'system';
    return null;
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var exist = document.querySelector('script[src="' + src + '"]');
      if (exist) {
        if (src.indexOf('three.min') >= 0 && window.THREE) return resolve();
        if (src.indexOf('OrbitControls') >= 0 && window.THREE && THREE.OrbitControls) return resolve();
        if (src.indexOf('CSS2DRenderer') >= 0 && window.THREE && THREE.CSS2DRenderer) return resolve();
        if (src.indexOf('world3d') >= 0 && window.World3D) return resolve();
        exist.addEventListener('load', function () { resolve(); });
        exist.addEventListener('error', function () { reject(new Error('load ' + src)); });
        return;
      }
      var s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('load ' + src)); };
      document.head.appendChild(s);
    });
  }

  function ensureLibs() {
    if (bootPromise) return bootPromise;
    bootPromise = (async function () {
      if (!window.THREE) {
        await loadScript('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js');
      }
      if (!THREE.OrbitControls) {
        await loadScript('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js');
      }
      if (!THREE.CSS2DRenderer) {
        await loadScript('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/renderers/CSS2DRenderer.js');
      }
      if (!window.World3D) {
        await loadScript('assets/world3d.js?v=20261205b');
      }
      if (!THREE.GLTFLoader) {
        await loadScript('assets/vendor/GLTFLoader.js');
      }
      if (!THREE.DRACOLoader) {
        await loadScript('assets/vendor/DRACOLoader.js');
      }
    })();
    return bootPromise;
  }

  function ensureDom() {
    if (el) return el;
    el = document.createElement('div');
    el.id = ROOT_ID;
    el.className = 'wf-twin';
    el.innerHTML =
      '<div class="wft-head" data-drag="1">' +
      '  <span class="wft-title">510 仿真空间</span>' +
      '  <span class="wft-status" id="wft-status">待机</span>' +
      '  <button type="button" class="wft-iconbtn wft-sizebtn" id="wft-enlarge" title="放大" aria-label="放大">' +
      '    <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      '  </button>' +
      '  <button type="button" class="wft-iconbtn wft-sizebtn" id="wft-shrink" title="缩小" aria-label="缩小" disabled>' +
      '    <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M6 2v4H2M10 2v4h4M14 10h-4v4M2 10h4v4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      '  </button>' +
      '  <button type="button" class="wft-close" title="隐藏浮窗" aria-label="关闭">×</button>' +
      '</div>' +
      '<div class="wft-stage" id="wft-stage">' +
      '  <div class="wft-lab lab-3d-container" id="wft-lab"></div>' +
      '  <div class="wft-boot" id="wft-boot">正在加载 510 三维场景…</div>' +
      '</div>' +
      '<div class="wft-tip" id="wft-tip">试运行时设备会绿/红闪动 · 同总览-510 模型</div>';

    document.body.appendChild(el);
    stageEl = el.querySelector('#wft-stage');
    statusEl = el.querySelector('#wft-status');
    tipEl = el.querySelector('#wft-tip');

    el.querySelector('.wft-close').addEventListener('click', function (e) {
      e.stopPropagation();
      hide();
    });
    el.querySelector('#wft-enlarge').addEventListener('click', function (e) {
      e.stopPropagation();
      setExpanded(true);
    });
    el.querySelector('#wft-shrink').addEventListener('click', function (e) {
      e.stopPropagation();
      setExpanded(false);
    });

    bindDrag(el.querySelector('.wft-head'));
    bindDrag(tipEl);

    window.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && expanded) setExpanded(false);
    });

    restorePos();
    return el;
  }

  function bindDrag(handle) {
    if (!handle) return;
    handle.addEventListener('pointerdown', function (ev) {
      if (ev.button !== 0) return;
      if (ev.target.closest('button')) return;
      dragging = true;
      el.classList.add('dragging');
      var r = el.getBoundingClientRect();
      dragOff.x = ev.clientX - r.left;
      dragOff.y = ev.clientY - r.top;
      if (expanded) {
        // 居中用的是 left/top 50% 加平移。先改成当前像素位置，再跟着鼠标走。
        el.classList.add('moved');
        el.style.right = 'auto';
        el.style.bottom = 'auto';
        el.style.left = r.left + 'px';
        el.style.top = r.top + 'px';
      }
      try { handle.setPointerCapture(ev.pointerId); } catch (e) { }
      ev.preventDefault();
    });
    handle.addEventListener('pointermove', function (ev) {
      if (!dragging) return;
      place(ev.clientX - dragOff.x, ev.clientY - dragOff.y);
    });
    handle.addEventListener('pointerup', function () {
      if (!dragging) return;
      dragging = false;
      el.classList.remove('dragging');
      persistPos();
    });
    handle.addEventListener('pointercancel', function () {
      dragging = false;
      el.classList.remove('dragging');
    });
  }

  function place(left, top) {
    var w = el.offsetWidth || 360;
    var h = el.offsetHeight || 280;
    var minL = 8;
    var maxL = window.innerWidth - w - 8;
    var minT = 8;
    var maxT = window.innerHeight - h - 8;
    // 放大后浮窗几乎铺满窗口，按整窗限制只剩几像素，拖起来像卡住。
    // 标题栏留在屏幕内即可，其余可以拖出边缘。
    if (expanded) {
      var keepX = 120;
      var keepY = 40;
      minL = Math.min(minL, keepX - w);
      maxL = Math.max(maxL, window.innerWidth - keepX);
      minT = Math.min(minT, keepY - h);
      maxT = Math.max(maxT, window.innerHeight - keepY);
    }
    left = Math.min(maxL, Math.max(minL, left));
    top = Math.min(maxT, Math.max(minT, top));
    el.style.left = left + 'px';
    el.style.top = top + 'px';
    el.style.right = 'auto';
    el.style.bottom = 'auto';
  }

  function persistPos() {
    try {
      // 展开态也记住位置（按 moved 与否区分）
      if (expanded && !el.classList.contains('moved')) return;
      var r = el.getBoundingClientRect();
      localStorage.setItem(POS_KEY, JSON.stringify({ left: r.left, top: r.top, expanded: expanded }));
    } catch (e) { }
  }

  function restorePos() {
    try {
      var raw = localStorage.getItem(POS_KEY);
      if (!raw) return;
      var p = JSON.parse(raw);
      if (!p || !isFinite(p.left) || !isFinite(p.top)) return;
      if (p.expanded) {
        // 展开态被拖过：恢复成「已移动」的自由定位
        el.classList.add('moved');
        el.style.left = p.left + 'px';
        el.style.top = p.top + 'px';
      } else {
        place(p.left, p.top);
      }
    } catch (e) { }
  }

  function setExpanded(on) {
    ensureDom();
    expanded = !!on;
    el.classList.toggle('expanded', expanded);
    // 收起时若在展开态被拖过，清掉定位，回到右下角
    if (!expanded) {
      el.classList.remove('moved');
      el.style.left = ''; el.style.top = '';
      el.style.right = ''; el.style.bottom = '';
    }
    var shrink = el.querySelector('#wft-shrink');
    var enlarge = el.querySelector('#wft-enlarge');
    if (shrink) shrink.disabled = !expanded;
    if (enlarge) enlarge.disabled = !!expanded;
    if (!expanded) restorePos();
    applyRenderLoad();
  }

  function applyRenderLoad() {
    if (!world) return;
    if (world.setPixelCap) world.setPixelCap(expanded ? 1.5 : 1);
    fitLab();
    var draw = visible && !document.hidden;
    if (draw && world.resumeRendering) world.resumeRendering();
    else if (world.pauseRendering) world.pauseRendering();
  }

  function fitLab() {
    var lab = el && el.querySelector('#wft-lab');
    if (!lab || !world || !world._onResize) return;
    world._onResize(lab);
    if (world.lineTotal && world._frameLine) world._frameLine(world.lineTotal, world.lineDepth);
  }

  function show() {
    ensureDom();
    el.classList.add('on');
    visible = true;
    // 等浮窗完成布局再量尺寸初始化 WebGL，避免 0×0 canvas
    requestAnimationFrame(function () {
      requestAnimationFrame(bootWorld);
    });
  }

  function hide() {
    if (!el) return;
    visible = false;
    setExpanded(false);
    el.classList.remove('on');
    if (world && world.pauseRendering) world.pauseRendering();
  }

  function bootWorld() {
    ensureDom();
    if (worldReady || world) return;
    var boot = el.querySelector('#wft-boot');
    var lab = el.querySelector('#wft-lab');
    ensureLibs().then(function () {
      if (world) return;
      if (!window.World3D || !window.THREE) {
        if (boot) boot.textContent = '三维引擎加载失败';
        return;
      }
      // 保证 World3D 走 GN 产线布局（非 photo 大画布）
      // 不改写全局 PAGE_CONFIG，仅依赖 theme !== 'photo'
      world = new window.World3D();
      world.lineOrder = LINE_ORDER;
      world.init(lab, TWIN_DEVICES.map(function (d) { return Object.assign({}, d); }), { fullLab: true });
      world._selfAnimate = true;
      // 去掉机器人与「Bot-M 巡航中」标签（CSS2D 也会跟着删）
      try {
        if (world.robotLabel && world.robotLabel.element) {
          world.robotLabel.element.style.display = 'none';
          world.robotLabel.element.remove();
        }
        if (world.robotGroup) {
          if (world.scene) world.scene.remove(world.robotGroup);
          world.robotGroup.visible = false;
          world.robotGroup = null;
        }
        world.robotLabel = null;
        // 清掉可能残留在 DOM 里的巡航标签
        Array.prototype.forEach.call(lab.querySelectorAll('.robot-label-3d'), function (n) { n.remove(); });
      } catch (e) { }
      worldReady = true;
      if (boot) boot.style.display = 'none';
      if (window.ResizeObserver && !lab._twinResize) {
        lab._twinResize = new ResizeObserver(function () { fitLab(); });
        lab._twinResize.observe(lab);
      }
      applyRenderLoad();
      // 调试/自动化检查用：暴露实例，方便确认模型有没有替换成功
      window.__WFTWIN = { world: world, devices: TWIN_DEVICES };
      TWIN_DEVICES.forEach(function (d) {
        if (world.setDeviceStatus) world.setDeviceStatus(d.key, 'idle');
      });
      setTimeout(function () {
        if (world && world._onResize) world._onResize(lab);
        if (world && world.resetView) world.resetView();
      }, 60);
      applyVisualStates(lastByKey);
    }).catch(function (err) {
      console.error('[wf-twin]', err);
      if (boot) boot.textContent = '三维场景加载失败，请检查网络/CDN';
    });
  }

  function nodeIndex() {
    var F = window.__WFED;
    if (!F || !F.state || !F.state.wf || !F.state.wf.data) return {};
    var m = {};
    var ns = F.state.wf.data.nodes || [];
    for (var i = 0; i < ns.length; i++) {
      var n = ns[i];
      var d = n._display || {};
      m[n.uuid] = {
        label: d.actionLabel || n.footer || n.name || n.device_name || n.uuid.slice(0, 6),
        device: n.device_name || ''
      };
    }
    return m;
  }

  function rollupByKey(snap) {
    var idx = nodeIndex();
    var st = (snap && snap.states) || {};
    var by = {};
    TWIN_DEVICES.forEach(function (d) {
      by[d.key] = { state: 'idle', labels: [] };
    });
    var rankOf = { failed: 6, running: 5, paused: 4, ready: 3, success: 2, pending: 1, skipped: 0, canceled: 0 };
    Object.keys(st).forEach(function (u) {
      var meta = idx[u] || {};
      var key = resolveKey(meta.device);
      if (!key || !by[key]) return;
      var s = st[u];
      var r = rankOf[s] || 0;
      var cur = rankOf[by[key].state] || 0;
      if (r > cur) by[key].state = s;
      if (meta.label) by[key].labels.push(meta.label + ' · ' + s);
    });
    return by;
  }

  function ensureGlow(key, hex) {
    if (!world || !world.deviceGroups || !window.THREE) return null;
    var g = world.deviceGroups[key];
    if (!g) return null;
    if (!g.userData._twinGlow) {
      var mat = new THREE.MeshBasicMaterial({
        color: hex, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false
      });
      var ring = new THREE.Mesh(new THREE.RingGeometry(22, 34, 40), mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 2.2;
      g.add(ring);
      var disc = new THREE.Mesh(
        new THREE.CircleGeometry(20, 32),
        new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })
      );
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = 2.0;
      g.add(disc);
      g.userData._twinGlow = { ring: ring, disc: disc, mat: mat, discMat: disc.material };
    }
    g.userData._twinGlow.mat.color.setHex(hex);
    g.userData._twinGlow.discMat.color.setHex(hex);
    return g.userData._twinGlow;
  }

  function applyVisualStates(by) {
    lastByKey = by || {};
    if (!worldReady || !world) return;
    var firstRun = null;
    TWIN_DEVICES.forEach(function (d) {
      var info = by[d.key] || { state: 'idle' };
      var st = info.state;
      var glow = ensureGlow(d.key, 0x94a3b8);
      if (!glow) return;

      if (st === 'running' || st === 'paused') {
        glow.ring.visible = true; glow.disc.visible = true;
        glow.mat.color.setHex(0x10b981);
        glow.discMat.color.setHex(0x34d399);
        glow.mat.opacity = 0.75;
        glow.ring.userData.blink = true;
        if (!firstRun) firstRun = d.key;
        if (world.setDeviceStatus) world.setDeviceStatus(d.key, 'busy');
        styleLabel(d.key, 'run');
      } else if (st === 'failed') {
        glow.ring.visible = true; glow.disc.visible = true;
        glow.mat.color.setHex(0xef4444);
        glow.discMat.color.setHex(0xf87171);
        glow.mat.opacity = 0.8;
        glow.ring.userData.blink = true;
        if (world.setDeviceStatus) world.setDeviceStatus(d.key, 'idle');
        styleLabel(d.key, 'fail');
      } else if (st === 'success') {
        glow.ring.visible = true; glow.disc.visible = true;
        glow.mat.color.setHex(0x10b981);
        glow.discMat.color.setHex(0x6ee7b7);
        glow.mat.opacity = 0.35;
        glow.ring.userData.blink = false;
        if (world.setDeviceStatus) world.setDeviceStatus(d.key, 'idle');
        styleLabel(d.key, 'ok');
      } else if (st === 'ready') {
        glow.ring.visible = true; glow.disc.visible = true;
        glow.mat.color.setHex(0x38bdf8);
        glow.discMat.color.setHex(0x7dd3fc);
        glow.mat.opacity = 0.3;
        glow.ring.userData.blink = false;
        if (world.setDeviceStatus) world.setDeviceStatus(d.key, 'idle');
        styleLabel(d.key, '');
      } else {
        glow.ring.visible = false; glow.disc.visible = false;
        glow.ring.userData.blink = false;
        if (world.setDeviceStatus) world.setDeviceStatus(d.key, 'idle');
        styleLabel(d.key, '');
      }
    });

    activeKey = firstRun;
    // 工站在跑时，滑座去那一台前面。只有机械臂自己在跑时，去它这一步的工站。
    var stationKey = null;
    TWIN_DEVICES.forEach(function (d) {
      if (stationKey || d.key === 'robot') return;
      var st = (by[d.key] || {}).state;
      if (st === 'running' || st === 'paused') stationKey = d.key;
    });
    if (!stationKey) stationKey = runningArmStop();
    if (world.setRobotTarget && stationKey) {
      try { world.setRobotTarget(stationKey); } catch (e) { }
    }
    if (world.setDeviceAct) {
      try { world.setDeviceAct(runningActs(by)); } catch (e) { }
    }
    if (world.setLockFeedback) {
      try { world.setLockFeedback(lastSnap && lastSnap.lock_fb); } catch (e) { }
    }
  }

  // 只有这几台的模型能做出对应动作。步骤在跑时才点亮。
  var lastSnap = null;
  function runningActs() {
    var F = window.__WFED;
    var nodes = (F && F.state && F.state.wf && F.state.wf.data && F.state.wf.data.nodes) || [];
    var byId = {};
    nodes.forEach(function (n) { byId[n.uuid] = n; });
    var st = (lastSnap && lastSnap.states) || {};
    var act = {};
    Object.keys(st).forEach(function (u) {
      if (st[u] !== 'running' && st[u] !== 'paused') return;
      var n = byId[u];
      var key = resolveKey(n && n.device_name);
      var kind = motionKind(n);
      if (key && kind) act[key] = kind;
    });
    return act;
  }

  function motionKind(node) {
    if (!node) return null;
    var dev = node.device_name || '';
    var name = node.name || '';
    var cmd = node.param && node.param.cmd_type;
    if (dev === 'gn_standard_oven' && name.indexOf('open_door') >= 0) return 'door';
    if (dev === 'gn_vacuum_oven' && cmd === 100) return 'lift';
    if (dev === 'gn_solid_weighing' && cmd === 7) return 'door';
    if ((dev === 'gn_rotary_stack' || dev === 'gn_stack') && (cmd === 1 || cmd === 2 || cmd === 5 || cmd === 7)) return 'spin';
    if (dev === 'gn_locking_mechanism') {
      var lockAct = {
        1: 'x-', 2: 'x+', 3: 'y-', 4: 'y+', 5: 'z1-', 6: 'z1+', 7: 'z2-', 8: 'z2+',
        9: 'grip', 10: 'ungrip', 11: 'spin', 12: 'unspin', 13: 'grip', 14: 'ungrip',
        15: 'spin', 16: 'home'
      };
      return lockAct[cmd] || null;
    }
    if (dev === 'gn_quick_carrier_exchange') {
      var quickAct = {
        1: 'x-', 2: 'x+', 3: 'z1-', 4: 'z1+', 5: 'z2-', 6: 'z2+',
        7: 'push-', 8: 'push+', 9: 'z3-', 10: 'z3+',
        11: 'pose', 12: 'pose', 14: 'pose'
      };
      return quickAct[cmd] || null;
    }
    return null;
  }

  function styleLabel(key, mode) {
    if (!world || !world.deviceLabels || !world.deviceLabels[key]) return;
    var node = world.deviceLabels[key].element;
    if (!node) return;
    node.classList.remove('twin-run', 'twin-fail', 'twin-ok');
    if (mode === 'run') node.classList.add('twin-run');
    if (mode === 'fail') node.classList.add('twin-fail');
    if (mode === 'ok') node.classList.add('twin-ok');
    var dot = node.querySelector('.ldot3d');
    if (dot) {
      dot.classList.remove('busy', 'fail', 'ok');
      if (mode === 'run') dot.classList.add('busy');
      if (mode === 'fail') dot.classList.add('fail');
      if (mode === 'ok') dot.classList.add('ok');
    }
  }

  // 脉冲光环（渲染由 World3D._selfAnimate 负责；无机器人巡航）
  function pulseGlows() {
    if (!worldReady || !world || !visible) return;
    var t = (world.clock && world.clock.getElapsedTime) ? world.clock.getElapsedTime() : 0;
    Object.keys(world.deviceGroups || {}).forEach(function (k) {
      var g = world.deviceGroups[k];
      var glow = g && g.userData && g.userData._twinGlow;
      if (!glow || !glow.ring.visible || !glow.ring.userData.blink) return;
      var a = 0.4 + 0.4 * (0.5 + 0.5 * Math.sin(t * 6));
      glow.mat.opacity = a;
      var s = 1 + 0.12 * Math.sin(t * 6);
      glow.ring.scale.set(s, s, s);
      glow.disc.scale.set(s, s, s);
    });
  }
  setInterval(pulseGlows, 50);

  // 仿真档的步骤往往几十毫秒就结束，画面来不及动。这里按工作流顺序自己演，
  // 每步停够看清，全部演完再把画面交回真机读数。
  var RAIL = ['oven', 'lock', 'quick', 'centrifuge', 'vacuum', 'liquid', 'tube', 'stack', 'solid', 'system'];
  var ARM_STATION = {
    1: 'oven', 2: 'lock', 3: 'quick', 4: 'centrifuge', 5: 'vacuum',
    6: 'liquid', 7: 'tube', 8: 'stack', 9: 'solid', 10: 'system',
    oven: 'oven', locking: 'lock', lock: 'lock',
    quick_change: 'quick', quick: 'quick',
    centrifuge: 'centrifuge', vacuum_oven: 'vacuum', vacuum: 'vacuum',
    nine9320: 'liquid', tube: 'tube', stack: 'stack', solid: 'solid',
    finished_area: 'system'
  };
  var STEP_MS = 1200;
  var playing = false;
  var playTimer = null;
  var playlist = [];
  var playIndex = 0;
  var railIdx = RAIL.indexOf('stack');
  var waitSince = 0;

  function mapArmStation(v) {
    if (v == null || v === '') return null;
    var s = String(v);
    return ARM_STATION[s] || ARM_STATION[s.toLowerCase()] || null;
  }

  function orderedNodes() {
    var F = window.__WFED;
    var data = F && F.state && F.state.wf && F.state.wf.data;
    var nodes = (data && data.nodes) || [];
    var edges = (data && data.edges) || [];
    var indeg = {};
    var children = {};
    var byId = {};
    nodes.forEach(function (n) {
      if (!n || !n.uuid) return;
      indeg[n.uuid] = 0;
      children[n.uuid] = [];
      byId[n.uuid] = n;
    });
    edges.forEach(function (e) {
      if (!e || indeg[e.target_node_uuid] == null || !children[e.source_node_uuid]) return;
      children[e.source_node_uuid].push(e.target_node_uuid);
      indeg[e.target_node_uuid]++;
    });
    var q = [];
    nodes.forEach(function (n) { if (n && n.uuid && indeg[n.uuid] === 0) q.push(n.uuid); });
    var out = [];
    var seen = {};
    while (q.length) {
      var u = q.shift();
      if (seen[u]) continue;
      seen[u] = 1;
      if (byId[u]) out.push(byId[u]);
      (children[u] || []).forEach(function (v) {
        indeg[v]--;
        if (indeg[v] <= 0) q.push(v);
      });
    }
    nodes.forEach(function (n) { if (n && n.uuid && !seen[n.uuid]) out.push(n); });
    return out;
  }

  function quickPose(node) {
    if (!node || node.device_name !== 'gn_quick_carrier_exchange') return null;
    var p = node.param || {};
    var cmd = p.cmd_type;
    function n(v) { var x = Number(v); return isFinite(x) ? x : 0; }
    if (cmd === 14) return { x: 0, z1: 0, z2: 0, push: 0, z3: 0 };
    if (cmd === 11 || cmd === 12) {
      return {
        x: n(p.x_pos), z1: n(p.top_z_pos), z2: n(p.take_z_pos),
        push: n(p.push_pos), z3: n(p.push_z_pos)
      };
    }
    return null;
  }

  function runningArmStop() {
    var F = window.__WFED;
    var nodes = (F && F.state && F.state.wf && F.state.wf.data && F.state.wf.data.nodes) || [];
    var st = (lastSnap && lastSnap.states) || {};
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (!n || (st[n.uuid] !== 'running' && st[n.uuid] !== 'paused')) continue;
      if (resolveKey(n.device_name) !== 'robot') continue;
      var stop = armDestination(n);
      if (stop) return stop;
    }
    return null;
  }

  function armDestination(node) {
    var cmd = node.param && node.param.cmd_type;
    var mapped = mapArmStation(node.param && node.param.station);
    if (cmd === 3 || cmd === 4) return mapped || RAIL[railIdx] || 'stack';
    if (cmd === 1) return RAIL[Math.max(0, railIdx - 1)];
    if (cmd === 2) return RAIL[Math.min(RAIL.length - 1, railIdx + 1)];
    if (mapped) return mapped;
    if (cmd === 7) return 'stack';
    return null;
  }

  function buildPlaylist() {
    railIdx = RAIL.indexOf('stack');
    if (railIdx < 0) railIdx = 0;
    var list = [];
    orderedNodes().forEach(function (n) {
      var key = resolveKey(n.device_name);
      if (!key) return;
      var kind = motionKind(n);
      var armTo = key === 'robot' ? armDestination(n) : key;
      if (armTo) {
        var at = RAIL.indexOf(armTo);
        if (at >= 0) railIdx = at;
      }
      if (!armTo && !kind) return;
      list.push({ key: key, kind: kind, armTo: armTo, pose: quickPose(n) });
    });
    return list;
  }

  function paintStep(step, index, total) {
    TWIN_DEVICES.forEach(function (d) {
      var on = step && (d.key === step.key || d.key === step.armTo || (d.key === 'robot' && step.armTo));
      if (world && world.setDeviceStatus) world.setDeviceStatus(d.key, on ? 'busy' : 'idle');
      styleLabel(d.key, on ? 'run' : '');
    });
    var warns = (world && world._limitWarns) || [];
    if (statusEl) {
      statusEl.textContent = warns.length ? ('越界 ' + index + '/' + total) : ('演示 ' + index + '/' + total);
      statusEl.className = 'wft-status ' + (warns.length ? 'warn' : 'live');
    }
    if (tipEl) {
      tipEl.textContent = warns.length
        ? warns.map(function (w) {
          return w.device + w.axis + ' ' + w.cmd + ' 超出 ' + w.min + '~' + w.max + '，已停在端点';
        }).join('；')
        : '仿真演示中，机械臂沿地轨走向当前步骤';
    }
    if (warns.length) styleLabel('quick', 'fail');
  }

  function advancePlayback() {
    if (!playing) return;
    if (!world) {
      playTimer = setTimeout(advancePlayback, 200);
      return;
    }
    if (playIndex >= playlist.length) {
      finishPlayback();
      return;
    }
    var step = playlist[playIndex];
    if ((step.key === 'lock' || step.key === 'quick') && step.kind &&
        (!world._motions || !world._motions[step.key])) {
      if (!waitSince) waitSince = Date.now();
      if (Date.now() - waitSince < 8000) {
        playTimer = setTimeout(advancePlayback, 200);
        return;
      }
    }
    waitSince = 0;
    playIndex++;
    var act = {};
    if (step.key && step.kind) act[step.key] = step.kind;
    try { if (world.setSimPlaying) world.setSimPlaying(true); } catch (e) { }
    try { if (world.setDeviceAct) world.setDeviceAct(act, true); } catch (e2) { }
    try {
      if (step.key === 'quick' && world.setQuickPose) world.setQuickPose(step.pose || null);
      else if (world.clearLimitWarns) world.clearLimitWarns();
    } catch (e4) { }
    try { if (step.armTo && world.setRobotTarget) world.setRobotTarget(step.armTo); } catch (e3) { }
    paintStep(step, playIndex, playlist.length);
    playTimer = setTimeout(advancePlayback, STEP_MS);
  }

  function finishPlayback() {
    playing = false;
    if (playTimer) { clearTimeout(playTimer); playTimer = null; }
    if (world && world.setDeviceAct) {
      try { world.setDeviceAct({}, true); } catch (e) { }
    }
    if (world && world.clearLimitWarns) world.clearLimitWarns();
    if (world && world.setSimPlaying) world.setSimPlaying(false);
    TWIN_DEVICES.forEach(function (d) { styleLabel(d.key, ''); });
    if (statusEl) {
      statusEl.textContent = '已结束';
      statusEl.className = 'wft-status done';
    }
    if (tipEl) tipEl.textContent = '演示结束，画面回到真机位置';
  }

  function startPlayback() {
    if (playTimer) { clearTimeout(playTimer); playTimer = null; }
    playlist = buildPlaylist();
    playIndex = 0;
    playing = true;
    if (!playlist.length) {
      finishPlayback();
      if (tipEl) tipEl.textContent = '这条工作流没有能驱动三维模型的步骤';
      return;
    }
    if (world && world.setSimPlaying) world.setSimPlaying(true);
    if (world && world.resetRobotRoute) {
      try { world.resetRobotRoute(); } catch (e) { }
    }
    advancePlayback();
  }

  function render(snap) {
    if (playing) {
      ensureDom();
      if (!visible) show();
      lastSnap = snap;
      return;
    }
    ensureDom();
    if (!visible) show();
    else bootWorld();
    lastSnap = snap;
    var by = rollupByKey(snap);
    if (world) world._robotHold = !!(snap && snap.paused);
    if (world && world.setSimPlaying) world.setSimPlaying(!(snap && snap.finished));
    applyVisualStates(by);

    var c = ((snap && snap.summary) || {}).counts || {};
    var finished = !!(snap && snap.finished);
    var paused = !!(snap && snap.paused);
    var lit = 0;
    Object.keys(by).forEach(function (k) {
      if (by[k].state === 'running' || by[k].state === 'failed' || by[k].state === 'success') lit++;
    });

    if (statusEl) {
      if (finished) statusEl.textContent = '已结束';
      else if (paused) statusEl.textContent = '已暂停';
      else statusEl.textContent = '运行中 · ' + ((snap && snap.elapsed) || 0).toFixed(1) + 's';
      statusEl.className = 'wft-status' + (finished ? ' done' : paused ? ' pause' : ' live');
    }
    if (tipEl) {
      tipEl.textContent = '成功 ' + (c.success || 0) +
        ' · 执行 ' + (c.running || 0) +
        ' · 失败 ' + (c.failed || 0) +
        ' · 点亮 ' + lit + '/11';
    }
  }

  function onStart() {
    ensureDom();
    show();
    lastSnap = null;
    lastByKey = {};
    activeKey = null;
    if (world && world.setSimPlaying) world.setSimPlaying(true);
    if (world && world.resetRobotRoute) {
      try { world.resetRobotRoute(); } catch (e) { }
    }
    if (world && world.resetStationMotions) {
      try { world.resetStationMotions(); } catch (e) { }
    }
    if (statusEl) {
      statusEl.textContent = '演示准备…';
      statusEl.className = 'wft-status live';
    }
    if (tipEl) tipEl.textContent = '按工作流顺序演示，不跟随真机读数';
    startPlayback();
  }

  function onDone(snap) {
    if (playing) {
      lastSnap = snap || lastSnap;
      return;
    }
    if (snap) render(snap);
    if (world && world.setSimPlaying) world.setSimPlaying(false);
    if (statusEl) {
      statusEl.textContent = '已结束';
      statusEl.className = 'wft-status done';
    }
  }

  window.__WF_TWIN = {
    show: show,
    hide: hide,
    update: render,
    onStart: onStart,
    onDone: onDone,
    expand: function () { setExpanded(true); },
    shrink: function () { setExpanded(false); },
    el: function () { return el; },
    world: function () { return world; }
  };

  function bindToolbar() {
    var btn = document.getElementById('btn-twin');
    if (!btn || btn.dataset.twinBound) return;
    btn.dataset.twinBound = '1';
    btn.addEventListener('click', function () {
      show();
    });
  }

  function boot() {
    ensureDom();
    bindToolbar();
    document.addEventListener('visibilitychange', function () {
      applyRenderLoad();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();