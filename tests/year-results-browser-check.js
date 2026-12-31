async source => {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const context = await source.context().browser().newContext({
    timezoneId: 'Asia/Hong_Kong', reducedMotion: 'reduce', viewport: { width: 1440, height: 1000 },
  });
  try {
    const page = await context.newPage();
    await page.clock.install({ time: new Date('2026-12-31T23:59:00+08:00') });
    await page.goto(source.url());
    const saved = () => page.evaluate(() => localStorage.getItem('oche.301.v1'));
    const data = JSON.parse(await saved()), board = data.matches[0];
    data.matches.unshift({
      ...board, id: 'previous', players: [...board.players].reverse(),
      visits: [180, 20, 121].map(total => ({ total, darts: 3, double: false, bust: false })),
    });
    await page.evaluate(data => localStorage.setItem('oche.301.v1', JSON.stringify(data)), data);
    await page.reload();
    const tab = name => page.locator('.nav [data-tab="' + name + '"]').click();
    const year = page.locator('#results-year'), profiles = page.locator('.profile');
    const stats = async () => (await profiles.first().locator('.profile-stats strong').allTextContents()).join(',');
    const trends = async () => (await profiles.first().locator('.trend-legend strong').allTextContents()).join(',');
    const history = async () => (await page.locator('.history-item').evaluateAll(items => items.map(item => item.dataset.id))).join(',');

    // Both instants are in 2026 in UTC. The empty board predates the local new year.
    await tab('players');
    assert(await year.inputValue() === '2026' && await stats() === '1,0,1,20.0', 'December shows the year about to end');
    await page.clock.fastForward(120000);
    assert(await year.inputValue() === '2027' && await stats() === '0,0,0,—' && !await trends(), 'Fresh year starts empty');
    assert((await profiles.nth(1).locator('[data-action="dart-armory"]').textContent()).includes('Copperhead'), 'Dart unlocks carry over');
    await tab('history');
    assert(await year.inputValue() === '2027' && !await history(), 'No old results or unplayed boards in the new year');

    await tab('match');
    const hit = code => page.locator('.board-segment[data-inner="false"][data-code="' + code + '"]').click();
    const next = () => page.locator('.board-turn-callout [data-action="next-player"]').click();
    await hit('T20');
    await tab('players');
    assert(await stats() === '0,0,0,180.0' && !await trends(), 'First pending dart belongs to the new year');
    await tab('match');
    await hit('T20'); await hit('T20'); await next();
    await hit('S10'); await hit('S10'); await hit('S10'); await next();
    await hit('T20'); await hit('T20'); await hit('S1');

    const beforeFiltering = await saved();
    await tab('players');
    assert(await stats() === '1,1,0,150.5' && await trends() === '100%,0%,150.5,150.5', 'New charts start at game one');
    await year.selectOption('2026');
    assert(await stats() === '1,0,1,20.0' && await trends() === '0%,100%,20.0,20.0', 'Prior year keeps its own figures');
    assert((await profiles.first().locator('.profile-identity small').textContent()).endsWith('20'), 'Best visit is year-specific');
    await tab('history');
    assert(await year.inputValue() === '2026' && await history() === 'previous', 'History shares the selected year');
    await year.selectOption('2027');
    assert(await history() === board.id, 'Only the new game appears in 2027');
    await year.selectOption('all');
    assert(await history() === board.id + ',previous', 'All years shows both matches');
    await tab('players');
    assert(await stats() === '2,1,1,107.0' && await trends() === '50%,50%,107.0,107.0', 'All years combines both games');
    assert(await saved() === beforeFiltering, 'Browsing results never changes saved games');
    await year.selectOption('2026');
    await tab('match');
    await page.locator('.winner-panel [data-tab="history"]').click();
    assert(await year.inputValue() === '2027' && await history() === board.id, 'Winner link opens the finished match’s year');
    await year.selectOption('2026');
    await page.locator('.history-item').click();
    assert((await page.locator('#dialog').textContent()).includes('2026'), 'Details identify the selected match year');
    await page.locator('[data-action="delete-match"]').click();
    await page.locator('[data-action="confirm-delete-match"]').click();
    assert(await year.inputValue() === '2027' && !await year.locator('option[value="2026"]').count(), 'Deleting the last old game restores the current year');
    assert(await history() === board.id, 'Deleting a historical match leaves this year intact');

    // A board with a dart already thrown stays in its original year, even across a reload.
    data.matches = [{ ...board, pending: ['T20'] }];
    await page.evaluate(data => localStorage.setItem('oche.301.v1', JSON.stringify(data)), data);
    await page.reload();
    await hit('S10');
    await tab('players');
    assert(await year.inputValue() === '2027' && await stats() === '0,0,0,—', 'An overnight game does not leak into the new year');
    await year.selectOption('2026');
    assert(await stats() === '0,0,0,105.0', 'Both sides of midnight count in the start year');
    return 'Annual stats, local rollover, lifetime rewards, and match history passed.';
  } finally {
    await context.close();
  }
}
