(() => {
  'use strict';
  const panel = document.getElementById('class-homework');
  const status = document.getElementById('class-homework-status');
  const items = document.getElementById('class-homework-items');
  if (!panel || !status || !items) return;
  const cards = new Map(JSON.parse(document.getElementById('reader-catalog').textContent).cards.filter(c => c.kind === 'problem').map(c => [c.id, c.title]));
  const isHome = () => { panel.hidden = !['', '#', '#home', '#class-homework'].includes(location.hash); };
  addEventListener('hashchange', isHome);
  isHome();
  (async () => {
    try {
      const response = await fetch('./class-homework.json', {cache:'no-store', credentials:'omit'});
      if (!response.ok) throw Error();
      const work = await response.json();
      if (!work || !Array.isArray(work.questions) || !work.questions.length) throw Error();
      status.textContent = work.title + (work.due ? ' · 截止 ' + work.due : '');
      for (const id of [...new Set(work.questions)]) {
        if (typeof id !== 'string' || !/^[1-9]-[1-9]\d{0,2}$/.test(id)) continue;
        const li = document.createElement('li');
        if (cards.has(id)) {
          const anchor = document.createElement('a');
          anchor.href = '#' + id;
          anchor.textContent = id + ' ' + cards.get(id);
          li.append(anchor);
        } else {
          li.textContent = id + '（讲义未收录）';
        }
        items.append(li);
      }
      if (!items.children.length) throw Error();
    } catch {
      status.textContent = '暂时读不到最新作业，请以学习通通知为准。';
    }
  })();
})();
