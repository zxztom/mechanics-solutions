// Follow the normal fragment link, then leave focus on the selected section.
const contents = document.querySelector('.toc details');
contents.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const section = document.getElementById(link.hash.slice(1));
  if (!section) return;
  contents.open = false;
  const heading = section.querySelector('h2');
  heading.tabIndex = -1;
  requestAnimationFrame(() => heading.focus({preventScroll:true}));
});
contents.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !contents.open) return;
  contents.open = false;
  contents.querySelector('summary').focus({preventScroll:true});
});
