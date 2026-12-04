/* Калькулятор ипотеки (аннуитет). Работает с любым .mcalc на странице.
   Если на странице есть форма #leadForm - кнопка прокручивает к ней и пишет расчёт в #comment.
   Если формы нет - расчёт кладётся в sessionStorage и открывается главная с формой. */
(() => {
  const STORE_KEY = 'anjieCalc';
  const MARK = 'Расчёт ипотеки:';

  const num = s => {
    const v = parseFloat(String(s).replace(/\s| | /g, '').replace(',', '.').replace(/[^\d.]/g, ''));
    return Number.isFinite(v) ? v : 0;
  };
  const money = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const years = n => {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return n + ' год';
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return n + ' года';
    return n + ' лет';
  };

  // Аннуитетный платёж: S * r / (1 - (1 + r)^-n), r - месячная ставка
  const annuity = (loan, ratePct, months) => {
    if (loan <= 0 || months <= 0) return 0;
    const r = ratePct / 100 / 12;
    if (r === 0) return loan / months;
    return loan * r / (1 - Math.pow(1 + r, -months));
  };

  const fillComment = text => {
    const form = document.getElementById('leadForm');
    const comment = form && form.querySelector('#comment');
    if (!comment) return false;
    const rest = comment.value.split('\n').filter(l => l.trim() && !l.startsWith(MARK)).join('\n');
    comment.value = text + (rest ? '\n' + rest : '');
    return true;
  };

  const scrollToForm = () => {
    const target = document.getElementById('contact') || document.getElementById('leadForm');
    if (!target) return;
    const top = target.getBoundingClientRect().top + window.scrollY - 72;
    window.scrollTo({ top, behavior: 'smooth' });
    const name = document.getElementById('name');
    if (name) setTimeout(() => name.focus({ preventScroll: true }), 700);
  };

  document.querySelectorAll('.mcalc').forEach(root => {
    const $ = s => root.querySelector(s);
    const price = $('[data-f="price"]');
    const priceRange = $('[data-f="priceRange"]');
    const down = $('[data-f="down"]');
    const downUnit = $('[data-f="downUnit"]');
    const term = $('[data-f="term"]');
    const termRange = $('[data-f="termRange"]');
    const rate = $('[data-f="rate"]');
    const out = {
      pay: $('[data-o="pay"]'),
      loan: $('[data-o="loan"]'),
      over: $('[data-o="over"]'),
      total: $('[data-o="total"]'),
      downInfo: $('[data-o="downInfo"]'),
      warn: $('[data-o="warn"]'),
    };
    let mode = 'pct';
    let last = null;

    const formatMoneyInput = input => {
      const v = num(input.value);
      input.value = v ? money(v) : '';
    };

    const calc = () => {
      const P = num(price.value);
      const d = num(down.value);
      const downRub = mode === 'pct' ? P * Math.min(d, 100) / 100 : Math.min(d, P);
      const downPct = P > 0 ? downRub / P * 100 : 0;
      const yrs = Math.max(1, Math.min(40, Math.round(num(term.value)) || 1));
      const r = Math.min(50, num(rate.value));
      const loan = Math.max(0, P - downRub);
      const months = yrs * 12;
      const pay = annuity(loan, r, months);
      const total = pay * months;
      const over = Math.max(0, total - loan);

      out.pay.textContent = money(pay) + ' ₽';
      out.loan.textContent = money(loan) + ' ₽';
      out.over.textContent = money(over) + ' ₽';
      out.total.textContent = money(total) + ' ₽';
      out.downInfo.textContent = mode === 'pct'
        ? '= ' + money(downRub) + ' ₽'
        : '= ' + (Math.round(downPct * 10) / 10).toString().replace('.', ',') + '% от стоимости';

      let warn = '';
      if (!P) warn = 'Укажите стоимость квартиры.';
      else if (loan <= 0) warn = 'Взнос покрывает всю стоимость: кредит не нужен.';
      else if (!r) warn = 'Ставка 0%: показан платёж без процентов.';
      out.warn.textContent = warn;

      last = { P, downRub, downPct, yrs, r, loan, pay, over };
    };

    const setMode = m => {
      if (m === mode) return;
      const P = num(price.value);
      const d = num(down.value);
      if (m === 'rub') down.value = money(P * d / 100);
      else down.value = P ? String(Math.round(d / P * 1000) / 10).replace('.', ',') : '0';
      mode = m;
      downUnit.querySelectorAll('button').forEach(b => {
        const on = b.dataset.mode === m;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      root.querySelector('[data-o="downSuffix"]').textContent = m === 'pct' ? '%' : '₽';
      calc();
    };

    price.addEventListener('input', () => {
      if (priceRange) priceRange.value = Math.min(num(price.value), +priceRange.max);
      calc();
    });
    price.addEventListener('blur', () => formatMoneyInput(price));
    priceRange?.addEventListener('input', () => { price.value = money(priceRange.value); calc(); });
    down.addEventListener('input', calc);
    down.addEventListener('blur', () => { if (mode === 'rub') formatMoneyInput(down); });
    term.addEventListener('input', () => { if (termRange) termRange.value = num(term.value); calc(); });
    termRange?.addEventListener('input', () => { term.value = termRange.value; calc(); });
    rate.addEventListener('input', calc);
    downUnit.querySelectorAll('button').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));

    $('[data-f="go"]').addEventListener('click', () => {
      if (!last) calc();
      const c = last;
      const pct = (Math.round(c.downPct * 10) / 10).toString().replace('.', ',');
      const text = `${MARK} квартира ${money(c.P)} ₽, взнос ${money(c.downRub)} ₽ (${pct}%), срок ${years(c.yrs)}, ставка ${String(c.r).replace('.', ',')}%. `
        + `Платёж около ${money(c.pay)} ₽/мес, кредит ${money(c.loan)} ₽. Хочу подобрать новостройку под этот платёж.`;
      if (fillComment(text)) {
        scrollToForm();
      } else {
        try { sessionStorage.setItem(STORE_KEY, text); } catch (e) { /* приватный режим */ }
        window.location.href = root.dataset.formUrl || 'index.html#contact';
      }
    });

    calc();
  });

  // Пришли с другой страницы с готовым расчётом
  try {
    const saved = sessionStorage.getItem(STORE_KEY);
    if (saved && fillComment(saved)) {
      sessionStorage.removeItem(STORE_KEY);
      if (location.hash === '#contact') setTimeout(scrollToForm, 300);
    }
  } catch (e) { /* ignore */ }
})();
