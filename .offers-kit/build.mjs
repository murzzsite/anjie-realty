// Блок «Выгодные предложения» + страница для соцсетей.
// Данные берутся ТОЛЬКО из offers-data.json (цифры клиента).
//   "ready": false -> собирается закрытая страница offers-preview.html (noindex, пометка «черновик»), на боевой сайт ничего не попадает.
//   "ready": true  -> после проверки данных: блок на главной, страница /vygodnye-predlozheniya/, пункт меню, sitemap, предпросмотр удаляется.
// Запуск: node .offers-kit/build.mjs   (из папки сайта). Потом: node .blog-kit/build.mjs (обновит sitemap) и git push.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SITE = 'https://murzzsite.github.io/anjie-realty';
const SLUG = 'vygodnye-predlozheniya';
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const wr = (f, s) => { fs.mkdirSync(path.dirname(path.join(ROOT, f)), { recursive: true }); fs.writeFileSync(path.join(ROOT, f), s); };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const money = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

const data = JSON.parse(rd('offers-data.json'));
const down = data.downPct || 20, years = data.termYears || 30;

// аннуитет: как в calc.js
function payment(price, ratePct) {
  const loan = price * (1 - down / 100);
  const r = ratePct / 100 / 12, n = years * 12;
  if (r === 0) return loan / n;
  return loan * r / (1 - Math.pow(1 + r, -n));
}
const filled = it => it && it.name && !/^название/i.test(it.name) && it.priceFrom > 0 && it.rate > 0 && it.layout;

function validate() {
  const errs = [];
  if (!Array.isArray(data.items) || data.items.length !== 3) errs.push('нужно ровно 3 ЖК в items');
  (data.items || []).forEach((it, i) => {
    const p = `ЖК ${i + 1}: `;
    if (!it.name || /^название/i.test(it.name)) errs.push(p + 'нет названия');
    if (!(it.priceFrom >= 500000 && it.priceFrom <= 200000000)) errs.push(p + 'цена от (в рублях, число) не заполнена или нереальна');
    if (!(it.rate > 0 && it.rate <= 30)) errs.push(p + 'ставка (число в %) не заполнена');
    if (!it.layout) errs.push(p + 'нет планировки (тип и метраж)');
    if (!it.image || !fs.existsSync(path.join(ROOT, it.image))) errs.push(p + 'нет файла фото ' + it.image);
  });
  if (!data.updated || !/^\d{4}-\d{2}-\d{2}$/.test(data.updated)) errs.push('поле updated (дата актуальности, ГГГГ-ММ-ДД) не заполнено');
  return errs;
}

const ruDate = iso => { const [y, m, d] = iso.split('-'); return `${d}.${m}.${y}`; };

function card(it, i, pre, draft) {
  const ok = filled(it);
  const name = ok ? esc(it.name) : `Название ЖК ${i + 1}`;
  const price = ok ? `от ${money(it.priceFrom)} ₽` : 'от ___ ₽';
  const pay = ok ? `около ${money(payment(it.priceFrom, it.rate))} ₽/мес` : 'около ___ ₽/мес';
  const rate = ok ? String(it.rate).replace('.', ',') + '%' : '__ %';
  const layout = ok ? esc(it.layout) : 'Планировка и метраж';
  const img = pre + (it.image || `img/object${i + 1}.jpg`);
  const msg = ok
    ? `Хочу получить подборку по ЖК «${it.name}»: цена от ${money(it.priceFrom)} ₽, ориентир платежа ${money(payment(it.priceFrom, it.rate))} ₽/мес при ставке ${String(it.rate).replace('.', ',')}%.`
    : `Хочу получить подборку по ЖК ${i + 1}.`;
  return `<article class="offer${ok ? '' : ' offer--draft'}">
        <div class="offer__img" style="background-image:url('${img}')"></div>
        <div class="offer__body">
          <h3>${name}</h3>
          ${ok && it.district ? `<p class="offer__district">${esc(it.district)}</p>` : ''}
          <dl class="offer__rows">
            <div><dt>Цена</dt><dd>${price}</dd></div>
            <div><dt>Планировка</dt><dd>${layout}</dd></div>
            <div><dt>Платёж по семейной ипотеке</dt><dd>${pay}</dd></div>
          </dl>
          <p class="offer__fine">Ставка ${rate}, взнос ${down}%, срок ${years} лет. Расчёт ориентировочный.</p>
          <button type="button" class="btn btn--primary btn--block" data-offer="${esc(msg)}">Получить подборку</button>
        </div>
      </article>`;
}

