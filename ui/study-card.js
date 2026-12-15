/* Keep the original markup for chapters 1–4. Later chapters read like a
   printed solution, with ordinary headings even for nested hints and diagrams.
   Moving the existing nodes preserves formula markup, source IDs and links. */
function presentStudyCard(article, card, catalog, loadCheck, onCheckReady) {
  const continuous = card.ch >= 5;
  formatStudyCard(article, card, catalog, loadCheck, continuous, onCheckReady);
  if (!continuous) return;
  article.classList.add('study-continuous');
  for (const fold of article.querySelectorAll('details')) {
    const section = document.createElement('section');
    for (const attr of fold.attributes) {
      if (attr.name !== 'open') section.setAttribute(attr.name, attr.value);
    }
    const summary = fold.querySelector(':scope > summary');
    if (summary) {
      const level = fold.parentElement === article ? 'h2' : 'h3';
      const heading = summary.querySelector(':scope > h2') || document.createElement(level);
      if (!heading.parentElement) heading.append(...summary.childNodes);
      if (heading.textContent === '展开自检参考') heading.textContent = '自检参考';
      if (fold.dataset.studySection === 'diagram') heading.textContent = '装置示意图（含分析标记）';
      heading.classList.add('reading-heading');
      summary.replaceWith(heading);
    }
    section.append(...fold.childNodes);
    fold.replaceWith(section);
  }
}

