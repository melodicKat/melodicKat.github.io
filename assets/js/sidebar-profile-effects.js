(() => {
  const root = document.querySelector('[data-sidebar-profile-effects]');

  if (!root) {
    return;
  }

  const effects = Array.from(root.querySelectorAll('.sidebar-profile-effect'));
  const fixedEffect = root.dataset.effectMode === 'fixed'
    ? effects.find((effect) => effect.dataset.effectKey === root.dataset.fixedEffectKey)
    : null;
  document.documentElement.dataset.themeEffectMode = fixedEffect ? 'fixed' : 'auto';
  document.documentElement.dataset.fixedNameplateEffect = fixedEffect
    ? (root.dataset.fixedNameplateKey || '') : '';
  const establishedEffects = effects.filter((effect) => !effect.dataset.bundleWeight);
  const bundleEffects = effects.filter((effect) => effect.dataset.bundleWeight);
  const avatarFrame = document.querySelector('#sidebar .avatar-frame');
  const animatedDecoration = avatarFrame?.querySelector('.avatar-decoration--animated');
  const staticDecoration = avatarFrame?.querySelector('.avatar-decoration--static');
  const reducedEffectImage = root.querySelector('.sidebar-effect-reduced');
  const fadeDuration = 750;
  const fadeLeadDuration = 750;
  const restDuration = 1000;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const wait = (duration) =>
    new Promise((resolve) => {
      window.setTimeout(resolve, duration);
    });

  const restartImage = (image, source) => {
    if (!image || !source) {
      return;
    }

    image.removeAttribute('src');
    image.src = source;
  };

  const applyBundlePresentation = (effect) => {
    if (reducedMotion) {
      if (staticDecoration && effect.dataset.decorationStaticSrc) {
        staticDecoration.src = effect.dataset.decorationStaticSrc;
      }

      if (reducedEffectImage && effect.dataset.staticSrc) {
        reducedEffectImage.src = effect.dataset.staticSrc;
      }
    } else {
      restartImage(animatedDecoration, effect.dataset.decorationSrc);
    }

    avatarFrame?.classList.add('is-decoration-visible');
  };

  const publishEffect = (effect, displayDuration) => {
    const detail = {
      key: effect.dataset.effectKey,
      name: effect.dataset.effectName,
      displayDuration,
      fadeDuration,
      fadeLeadDuration,
      restDuration
    };

    document.documentElement.dataset.sidebarProfileEffect = detail.key;
    document.documentElement.dataset.sidebarProfilePhase = 'active';
    applyBundlePresentation(effect);
    window.dispatchEvent(new CustomEvent('sidebar-profile-effect-change', { detail }));
  };

  const publishEnding = (effect) => {
    const completions = [];
    const detail = {
      key: effect.dataset.effectKey,
      fadeDuration,
      fadeLeadDuration,
      waitUntil(promise) {
        if (promise && typeof promise.then === 'function') {
          completions.push(Promise.resolve(promise));
        }
      }
    };

    document.documentElement.dataset.sidebarProfilePhase = 'ending';
    window.dispatchEvent(new CustomEvent('sidebar-profile-effect-ending', { detail }));
    return completions;
  };

  if (reducedMotion) {
    const reducedEffect = fixedEffect || effects.find(
      (effect) => effect.dataset.effectKey === root.dataset.reducedEffectKey
    );

    if (reducedEffect) {
      publishEffect(reducedEffect, 0);
    }

    return;
  }

  if (effects.length < 2) {
    return;
  }

  const preloadImage = (source) => {
    if (!source) {
      return;
    }

    const image = new Image();
    image.decoding = 'async';
    image.src = source;
  };

  const pickBundleEffect = () => {
    const weightedEffects = bundleEffects
      .map((effect) => ({ effect, weight: Number(effect.dataset.bundleWeight) }))
      .filter(({ weight }) => Number.isFinite(weight) && weight > 0);

    if (weightedEffects.length === 0) {
      return null;
    }

    const totalWeight = weightedEffects.reduce((total, entry) => total + entry.weight, 0);
    const roll = Math.random() * totalWeight;
    let boundary = 0;

    for (const entry of weightedEffects) {
      boundary += entry.weight;

      if (roll < boundary) {
        return entry.effect;
      }
    }

    return weightedEffects[weightedEffects.length - 1].effect;
  };

  const slotCount = establishedEffects.length + (bundleEffects.length > 0 ? 1 : 0);
  const effectForSlot = (slot) =>
    fixedEffect || (slot < establishedEffects.length ? establishedEffects[slot] : pickBundleEffect());

  const finishEffect = async (effect) => {
    effect.classList.remove('is-active');
    avatarFrame?.classList.remove('is-decoration-visible');
    await wait(fadeDuration);

    if (effect.classList.contains('is-active')) {
      return;
    }

    effect.querySelectorAll('.sidebar-effect-layer').forEach((image) => {
      image.removeAttribute('src');
      image.classList.remove('is-playing');
    });
  };

  const playEffect = async (effect, nextEffect) => {
    const intro = effect.querySelector('.sidebar-effect-intro');
    const loop = effect.querySelector('.sidebar-effect-loop');
    const loopStart = Number(effect.dataset.loopStart);
    const displayDuration = Number(effect.dataset.displayDuration);

    restartImage(intro, effect.dataset.introSrc);
    loop.removeAttribute('src');
    loop.classList.remove('is-playing');
    effect.classList.add('is-active');
    publishEffect(effect, displayDuration);

    window.setTimeout(() => {
      preloadImage(effect.dataset.loopSrc);
      preloadImage(nextEffect?.dataset.introSrc);
      preloadImage(nextEffect?.dataset.loopSrc);
      preloadImage(nextEffect?.dataset.decorationSrc);
    }, 1000);

    const loopTimer = window.setTimeout(() => {
      restartImage(loop, effect.dataset.loopSrc);
      loop.classList.add('is-playing');
    }, loopStart);

    await wait(Math.max(0, displayDuration - fadeLeadDuration));

    const completions = publishEnding(effect);
    const profileFade = finishEffect(effect);

    await Promise.all([
      wait(fadeLeadDuration),
      profileFade,
      Promise.allSettled(completions)
    ]);

    window.clearTimeout(loopTimer);
    document.documentElement.dataset.sidebarProfilePhase = 'rest';
    await wait(restDuration);
  };

  const run = async () => {
    let slot = 0;
    let effect = effectForSlot(slot);

    while (effect && document.documentElement.contains(root)) {
      const nextSlot = (slot + 1) % slotCount;
      const nextEffect = effectForSlot(nextSlot);

      await playEffect(effect, nextEffect);
      slot = nextSlot;
      effect = nextEffect;
    }
  };

  void run();
})();
