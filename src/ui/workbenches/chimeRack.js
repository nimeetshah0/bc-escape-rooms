/* =====================================================================
   Hands-On Workbench 8: Rainbow Musical Chime Rack (Arts / PHE)
   Strike 5 tuned hanging chimes (longest = low C → shortest = high A)
   with real Web Audio tones to play the melody uncovered in the room!
   ===================================================================== */

import { playNote, playSound } from '../../audio/sound.js';

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'className') node.className = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const ch of children) {
    if (ch == null || ch === false) continue;
    node.appendChild(typeof ch === 'string' ? document.createTextNode(ch) : ch);
  }
  return node;
}

export function mountChimeRack(host, wb, { onSolved }) {
  const played = [];
  let solved = false;

  function render() {
    host.textContent = '';

    const banner = el('div', { className: 'wb-banner', text: `🎵 Target Melody: ${wb.melodyLabel}` });

    const playedBar = el('div', { className: 'chime-progress', 'aria-label': 'Notes played so far' });
    wb.targetSequence.forEach((tIdx, stepIdx) => {
      const got = played[stepIdx];
      const match = got === tIdx;
      playedBar.appendChild(el('span', {
        className: `chime-dot${got != null ? (match ? ' is-right' : ' is-wrong') : ''}`,
        text: got != null ? wb.notes[got].note : '•',
      }));
    });

    const rack = el('div', { className: 'chime-rack', 'aria-label': 'Hanging musical chime tubes' });
    wb.notes.forEach((n, idx) => {
      const btn = el('button', {
        type: 'button',
        className: 'chime-tube',
        style: `height:${Math.round(n.heightPct * 1.45)}px;background:${n.color};`,
        title: `Strike ${n.note} (${n.label})`,
      }, [
        el('span', { className: 'chime-note', text: n.note }),
        el('span', { className: 'chime-sub', text: n.id === 0 ? 'Low' : n.id === 4 ? 'High' : '' }),
      ]);
      btn.addEventListener('click', () => {
        if (solved) return;
        playNote(n.freq, 0.55);
        btn.classList.remove('is-ringing');
        void btn.offsetWidth;
        btn.classList.add('is-ringing');

        const expected = wb.targetSequence[played.length];
        if (idx === expected) {
          played.push(idx);
          if (played.length >= wb.targetSequence.length) {
            solved = true;
            playSound('unlock');
            render();
            onSolved?.();
          } else {
            render();
          }
        } else {
          played.length = 0;
          playSound('retry');
          render();
          rack.classList.remove('wb-wiggle');
          void rack.offsetWidth;
          rack.classList.add('wb-wiggle');
        }
      });
      rack.appendChild(btn);
    });

    const replayBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-sm', text: '🔊 Hear Melody' });
    replayBtn.addEventListener('click', () => {
      wb.targetSequence.forEach((nIdx, i) => {
        window.setTimeout(() => {
          playNote(wb.notes[nIdx].freq, 0.42);
        }, i * 380);
      });
    });

    const status = el('div', {
      className: `wb-status${solved ? ' is-good' : ''}`,
      text: solved
        ? `✨ ${wb.why}`
        : `Strike the chimes in order: ${wb.melodyLabel} (Longest = Low C, Shortest = High A)`,
    });

    host.append(banner, playedBar, rack, status, el('div', { className: 'wb-actions' }, [replayBtn]));
  }

  render();
}
