(() => {
  const key = 'deskora-theme';
  const preferred = () => matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const apply = value => {
    const theme = value === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    document.querySelectorAll('[data-theme-toggle]').forEach(button => {
      button.setAttribute('aria-pressed', String(theme === 'dark'));
      button.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`);
      button.textContent = theme === 'dark' ? '☼' : '◐';
    });
  };
  apply(localStorage.getItem(key) || preferred());
  window.addEventListener('storage', event => { if (event.key === key) apply(event.newValue || preferred()); });
  document.addEventListener('click', event => {
    if (!event.target.closest('#loginThemeToggle')) return;
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem(key, next);
    apply(next);
  });
})();