function formatStudyCard(article, card, catalog, loadCheck, continuous, onCheckReady) {
  article.classList.add('study-card', 'study-' + card.kind);
  // An inline-block formula can leave a Chinese comma or full stop on the next
  // line. Earlier chapters already keep such punctuation in the formula row.
  for (const math of article.querySelectorAll('.inline-math:not(.prose-display)')) {
    const next = math.nextSibling;
    if (next?.nodeType !== Node.TEXT_NODE) continue;
    const marks = next.textContent.match(/^[，。；：、！？）】]+/);
    const row = math.lastElementChild;
    if (!marks || !row?.matches('.math-row')) continue;
    const punctuation = document.createElement('span');
    punctuation.className = 'math-punct';
    punctuation.textContent = marks[0];
    row.append(punctuation);
    next.deleteData(0, marks[0].length);
  }

  if (card.kind === 'reference') {
    for (const section of article.querySelectorAll('.check-answer')) {
      const exercise = catalog.get(section.id.slice('check-'.length));
      if (!exercise) continue;
      const detail = document.createElement('details');
      detail.id = section.id;
      detail.className = 'check-answer study-extension';
      detail.dataset.studySection = detail.id;
      const summary = document.createElement('summary');
      const number = document.createElement('span');
      number.className = 'check-number';
      number.textContent = exercise.id;
      summary.append(number, exercise.title);
      const back = section.querySelector('a[data-target^="self-"]');
      if (back) {
        back.textContent = '返回 ' + exercise.id + ' 自检题';
        back.classList.add('study-action');
      }
      section.querySelector(':scope > h2')?.remove();
      detail.append(summary, ...section.childNodes);
      section.replaceWith(detail);
    }
    return;
  }

  article.querySelector(':scope > .eyebrow')?.remove();
  if (card.kind === 'intro') {
    const source = article.querySelector(':scope > .knowledge-source');
    if (source) article.append(source);
    const index = article.querySelector('.section-review-index');
    const instruction = index?.querySelector(':scope > p');
    if (instruction?.textContent === '选一节看主线、公式和例题。读完试着回答节末自检。') instruction.remove();
    const formula = index?.querySelector('.section-formula-link');
    if (formula) {
      formula.textContent = '本章公式表';
      formula.classList.add('study-action');
    }
    return;
  }
  if (card.kind !== 'problem') return;

  const title = article.querySelector(':scope > h1');
  title.dataset.exercise = card.id;
  title.querySelector('.problem-number')?.remove();
  const statement = article.querySelector('.statement');
  statement.setAttribute('aria-label', '题目');
  statement.querySelector(':scope > h2')?.remove();

  const labels = ['提示一 · 解题方向', '提示二 · 怎样列式', '解题思路与推导', '最终答案'];
  if (continuous) labels[2] = '解题思路与完整推导';
  for (const step of article.querySelectorAll(':scope > .learning-step')) {
    const heading = document.createElement('h2');
    heading.textContent = labels[Number(step.dataset.learningLevel) - 1];
    step.querySelector('summary').replaceChildren(heading);
  }

  // Keep topic-specific headings, including any embedded math or anchor IDs.
  // Older chapters place generic editorial headings right above those headings.
  const explanation = article.querySelector('[data-learning-level="3"] > .stage-body');
  for (const [name, label] of [['teaching-before', '解题思路'], ['key-steps', '关键步骤拆解'], ['solution', '逐步推导'], ['review', '方法复盘']]) {
    const heading = explanation.querySelector('.' + name + ' > h2:first-child');
    if (!heading) continue;
    const next = heading.nextElementSibling;
    if (next?.matches('h3,h4')) {
      if (next.textContent.startsWith(label + '｜') && next.firstChild?.nodeType === Node.TEXT_NODE) {
        next.firstChild.textContent = next.firstChild.textContent.slice(label.length + 1);
      }
      heading.remove();
    } else {
      heading.textContent = label;
    }
  }
  const answer = article.querySelector('.answer');
  const answerHeading = answer?.querySelector(':scope > h2');
  if (answerHeading?.textContent === '最终答案｜' + card.id) answerHeading.remove();

  const reviewLinks = article.querySelectorAll('.chapter-review');
  const footer = document.createElement('footer');
  footer.className = 'study-footer';
  const review = reviewLinks[0];
  if (review) {
    const link = review.querySelector('a');
    link.textContent = '本章知识点与公式表';
    link.classList.add('study-action');
    footer.append(review);
    for (const copy of [...reviewLinks].slice(1)) {
      if (copy.querySelector('a')?.dataset.card === link.dataset.card) copy.remove();
    }
  }
  const guide = article.querySelector('.learning-guide');
  if (!continuous) {
    const reset = guide.querySelector('[data-reset-learning]');
    reset.textContent = '收起全部';
    footer.append(reset);
  }
  guide.remove();

  // Move the exercise, its targeted reference link and its original anchor
  // together so returning from the reference opens only the self-check.
  const self = explanation.querySelector('.selftest, section[id^="self-"]');
  if (self) {
    const detail = document.createElement('details');
    detail.id = 'self-' + card.id;
    detail.className = 'study-extension independent-check';
    detail.dataset.studySection = detail.id;
    const summary = document.createElement('summary');
    const heading = document.createElement('h2');
    heading.textContent = '独立自检';
    summary.append(heading);
    const body = document.createElement('div');
    body.className = 'stage-body';
    const sourceHeading = self.querySelector(':scope > h2, :scope > h3');
    if (['独立自检｜合上解答再试一次', '合上讲解，自己解释'].includes(sourceHeading?.textContent)) sourceHeading.remove();
    const subtitle = self.querySelector(':scope > h3');
    if (subtitle?.textContent === '独立自检') subtitle.remove();
    else if (subtitle?.firstChild?.nodeType === Node.TEXT_NODE) {
      subtitle.firstChild.textContent = subtitle.firstChild.textContent.replace(/^独立自检｜/, '');
    }
    // The print edition directs the reader to the back of the book. The
    // corresponding reference is a direct link in this edition.
    for (const paragraph of self.querySelectorAll('p')) {
      const tail = paragraph.lastChild;
      if (tail?.nodeType === Node.TEXT_NODE) tail.textContent = tail.textContent.replace(/参考见书后(?:自检\s*\d+-\d+)?。\s*$/, '');
    }
    const following = self.nextElementSibling;
    body.append(...self.childNodes);
    if (following?.matches('.self-link')) {
      following.removeAttribute('id');
      body.append(following);
    }
    self.remove();
    const check = body.querySelector('a[data-target^="check-"]');
    if (check) {
      const solution = document.createElement(continuous ? 'section' : 'details');
      solution.className = 'inline-check';
      const toggle = document.createElement(continuous ? 'h3' : 'summary');
      toggle.textContent = continuous ? '自检参考' : '查看自检参考';
      const content = document.createElement('div');
      content.className = 'inline-check-content';
      if (!continuous) content.setAttribute('aria-live', 'polite');
      solution.append(toggle, content);
      const wrapper = check.closest('.self-link') || check;
      const parent = wrapper.parentElement;
      if (continuous && parent.matches('p') && parent.textContent.trim() === wrapper.textContent.trim()) {
        parent.replaceWith(solution);
      } else {
        wrapper.replaceWith(solution);
      }
      if (continuous) showCheck();
      else solution.addEventListener('toggle', () => {
        if (solution.open && !content.hasChildNodes()) showCheck();
        toggle.textContent = solution.open ? '收起自检参考' : '查看自检参考';
      });
      async function showCheck() {
        content.textContent = '正在加载参考…';
        try {
          const answer = await loadCheck(check.dataset.card, check.dataset.target);
          content.replaceChildren(...answer.childNodes);
          if (continuous && content.isConnected) onCheckReady?.();
        } catch {
          const retry = document.createElement('button');
          retry.type = 'button';
          retry.className = 'study-action';
          retry.textContent = '重新加载参考';
          retry.onclick = showCheck;
          content.replaceChildren('暂时未能加载。', retry);
        }
      }
    }
    detail.append(summary, body);
    article.append(detail);
  }
  article.append(footer);
}

async function findStudyCheck(readCard, cardId, targetId) {
  const data = document.createElement('template');
  data.innerHTML = await readCard(cardId);
  const answer = data.content.querySelector('#' + CSS.escape(targetId));
  if (!answer) throw new Error('Missing reference ' + targetId);
  answer.querySelector(':scope > h2')?.remove();
  for (const back of answer.querySelectorAll('a[data-target^="self-"]')) {
    const wrapper = back.parentElement;
    if (wrapper.matches('p') && wrapper.textContent.trim() === back.textContent.trim()) wrapper.remove();
    else back.remove();
  }
  return answer;
}
