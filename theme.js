(() => {
  const key = 'deskora-theme';
  const preferred = () => matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const apply = value => {
    const theme = value === 'dark' ? 'dark' : 'light';
    const language = localStorage.getItem('deskora-language') || document.documentElement.lang || 'en';
    document.documentElement.dataset.theme = theme;
    document.querySelectorAll('[data-theme-toggle]').forEach(button => {
      button.setAttribute('aria-pressed', String(theme === 'dark'));
      button.setAttribute('aria-label', language === 'ar'
        ? `التبديل إلى الوضع ${theme === 'dark' ? 'الفاتح' : 'الداكن'}`
        : `Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`);
      button.textContent = theme === 'dark' ? '☼' : '◐';
    });
  };
  apply(localStorage.getItem(key) || preferred());
  window.addEventListener('storage', event => {
    if (event.key === key) apply(event.newValue || preferred());
    if (event.key === 'deskora-language') apply(localStorage.getItem(key) || preferred());
  });
  window.addEventListener('deskora:languagechange', () => apply(localStorage.getItem(key) || preferred()));
  document.addEventListener('click', event => {
    if (!event.target.closest('[data-theme-toggle]')) return;
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem(key, next);
    apply(next);
  });
})();
