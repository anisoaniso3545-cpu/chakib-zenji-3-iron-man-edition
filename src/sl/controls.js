/*! Adapted from SL UI Library 1.3.1 © 2026 SLtowl. MIT terms in sl/LICENSE. */
export function mountExpand(root, options = {}) {
    if (!root?.matches('.sl-component')) throw new TypeError('Expected a .sl-component root.');
    const view = root.ownerDocument.defaultView;
    root.dispatchEvent(new view.Event('sl:buttons-remount'));
    const life = new view.AbortController();
    const button = root.querySelector('[data-action]'), label = root.querySelector('[data-label]'), status = root.querySelector('[data-status]');
    const initial = false;
    let expanded = initial, destroyed = false;
    const listen = (target, type, fn) => target.addEventListener(type, fn, { signal: life.signal });
    const activeElement = () => root.getRootNode().activeElement;
    function render() {
      root.dataset.active = String(expanded);
      button.setAttribute('aria-pressed', String(expanded));
      button.setAttribute('aria-label', expanded ? "Exit fullscreen" : "Enter fullscreen");
      label.textContent = expanded ? "Exit fullscreen" : "Enter fullscreen";
      status.textContent = expanded ? "Display is expanded. Activate again to collapse it." : "Display is compact.";
    }
    function setExpanded(value, emit = false) {
      const next = Boolean(value);
      if (destroyed || next === expanded) return false;
      expanded = next; render();
      if (emit) {
        options.onChange?.({ expanded });
        root.dispatchEvent(new view.CustomEvent('sl:action', { bubbles: true, composed: true, detail: { kind: root.dataset.kind, expanded } }));
      }
      return true;
    }
    function toggle() { if (activeElement() !== button) button.focus(); return setExpanded(!expanded, true); }
    function reset() { if (!destroyed) { expanded = initial; render(); } }
    function destroy() { if (destroyed) return; reset(); destroyed = true; life.abort(); }
    listen(button, 'click', toggle); listen(root, 'sl:buttons-remount', destroy); reset();
    return { toggle, setExpanded: value => setExpanded(value), reset, destroy, get state() { return { expanded }; } };
  }

export function mountPin(root, options = {}) {
    if (!root?.matches('.sl-component')) throw new TypeError('Expected a .sl-component root.');
    const view = root.ownerDocument.defaultView;
    root.dispatchEvent(new view.Event('sl:buttons-remount'));
    const life = new view.AbortController();
    const button = root.querySelector('[data-action]');
    const label = root.querySelector('[data-label]');
    const status = root.querySelector('[data-status]');
    const initial = false;
    let pinned = initial, destroyed = false;
    const listen = (target, type, fn) => target.addEventListener(type, fn, { signal: life.signal });
    const activeElement = () => root.getRootNode().activeElement;
    function render() {
      root.dataset.active = String(pinned);
      button.setAttribute('aria-pressed', String(pinned));
      button.setAttribute('aria-label', pinned ? "Unpin tip" : "Pin to HUD");
      label.textContent = pinned ? "Unpin tip" : "Pin to HUD";
      status.textContent = pinned ? "Tip is pinned. Activate again to unpin." : "Tip is not pinned.";
    }
    function setPinned(value, emit = false) {
      const next = Boolean(value);
      if (destroyed || next === pinned) return false;
      pinned = next; render();
      if (emit) {
        options.onChange?.({ pinned });
        root.dispatchEvent(new view.CustomEvent('sl:action', { bubbles: true, composed: true, detail: { kind: root.dataset.kind, pinned } }));
      }
      return true;
    }
    function toggle() { if (activeElement() !== button) button.focus(); return setPinned(!pinned, true); }
    function reset() { if (!destroyed) { pinned = initial; render(); } }
    function destroy() { if (destroyed) return; reset(); destroyed = true; life.abort(); }
    listen(button, 'click', toggle);
    listen(root, 'sl:buttons-remount', destroy);
    reset();
    return { toggle, setPinned: value => setPinned(value), reset, destroy, get state() { return { pinned }; } };
  }

