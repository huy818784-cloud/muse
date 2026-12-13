// Keyboard, mouse and touch input: held keys keep walking, a click walks the
// inked map, and every action has a button for mouse-only players.
const KEY_DIRS = {
  ArrowUp: 'north', KeyW: 'north',
  ArrowRight: 'east', KeyD: 'east',
  ArrowDown: 'south', KeyS: 'south',
  ArrowLeft: 'west', KeyA: 'west',
};

export function attachInput(world, hooks) {
  const held = [];
  window.addEventListener('keydown', (e) => {
    hooks.unlockAudio();
    if (KEY_DIRS[e.code]) {
      e.preventDefault();
      if (!held.includes(KEY_DIRS[e.code])) held.push(KEY_DIRS[e.code]);
      world.queueStep(KEY_DIRS[e.code]);
      return;
    }
    if (e.repeat) return;
    switch (e.code) {
      case 'KeyF': world.useFlare(); break;
      case 'Space': e.preventDefault(); world.toggleChalk(); break;
      case 'KeyR': hooks.restart(); break;
      case 'KeyM': hooks.toggleMute(); break;
      case 'KeyP': case 'Escape': hooks.togglePause(); break;
      case 'Enter': hooks.confirm(); break;
    }
  });
  window.addEventListener('keyup', (e) => {
    const i = held.indexOf(KEY_DIRS[e.code]);
    if (i >= 0) held.splice(i, 1);
  });

  // While a direction is held and the queue runs dry, keep stepping that way.
  const heldTimer = setInterval(() => {
    if (held.length && world.queue.length === 0 && !world.anim) {
      world.queueStep(held[held.length - 1]);
    }
  }, 60);

  return { heldTimer };
}

/** Wire the on-screen buttons and the touch D-pad. */
export function attachButtons(world, hooks) {
  const on = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', () => { hooks.unlockAudio(); fn(); });
  };
  on('btn-begin', () => hooks.confirm());
  on('btn-next', () => hooks.confirm());
  on('btn-again', () => hooks.confirm());
  on('btn-flare', () => world.useFlare());
  on('btn-chalk', () => world.toggleChalk());
  on('btn-restart', () => hooks.restart());
  on('btn-pause', () => hooks.togglePause());
  on('btn-mute', () => hooks.toggleMute());
  document.querySelectorAll('[data-dir]').forEach((el) => {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      hooks.unlockAudio();
      world.queueStep(el.dataset.dir);
    });
  });
}