const cards = (pre, draft) => (data.items || []).map((it, i) => card(it, i, pre, draft)).join('\n      ');
const note = d => `Цена, планировка и ставка указаны по данным брокера на ${d}. Точные условия, наличие квартир и ставка банка уточняются при обращении. Не является публичной офертой.`;

function block(pre, draft) {
  const date = draft ? '__.__.____' : ruDate(data.updated);
  return `<section class="offers" id="offers">
  <div class="container">
    <div class="section-head">
      <span class="section-tag">Выгодные предложения</span>
      <h2>Выгодные предложения на новостройки Новосибирска</h2>
      <p>Цена от, планировка и платёж по семейной ипотеке. Актуально на ${date}.</p>
    </div>
    <div class="offers-grid">
      ${cards(pre, draft)}
    </div>
    <p class="offers-note">${note(date)}</p>
  </div>
</section>`;
}

const head = (pre, draft) => `<header class="header" id="header">
  <div class="container header__inner">
    <a href="${pre}index.html" class="logo"><strong>Анжела</strong><span>новостройки · коммерция</span></a>
    <nav class="nav" id="nav">
      <a href="${pre}index.html#services">Услуги</a>
      <a href="${pre}ipoteka-kalkulyator.html">Калькулятор</a>
      <a href="${pre}semeynaya-ipoteka-novosibirsk/">Семейная ипотека</a>
      <a href="#contact">Контакты</a>
    </nav>
    <div class="header__actions">
      <a class="header__phone" href="tel:+79538086363">+7 953 808-63-63</a>
      <a href="#contact" class="btn btn--primary">Оставить заявку</a>
      <button class="burger" id="burger" aria-label="Меню"><span></span><span></span><span></span></button>
    </div>
  </div>
</header>`;

const beacon = `<script>(function(){try{var u="https://lead-relay.leestygpt.workers.dev/hit",q=location.search.match(/[?&]utm_source=([\\w-]{1,16})/),d=JSON.stringify({s:"anjie-realty",p:(location.pathname||"/")+(q?"?u="+q[1]:""),r:document.referrer});if(navigator.sendBeacon)navigator.sendBeacon(u,d);else fetch(u,{method:"POST",body:d,keepalive:true,mode:"no-cors"})}catch(e){}})();</script>`;

function page(pre, draft) {
  const title = 'Выгодные предложения на новостройки Новосибирска: цена от, планировка, платёж | Анжела';
  const desc = 'Три жилых комплекса Новосибирска: цена от, планировка и ориентировочный платёж по семейной ипотеке. Подбор и сопровождение сделки для покупателя бесплатны.';
  const url = `${SITE}/${SLUG}/`;
  const items = (data.items || []).filter(filled);
  const ld = !draft ? `<script type="application/ld+json">
${JSON.stringify({
    '@context': 'https://schema.org', '@graph': [
      { '@type': 'WebPage', '@id': url, url, name: title, description: desc, inLanguage: 'ru', dateModified: data.updated },
      { '@type': 'ItemList', name: 'Выгодные предложения на новостройки Новосибирска', itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: `${it.name}: цена от ${money(it.priceFrom)} ₽` })) },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Главная', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'Выгодные предложения', item: url }] },
    ],
  }, null, 1)}
</script>` : '';
  const metaSeo = draft
    ? '<meta name="robots" content="noindex, nofollow">'
    : `<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/${items[0] ? items[0].image : 'img/object1.jpg'}">
<meta property="og:locale" content="ru_RU">`;
  return `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${draft ? 'ЧЕРНОВИК. ' : ''}${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${metaSeo}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@500;600;700;800&family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${pre}styles.css">
<link rel="stylesheet" href="${pre}pages.css">
<link rel="stylesheet" href="${pre}offers.css">
${ld}
</head>
<body>
${draft ? '<div class="offers-banner">ЧЕРНОВИК, не публиковать. Данные клиента ещё не получены: все цифры и названия ниже это пустые поля. Страница закрыта от поиска.</div>' : ''}
${head(pre, draft)}

<main>
  <section class="page-hero">
    <div class="container">
      <span class="section-tag">Новосибирск · новостройки</span>
      <h1>Выгодные предложения на новостройки Новосибирска</h1>
      <p class="page-hero__lead">Три жилых комплекса, цена от, планировка и платёж по семейной ипотеке. Нажмите «Получить подборку», и я пришлю варианты под ваш бюджет. Для покупателя подбор и сопровождение сделки бесплатны.</p>
    </div>
  </section>
${block(pre, draft)}

  <section class="mcalc-section" style="padding:48px 0 0">
    <div class="container" style="text-align:center">
      <p style="font-size:18px">Хотите посчитать свой вариант? <a href="${pre}ipoteka-kalkulyator.html" style="color:var(--clr-accent);font-weight:700;text-decoration:underline">Калькулятор ипотеки</a></p>
    </div>
  </section>

  <section class="contact" id="contact">
    <div class="container contact-grid">
      <form class="form" id="leadForm">
        <h3>Получить подборку</h3>
        <p class="form__sub">Оставьте имя и телефон. Выбранное предложение подставится в комментарий.</p>
        <input type="text" name="_gotcha" style="display:none" tabindex="-1" autocomplete="off">
        <div class="field"><label for="name">Имя</label><input type="text" id="name" name="name" placeholder="Как к вам обращаться" required></div>
        <div class="field"><label for="phone">Телефон</label><input type="tel" id="phone" name="phone" placeholder="+7 (___) ___-__-__" required></div>
        <div class="field"><label for="comment">Что нужно</label><textarea id="comment" name="comment" placeholder="ЖК, бюджет, район"></textarea></div>
        <button type="submit" class="btn btn--primary btn--block">Отправить заявку</button>
        <p class="form__policy">Нажимая кнопку, вы соглашаетесь с <a href="${pre}privacy.html">политикой обработки данных</a></p>
      </form>
      <div class="form" style="opacity:1;transform:none">
        <h3>Или напишите сразу</h3>
        <p class="form__sub">Telegram: <a href="https://t.me/o_anjie" target="_blank" rel="noopener" style="color:var(--clr-accent);font-weight:700">@o_anjie</a><br>Телефон: <a href="tel:+79538086363" style="color:var(--clr-accent);font-weight:700">+7 953 808-63-63</a></p>
      </div>
    </div>
  </section>
</main>

<footer class="footer">
  <div class="container">
    <div class="footer__bottom">
      <span>© <span id="year"></span> Анжела. Брокер по новостройкам, Новосибирск.</span>
      <a href="${pre}privacy.html">Политика обработки персональных данных</a>
    </div>
  </div>
</footer>

<script src="${pre}script.js"></script>
<script src="${pre}offers.js"></script>
${draft ? '' : beacon + '\n'}</body>
</html>
`;
}

