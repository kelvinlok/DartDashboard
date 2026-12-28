async page => {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const players = ['Alex', 'Sam', 'Kai', 'Remy'].map(name => ({ id: name, name }));
  const [a, b, c, d] = players;
  const game = (day, lineup, totals) => ({
    id: 'game-' + day, startedAt: `2026-01-0${day}T12:00:00Z`, players: lineup,
    bestOf: 1, out: 'straight', abandoned: false,
    visits: totals.map(total => ({ total, darts: 3, double: false, bust: false })),
  });
  const matches = [
    game(1, [a, b], [180, 20, 121]), game(2, [a, b], [180, 30, 121]),
    game(3, [b, a], [180, 0, 121]), game(4, [c, a], [180, 100, 121]),
    game(5, [a, d], [60, 30]),
  ];
  const previous = await page.evaluate(() => localStorage.getItem('oche.301.v1'));
  const viewport = page.viewportSize();
  try {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.evaluate(data => localStorage.setItem('oche.301.v1', JSON.stringify(data)),
      { version: 1, players, matches, currentId: 'game-5' });
    await page.reload();
    await page.locator('[data-tab="players"]').first().click();
    const profiles = page.locator('.profile');
    assert(await profiles.count() === 4, 'All fixture players loaded');
    const charts = profiles.locator('svg.trend-plot');
    assert(await charts.count() === 6, 'Two plots for each player with completed games');
    assert(await charts.evaluateAll(plots => plots.every(p => !/NaN|Infinity|undefined/.test(p.outerHTML))), 'Finite chart coordinates');
    assert(await profiles.nth(2).locator('svg.trend-plot').count() === 2, 'Single-game plots are present');
    assert(await profiles.nth(3).locator('svg.trend-plot').count() === 0, 'Unfinished games do not create points');
    const values = i => profiles.nth(i).locator('.player-trends').evaluate(el =>
      ['win', 'noob', 'points'].map(key => parseFloat(el.querySelector('.trend-' + key + ' strong').textContent)).join(','));
    assert(await values(2) === '100,0,150.5', 'Single-game player has all three values');
    const range = profiles.first().locator('.player-trends input[type=range]');
    assert(await range.inputValue() === '4' && await values(0) === '50,50,117', 'Latest totals use six visits in four completed games');
    await range.press('Home');
    assert(await range.inputValue() === '1' && await values(0) === '100,0,150.5', 'Home shows the first game');
    await range.press('End');
    assert(await range.inputValue() === '4' && await values(0) === '50,50,117', 'End restores the latest game');
    const plot = charts.first();
    assert(await plot.locator('polyline').first().evaluate(line => line.points.numberOfItems) === 4, 'One win rate point per completed match');
    const box = await plot.boundingBox();
    await page.mouse.move(box.x + box.width / 3, box.y + box.height / 2);
    assert(await range.inputValue() === '2' && await values(0) === '100,0,150.5', 'Hover updates both plots at game two');
    await page.mouse.move(0, 0);
    assert(await range.inputValue() === '4', 'Leaving the plot returns to the latest game');
    await page.setViewportSize({ width: 390, height: 844 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No mobile page overflow');
    assert(await charts.evaluateAll(plots => plots.every(p => p.getBoundingClientRect().width > 0)), 'Mobile plots remain visible');
    return 'Player trends passed for different history lengths, keyboard navigation and mobile layout.';
  } finally {
    await page.evaluate(old => old === null ? localStorage.removeItem('oche.301.v1') : localStorage.setItem('oche.301.v1', old), previous);
    if (viewport) await page.setViewportSize(viewport);
    await page.reload();
  }
}
