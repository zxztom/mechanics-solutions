/* Guide links still work if the optional tutor is unavailable. */
document.addEventListener('click', event => {
  const link = event.target.closest?.('a[data-ask-tutor]');
  if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey ||
      event.metaKey || event.shiftKey || event.altKey) return;
  const launcher = document.getElementById('mechanics-tutor');
  if (launcher) {
    event.preventDefault();
    launcher.dispatchEvent(new Event('mechanicsopen'));
  }
});