export function mountView(root, options = {}) {
    if (!root?.matches('.sl-component')) throw new TypeError('Expected a .sl-component root.');
    const view = root.ownerDocument.defaultView;
    root.dispatchEvent(new view.Event('sl:buttons-remount'));
    const life = new view.AbortController();
    const button = root.querySelector('[data-action]'), label = root.querySelector('[data-label]'), status = root.querySelector('[data-status]');
    let mode = 'grid', destroyed = false;
    const listen = (target, type, fn) => target.addEventListener(type, fn, { signal: life.signal });
    const activeElement = () => root.getRootNode().activeElement;
    function render() {
      const list = mode === 'list'; root.dataset.active = String(list); button.setAttribute('aria-pressed', String(list));
      label.textContent = list ? 'Back to menu' : 'Hangar'; button.setAttribute('aria-label', label.textContent);
      status.textContent = list ? 'Overview is active.' : 'Individual view is active.';
    }
    function setView(value, emit = false) {
      if (destroyed || !['grid','list'].includes(value) || value === mode) return false;
      mode = value; render();
      if (emit) { options.onChange?.({ view: mode }); root.dispatchEvent(new view.CustomEvent('sl:action', { bubbles: true, composed: true, detail: { kind: root.dataset.kind, view: mode } })); }
      return true;
    }
    function toggle() { if (activeElement() !== button) button.focus(); return setView(mode === 'grid' ? 'list' : 'grid', true); }
    function reset() { if (!destroyed) { mode = 'grid'; render(); } }
    function destroy() { if (destroyed) return; reset(); destroyed = true; life.abort(); }
    listen(button, 'click', toggle); listen(root, 'sl:buttons-remount', destroy); reset();
    return { toggle, setView: value => setView(value), reset, destroy, get state() { return { view: mode }; } };
  }

  function selectGroup(ui, container, buttons, onSelect, { tabs = false, vertical = false, indicator = true } = {}) {
    const plate = ui.node("span", "gn-active");
    plate.setAttribute("aria-hidden", "true");
    if (indicator) container.prepend(plate);
    let index = 0, ready = false;
    const measure = () => {
      if (!ui.alive || !indicator) return;
      const e = buttons[index];
      if (!e?.isConnected || !container.offsetWidth) {
        ready=false;
        return;
      }
      const b = e.getBoundingClientRect(), c = container.getBoundingClientRect(), style = ui.win.getComputedStyle(e), parentStyle = ui.win.getComputedStyle(container), scales = style.scale === "none" ? [1, 1] : style.scale.split(" ").map(Number), sx = scales[0] || 1, sy = scales[1] || sx, cx = c.width / parseFloat(parentStyle.width) || 1, cy = c.height / parseFloat(parentStyle.height) || 1, width = b.width / sx / cx, height = b.height / sy / cy, left = (b.left - c.left) / cx - width * (1 - sx) / 2, top = (b.top - c.top) / cy - height * (1 - sy) / 2;
      plate.style.width = width + "px";
      plate.style.height = height + "px";
      plate.style.transform = `translate(${left}px,${top}px)`;
      if (!ready) {
        container.dataset.ready = "false";
        void plate.offsetWidth;
        ready = true;
        container.dataset.ready = "true";
      }
    };
    const paint = (next) => {
      index = next;
      buttons.forEach((b, i) => {
        b.dataset.current = String(i === index);
        b.tabIndex = i === index ? 0 : -1;
        if (tabs) b.setAttribute("aria-selected", String(i === index));
        else if (i === index) b.setAttribute("aria-current", "page");
        else b.removeAttribute("aria-current");
      });
      measure();
    };
    buttons.forEach((b, i) => ui.on(b, "click", () => onSelect(i)));
    ui.on(container, "keydown", (event) => {
      const at = buttons.indexOf(rootActive(ui.root));
      if (at < 0) return;
      let next;
      if (event.key === (vertical ? "ArrowDown" : "ArrowRight")) next = (at + 1) % buttons.length;
      else if (event.key === (vertical ? "ArrowUp" : "ArrowLeft")) next = (at - 1 + buttons.length) % buttons.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = buttons.length - 1;
      if (next !== void 0) {
        event.preventDefault();
        buttons[next].focus({ preventScroll: true });
        onSelect(next);
      }
    });
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    buttons.forEach((b) => observer.observe(b));
    ui.dispose(() => observer.disconnect());
    void ui.doc.fonts.ready.then(() => {
      if (ui.alive) measure();
    });
    return { paint, measure };
  }
  var rootActive = (root) => root.getRootNode().activeElement;

// The game owns one instance per control for the lifetime of the document.
export function tabs(container, onSelect, vertical=false) {
  const ui = { root:container, doc:document, win:window, alive:true,
    node(tag, name){const el=document.createElement(tag);el.className=name;return el},
    on:(el,key,fn)=>el.addEventListener(key,fn),
    dispose:fn=>window.addEventListener('pagehide',event=>{if(!event.persisted)fn()})
  }
  return selectGroup(ui, container, Array.from(container.querySelectorAll('[role=tab]')), onSelect, {tabs:true, vertical, indicator:!vertical})
}
