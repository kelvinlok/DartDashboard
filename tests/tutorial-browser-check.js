async page => {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const click = selector => page.locator(selector).click();
  const pressed = selector => page.locator(selector).getAttribute('aria-pressed');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await page.locator('#stage3d').waitFor();
  assert(await pressed('#play-btn') === 'false', 'Reduced motion should start paused');
  const pausedAt = await page.inputValue('#scrubber');
  await click('[data-tip="soft"]');
  assert(await page.innerText('#oche-distance') === '2.44 m', 'Wrong soft-tip distance');
  assert(await page.inputValue('#scrubber') === pausedAt, 'Changing darts moved the scrubber');
  for (const lesson of ['stance', 'grip', 'aim', 'throw']) {
    await click('[data-module="' + lesson + '"]');
    assert(await page.locator('#coach-title').innerText(), 'Lesson needs a title');
    if (lesson === 'grip') {
      for (const count of [2, 4, 3]) {
        const selector = '[data-grip="' + count + '"]';
        await click(selector);
        assert(await pressed(selector) === 'true', 'Grip selection failed');
      }
    }
    await click('#mistake-btn');
    assert(await page.locator('#phase-live-box').evaluate(el => el.classList.contains('mistake')), 'Missing comparison');
    await click('#mistake-btn');
  }
  assert(await pressed('[data-tip="soft"]') === 'true', 'Tip changed between lessons');
  await click('[data-tip="steel"]');
  assert(await page.innerText('#oche-distance') === '2.37 m', 'Wrong steel-tip distance');
  for (const view of ['side', 'rear', 'top', 'default']) {
    const selector = '[data-cam="' + view + '"]';
    await click(selector);
    assert(await pressed(selector) === 'true', 'Camera selection failed');
  }
  // Inspect the actual skinned vertices in dart coordinates. A finger pad
  // should meet the 4.85 mm barrel without crossing the centre or floating.
  const failures = await page.evaluate(() => {
    const saved = { ...state };
    const errors = [];
    // Run geometry checks without submitting dozens of GPU frames.
    const canvas = document.createElement('canvas');
    Object.defineProperties(canvas, {clientWidth:{value:400}, clientHeight:{value:300}});
    const draw = createStudio(canvas, {
      setSize() {}, setPixelRatio() {},
      render(root) { root.updateMatrixWorld(true); }
    });
    try {
      state.module = 'throw';
      for (const tip of ['steel', 'soft']) {
        const soft = tip === 'soft';
        state.tip = tip;
        state.t = 0.8;
        state.mistake = false;
        const scene = draw(state, currentTheme);
        const face = scene.getObjectByName('Board').position.x;
        const point = scene.getObjectByName(soft ? 'Soft point' : 'Steel point');
        const end = new THREE.Vector3(0, soft ? 0.013 : -0.018, 0).applyMatrix4(point.matrixWorld);
        if (face !== (soft ? 2.44 : 2.37) || !point.visible ||
            Math.abs(end.x - face - 0.004) > 0.001 || Math.abs(end.y - 1.833) > 0.004) {
          errors.push('Incorrect point or board impact for ' + tip);
        }
        for (const count of [2, 3, 4]) {
          state.gripStyle = count;
          for (const mistake of [false, true]) {
            state.mistake = mistake;
            for (const offset of [0, 2, 6, 10, 14, 18, 24, 32]) {
              state.t = (593 + offset) / 1000;
              const scene = draw(state, currentTheme);
              const palm = scene.getObjectByName('Throwing hand');
              const dart = scene.getObjectByName('Dart');
              const local = dart.matrixWorld.clone().invert().multiply(palm.matrixWorld);
              const positions = palm.geometry.attributes.position;
              const nearest = Array(5).fill(Infinity);
              const p = new THREE.Vector3();
              for (let i = 0; i < positions.count; i++) {
                p.fromBufferAttribute(positions, i).applyMatrix4(local).multiplyScalar(1000);
                if (p.x < -95 || p.x > (soft ? 50 : 58)) continue;
                const r = p.x < -53 ? 17 : p.x < -24.5 ? 2.8 : p.x > 24.5 ? (soft ? 3 - (p.x - 24) * 1.95 / 26 : 1.5) : 4.85;
                const clearance = Math.hypot(p.y, p.z) - r;
                if (clearance < -0.6) {
                  errors.push(`Dart clipping at ${state.t} with ${count} fingers`);
                  break;
                }
                if (!offset && Math.abs(p.x) <= 24.5) {
                  for (const [bone, weight] of handMesh.weights[i]) {
                    const digit = Math.floor(bone / 3);
                    if (weight > 0.4) nearest[digit] = Math.min(nearest[digit], clearance);
                  }
                }
              }
              if (!offset && nearest.some((gap, i) => i < count ? gap > 0.6 : gap < 1)) {
                errors.push(`Wrong contacts for ${count} fingers (${nearest.join(', ')})`);
              }
            }
          }
        }
      }
    } finally {
      Object.assign(state, saved);
    }
    return errors;
  });
  assert(!failures.length, failures.join('\n'));

  await click('#zoom-in');
  await click('#cam-reset');
  await click('#guides-btn');
  await click('[data-jump="0.593"]');
  assert(await page.inputValue('#scrubber') === '593', 'Release seek failed');
  await click('[data-speed="1"]');
  await click('#play-btn');
  await page.waitForFunction(() => document.querySelector('#scrubber').value !== '593');
  await click('#play-btn');
  const theme = await page.locator('html').getAttribute('data-theme');
  await click('#theme-toggle');
  assert(await page.locator('html').getAttribute('data-theme') !== theme, 'Theme did not change');
  await click('#theme-toggle');
  await click('[data-miss="scatter"]');
  await click('[data-demo-mistake="true"]');
  assert(await page.locator('[data-module="stance"]').getAttribute('aria-selected') === 'true', 'Wrong comparison lesson');
  for (const width of [320,390,768,1024,1360]) {
    await page.setViewportSize({ width, height: 850 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Overflow at ' + width);
  }
}