const swap = (html, name, inner) => {
  const re = new RegExp(`<!-- ${name}:START -->[\\s\\S]*?<!-- ${name}:END -->`);
  if (!re.test(html)) throw new Error('в index.html нет маркера ' + name);
  return html.replace(re, `<!-- ${name}:START -->${inner}<!-- ${name}:END -->`);
};

if (!data.ready) {
  wr('offers-preview.html', page('', true).replace('</main>', `<section style="padding:0 0 48px"><div class="container"><p class="offers-note"><b>Так блок выглядит на главной сайте (сразу после первого экрана):</b></p></div>${block('', true)}</section></main>`));
  console.log('ready=false: собран закрытый offers-preview.html (noindex). Боевой сайт не тронут.');
  process.exit(0);
}

const errs = validate();
if (errs.length) { console.error('ПУБЛИКАЦИЯ ОСТАНОВЛЕНА, данные неполные:\n - ' + errs.join('\n - ')); process.exit(1); }

// страница для соцсетей
wr(`${SLUG}/index.html`, page('../', false));
// блок на главной, меню, футер, подключение стилей и скрипта
let idx = rd('index.html');
idx = swap(idx, 'OFFERS', '\n' + block('', false) + '\n');
idx = swap(idx, 'OFFERSNAV', '<a href="#offers">Предложения</a>');
idx = swap(idx, 'OFFERSFOOT', `<li><a href="${SLUG}/">Выгодные предложения</a></li>`);
idx = swap(idx, 'OFFERSCSS', '<link rel="stylesheet" href="offers.css">');
idx = swap(idx, 'OFFERSJS', '<script src="offers.js"></script>');
wr('index.html', idx);
// sitemap берётся из blog.config.json (его пересобирает .blog-kit/build.mjs)
const cfgPath = 'blog.config.json';
const cfg = JSON.parse(rd(cfgPath));
const sp = `/${SLUG}/`;
if (!cfg.staticPages.includes(sp)) { cfg.staticPages.push(sp); wr(cfgPath, JSON.stringify(cfg, null, 2) + '\n'); }
if (fs.existsSync(path.join(ROOT, 'offers-preview.html'))) fs.unlinkSync(path.join(ROOT, 'offers-preview.html'));
console.log(`ОПУБЛИКОВАНО: блок на главной, ${SITE}/${SLUG}/ (метки: ?utm_source=vk | tg | max | inst). Дальше: node .blog-kit/build.mjs, git add -A, commit, push.`);
