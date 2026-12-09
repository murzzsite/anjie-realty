// Кнопка «Получить подборку»: подставляет выбранное предложение (и метку источника) в комментарий формы и прокручивает к ней.
(() => {
  const utm = (location.search.match(/[?&]utm_source=([\w-]{1,16})/) || [])[1];
  document.querySelectorAll('[data-offer]').forEach(btn => {
    btn.addEventListener('click', () => {
      const form = document.getElementById('leadForm');
      const comment = form && form.querySelector('#comment');
      if (!comment) return;
      comment.value = btn.dataset.offer + (utm ? ' Источник: ' + utm + '.' : '');
      const target = document.getElementById('contact') || form;
      const top = target.getBoundingClientRect().top + window.scrollY - 72;
      window.scrollTo({ top, behavior: 'smooth' });
      const name = form.querySelector('#name');
      if (name) setTimeout(() => name.focus({ preventScroll: true }), 500);
    });
  });
})();
