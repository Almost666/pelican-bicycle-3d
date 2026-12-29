export function setupUI(handlers) {
  const $ = (id) => document.getElementById(id);

  // Preset buttons
  const presetBtns = document.querySelectorAll('#preset-bar button');
  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      presetBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      handlers.onPreset(btn.dataset.preset);
    });
  });

  // Camera buttons
  const camBtns = document.querySelectorAll('#cam-bar button');
  const setCamActive = (cam) => {
    camBtns.forEach((b) => b.classList.toggle('active', b.dataset.cam === cam));
  };
  camBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      setCamActive(btn.dataset.cam);
      handlers.onCamera(btn.dataset.cam);
    });
  });

  // Action buttons
  $('btn-bell').addEventListener('click', () => handlers.onBell());
  $('btn-gulp').addEventListener('click', () => handlers.onGulp());
  $('btn-jump').addEventListener('click', () => handlers.onJump());

  const turboBtn = $('btn-turbo');
  turboBtn.addEventListener('pointerdown', () => handlers.onTurbo(true));
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => {
    turboBtn.addEventListener(ev, () => handlers.onTurbo(false));
  });

  const noHandsBtn = $('btn-nohands');
  noHandsBtn.addEventListener('click', () => {
    const on = handlers.onToggleNoHands();
    noHandsBtn.classList.toggle('active', on);
  });

  // Top utility buttons
  const audioBtn = $('btn-audio');
  const updateAudioIcon = (on) => {
    audioBtn.textContent = on ? '🔊' : '🔇';
    audioBtn.classList.toggle('active', on);
  };
  audioBtn.addEventListener('click', () => {
    const on = handlers.onToggleAudio();
    updateAudioIcon(on);
  });

  const studioPanel = $('studio-panel');
  $('btn-studio').addEventListener('click', () => studioPanel.classList.toggle('hidden'));
  $('studio-close').addEventListener('click', () => studioPanel.classList.add('hidden'));

  const infoModal = $('info-modal');
  $('btn-info').addEventListener('click', () => infoModal.classList.remove('hidden'));
  $('info-close').addEventListener('click', () => infoModal.classList.add('hidden'));
  infoModal.addEventListener('click', (e) => {
    if (e.target === infoModal) infoModal.classList.add('hidden');
  });

  $('btn-shot').addEventListener('click', () => handlers.onScreenshot());
  $('btn-glb').addEventListener('click', () => handlers.onExportGLB());

  // Hide / Restore HUD
  const restoreBtn = $('btn-restore-hud');
  const toggleHud = () => {
    const hidden = document.body.classList.toggle('hud-hidden');
    restoreBtn.classList.toggle('hidden', !hidden);
  };
  $('btn-hide-hud').addEventListener('click', toggleHud);
  restoreBtn.addEventListener('click', toggleHud);

  // Studio controls
  const hatBtns = document.querySelectorAll('#hat-grid button');
  hatBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      hatBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      handlers.onHat(btn.dataset.hat);
    });
  });

  const colorBtns = document.querySelectorAll('#color-grid button');
  colorBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      colorBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      handlers.onColor(btn.dataset.color);
    });
  });

  const speedSlider = $('speed-slider');
  const speedMultVal = $('speed-mult-val');
  speedSlider.addEventListener('input', () => {
    const v = parseFloat(speedSlider.value);
    speedMultVal.textContent = `${v.toFixed(1)}×`;
    handlers.onSpeedMult(v);
  });

  $('chk-bloom').addEventListener('change', (e) => handlers.onBloom(e.target.checked));
  $('chk-bgm').addEventListener('change', (e) => handlers.onBgm(e.target.checked));
  $('btn-cruise-toggle').addEventListener('click', () => handlers.onResumeCruise());

  // Toast helper
  let toastTimer = null;
  function showToast(msg, ms = 2200) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), ms);
  }

  return {
    setCamActive,
    updateAudioIcon,
    setTurboActive(on) {
      turboBtn.classList.toggle('active', on);
    },
    setNoHandsActive(on) {
      noHandsBtn.classList.toggle('active', on);
    },
    setModeTag(text) {
      $('mode-tag').textContent = text;
    },
    updateStats(speedKmh, fishCount, combo) {
      $('speed-readout').textContent = String(Math.round(speedKmh));
      $('fish-count').textContent = String(fishCount);
      const cp = $('combo-pill');
      if (combo >= 2) {
        $('combo-count').textContent = String(combo);
        cp.classList.remove('hidden');
      } else {
        cp.classList.add('hidden');
      }
    },
    showToast,
    hideLoader() {
      const fill = $('loader-fill');
      if (fill) fill.style.width = '100%';
      setTimeout(() => {
        const loader = $('loader');
        if (loader) loader.classList.add('fade-out');
      }, 280);
    },
    toggleHud
  };
}
