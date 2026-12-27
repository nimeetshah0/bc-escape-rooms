/* =====================================================================
   Mystery Manor Escape — iPad Thumbstick & Quick-Turn Touch Controls
   ===================================================================== */

export function initTouchControls(hostEl, { onMove, onTurnLeft, onTurnRight } = {}) {
  if (!hostEl) return { setVisible() {} };

  const stickZone = document.createElement('div');
  stickZone.className = 'stick-zone';
  stickZone.setAttribute('aria-label', 'Move joystick');
  const knob = document.createElement('div');
  knob.className = 'stick-knob';
  stickZone.appendChild(knob);

  const turnPad = document.createElement('div');
  turnPad.className = 'turn-pad';
  const leftBtn = document.createElement('button');
  leftBtn.type = 'button';
  leftBtn.className = 'turn-btn';
  leftBtn.setAttribute('aria-label', 'Turn left');
  leftBtn.textContent = '↺';
  leftBtn.addEventListener('click', () => onTurnLeft?.());

  const rightBtn = document.createElement('button');
  rightBtn.type = 'button';
  rightBtn.className = 'turn-btn';
  rightBtn.setAttribute('aria-label', 'Turn right');
  rightBtn.textContent = '↻';
  rightBtn.addEventListener('click', () => onTurnRight?.());
  turnPad.append(leftBtn, rightBtn);

  hostEl.append(stickZone, turnPad);

  let activeId = null;
  let originX = 0;
  let originY = 0;
  const maxR = 38;

  stickZone.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    activeId = e.pointerId;
    const rect = stickZone.getBoundingClientRect();
    originX = rect.left + rect.width / 2;
    originY = rect.top + rect.height / 2;
    stickZone.setPointerCapture?.(e.pointerId);
    updateStick(e.clientX, e.clientY);
  });

  function updateStick(cx, cy) {
    let dx = cx - originX;
    let dy = cy - originY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    onMove?.(dx / maxR, dy / maxR);
  }

  stickZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== activeId) return;
    e.stopPropagation();
    updateStick(e.clientX, e.clientY);
  });

  function resetStick(e) {
    if (e.pointerId !== activeId) return;
    activeId = null;
    knob.style.transform = 'translate(0px, 0px)';
    onMove?.(0, 0);
  }
  stickZone.addEventListener('pointerup', resetStick);
  stickZone.addEventListener('pointercancel', resetStick);

  return {
    setVisible(flag) {
      hostEl.hidden = !flag;
    },
  };
}
