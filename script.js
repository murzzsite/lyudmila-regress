const LEAD_ENDPOINT = 'https://lead-relay.leestygpt.workers.dev/lead/4KN45DFRTZ';

(() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const yearEl = $('#year'); if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* header */
  const header = $('#header'), burger = $('#burger'), nav = $('#nav');
  const onScroll = () => header.classList.toggle('scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  const closeNav = () => { burger.classList.remove('is-open'); nav.classList.remove('is-open'); burger.setAttribute('aria-expanded', 'false'); };
  burger.addEventListener('click', () => {
    const open = burger.classList.toggle('is-open');
    nav.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', open);
  });

  /* phone mask (Telegram-ник оставляем как есть) */
  $$('input[type="tel"]').forEach(input => input.addEventListener('input', e => {
    const raw = e.target.value;
    if (/[a-zA-Zа-яА-Я@]/.test(raw)) return;
    let v = raw.replace(/\D/g, '');
    if (!v) { e.target.value = ''; return; }
    if (v.startsWith('8')) v = '7' + v.slice(1);
    if (!v.startsWith('7')) v = '7' + v;
    v = v.slice(0, 11);
    let out = '+7';
    if (v.length > 1) out += ' (' + v.slice(1, 4);
    if (v.length >= 4) out += ') ' + v.slice(4, 7);
    if (v.length >= 7) out += '-' + v.slice(7, 9);
    if (v.length >= 9) out += '-' + v.slice(9, 11);
    e.target.value = out;
  }));

  /* ---------- picker: запрос + замер «до» ---------- */
  const REQ = {
    'Повторяющиеся сценарии': {
      why: 'Те же истории с разными людьми: другие декорации, тот же финал. Ищем ранний или значимый опыт, с которым может быть связан этот сценарий.',
      chk: 'Вспомните последнюю такую ситуацию и мысленно представьте похожую. Отметьте: тянет ли снова на ту же реакцию и насколько сильно, по шкале от 0 до 10. Это самостоятельное наблюдение в своём темпе, без оценки «правильно/неправильно»: ваша задача заметить динамику, а не сдать экзамен.'
    },
    'Неконтролируемая агрессия на близких': {
      why: 'Вспышка приходит раньше, чем успеваешь подумать. Ищем, что именно в этот момент вспоминает тело и откуда это пришло.',
      chk: 'Вернитесь к ситуации, где вы сорвались. Отметьте по шкале 0–10, сколько напряжения в ней сейчас и насколько легче (или сложнее) ответить спокойно. Это наблюдение в своём темпе, без самообвинения: ваша задача заметить динамику, а не сдать экзамен.'
    },
    'Гиперконтроль': {
      why: 'Держать всё в руках бывает способом не допустить того, что когда-то было небезопасно. Смотрим, когда это стало необходимым.',
      chk: 'Возьмите ситуацию, которую вы обычно перепроверяете или берёте на себя. Отметьте по шкале 0–10, насколько легко отпустить её хотя бы частично, например на день или на несколько часов. Это наблюдение в своём темпе, без оценки «правильно/неправильно»: если отпустить пока не получается, это тоже полезная информация, а не провал.'
    },
    'Гиперопека': {
      why: 'Забота, в которой много тревоги. Ищем, откуда взялась уверенность, что без вас случится плохое.',
      chk: 'Ситуация, где вы обычно вмешиваетесь за близкого. Отметьте по шкале 0–10, насколько легче дать ему сделать самому, хотя бы частично, и не сорваться. Это наблюдение в своём темпе, без оценки «получилось/не получилось».'
    },
    'Страх проявления': {
      why: 'Сказать, показать, выступить, заявить о себе. Находим опыт, после которого проявляться стало небезопасно.',
      chk: 'Возьмите ситуацию, где вы промолчали или спрятались. Отметьте по шкале 0–10, насколько страшно представить её сейчас, что хотелось бы сделать иначе и насколько это сейчас реалистично. Это наблюдение в своём темпе, без оценки «правильно/неправильно»: ваша задача заметить динамику, а не сдать экзамен.'
    },
    'Низкая самооценка': {
      why: 'Голос «со мной что-то не так» редко бывает вашим собственным. Ищем, чей он и когда появился.',
      chk: 'Возьмите фразу о себе, которую вы чаще всего повторяете. Отметьте по шкале 0–10, насколько она звучит правдой сейчас и что хотелось бы услышать вместо неё. Это наблюдение в своём темпе, без оценки «правильно/неправильно»: ваша задача заметить динамику, а не сдать экзамен и не убедить себя в обратном усилием воли.'
    },
    'Фобии': {
      why: 'Страх с конкретным объектом или ситуацией. Ищем опыт, с которым может быть связан этот страх.',
      chk: 'Мысленно представьте объект страха. По шкале 0–10 отметьте, сколько страха сейчас и насколько легче представить, что вы подходите ближе. Наблюдаете вы, в своём темпе.'
    }
  };
  const out = $('#pickOut'), lvl = $('#lvl'), lvlN = $('#lvlN');
  let touched = false, swapTimer;
  const cur = () => (($('input[name="req"]:checked') || {}).value) || 'Повторяющиеся сценарии';
  const fill = () => { lvl.style.setProperty('--fill', (lvl.value * 10) + '%'); lvlN.textContent = lvl.value; };
  const sync = () => {
    const sel = $('#fTopic'), com = $('#fComment');
    if (sel && touched) [...sel.options].forEach(o => { if (o.text === cur()) sel.value = o.value; });
    if (com) com.value = touched ? `Замер «до»: ${lvl.value} из 10. Запрос: ${cur()}` : '';
  };
  const showReq = animate => {
    const r = REQ[cur()];
    const apply = () => {
      $('#pickT').textContent = cur();
      $('#pickWhy').textContent = r.why;
      $('#pickChk').textContent = r.chk;
      out.classList.remove('is-swap');
    };
    if (animate && !reduce) { out.classList.add('is-swap'); clearTimeout(swapTimer); swapTimer = setTimeout(apply, 240); }
    else apply();
  };
  $$('input[name="req"]').forEach(i => i.addEventListener('change', () => { touched = true; showReq(true); sync(); }));
  lvl.addEventListener('input', () => { touched = true; fill(); sync(); });
  $('#pickGo').addEventListener('click', () => { touched = true; sync(); });
  fill(); showReq(false);

  /* ---------- форма -> Worker -> Telegram ---------- */
  const form = $('#leadForm'), note = $('#formNote');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    const orig = btn.textContent;
    const payload = {};
    new FormData(form).forEach((v, k) => { payload[k] = v; });
    if (payload._gotcha) return;
    if (!payload.name || !payload.phone) { note.textContent = 'Заполните имя и телефон или Telegram'; return; }
    if (!form.consent.checked) { note.textContent = 'Нужно согласие на обработку данных'; return; }
    delete payload.consent;
    if (!payload.comment) delete payload.comment;
    btn.disabled = true; btn.textContent = 'Отправляем…'; note.textContent = '';
    try {
      const resp = await fetch(LEAD_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      btn.textContent = 'Заявка отправлена';
      note.innerHTML = 'Спасибо! Людмила свяжется с вами и договорится о времени разбора. А пока можно познакомиться с методом: <a href="https://t.me/ermakova_million" target="_blank" rel="noopener">подписаться на Telegram-канал</a>.';
      form.reset(); touched = false; sync();
    } catch (err) {
      console.error(err);
      btn.textContent = 'Ошибка, попробуйте ещё раз';
      note.textContent = 'Не удалось отправить. Напишите в Telegram: @lyudmila_regresolog';
    } finally {
      setTimeout(() => { btn.textContent = orig; btn.disabled = false; }, 3500);
    }
  });

  /* ---------- анимации ---------- */
  const anchors = $$('a[href^="#"]');
  let lenis = null;
  const go = (href, e) => {
    if (href.length <= 1) return;
    const t = $(href); if (!t) return;
    if (e) e.preventDefault();
    closeNav();
    if (lenis) lenis.scrollTo(t, { offset: -56, duration: 1.4 });
    else scrollTo({ top: t.getBoundingClientRect().top + scrollY - 64, behavior: reduce ? 'auto' : 'smooth' });
  };

  if (reduce || !window.gsap || !window.ScrollTrigger || !window.Lenis) {
    anchors.forEach(a => a.addEventListener('click', e => go(a.getAttribute('href'), e)));
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  lenis = new Lenis({ lerp: .09 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  anchors.forEach(a => a.addEventListener('click', e => go(a.getAttribute('href'), e)));

  /* заголовки в масках */
  $$('h2.mask').forEach(h => {
    const t = h.textContent.trim(); h.setAttribute('aria-label', t);
    h.innerHTML = `<span class="ln" aria-hidden="true"><i>${t}</i></span>`;
    gsap.from(h.querySelector('i'), { yPercent: 110, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: h, start: 'top 88%' } });
  });

  /* манифест по словам */
  const m = $('#manifest'), words = m.textContent.trim().split(/\s+/);
  m.setAttribute('aria-label', m.textContent.trim());
  m.innerHTML = words.map(w => `<span class="w" aria-hidden="true">${w}</span>`).join(' ');
  gsap.to('#manifest .w', { opacity: 1, ease: 'none', stagger: .12, scrollTrigger: { trigger: m, start: 'top 80%', end: 'bottom 45%', scrub: true } });

  /* сцена: прогресс скролла ведёт нить (thread.js читает window.__sceneP) и шаги */
  document.documentElement.classList.add('js-scene');
  const steps = $$('#steps li'), bar = $('#bar');
  gsap.set('.cap', { opacity: 0, y: 24 });
  const setSteps = p => {
    const i = Math.min(3, Math.floor(p * 4));
    steps.forEach((s, n) => s.classList.toggle('is-on', n === i));
  };
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '#scene', start: 'top top', end: '+=380%', pin: '.scene__pin', scrub: .6, anticipatePin: 1,
      onUpdate: self => { window.__sceneP = self.progress; setSteps(self.progress); },
      onRefresh: self => { window.__sceneP = self.progress; }
    }
  });
  tl.to(bar, { scaleX: 1, duration: 4 }, 0);
  [0, 1, 2, 3].forEach(i => {
    tl.to(`.cap[data-i="${i}"]`, { opacity: 1, y: 0, duration: .3, ease: 'power2.out' }, i + .05);
    if (i < 3) tl.to(`.cap[data-i="${i}"]`, { opacity: 0, y: -24, duration: .25, ease: 'power2.in' }, i + .72);
  });
  tl.to({}, { duration: .3 });

  /* бегущая строка: скорость связана со скоростью скролла */
  const mq = $('#marq'); let x = 0;
  gsap.ticker.add(() => {
    x -= .6 + Math.abs(lenis.velocity) * .35;
    const half = mq.scrollWidth / 2; if (-x >= half) x += half;
    mq.style.transform = `translate3d(${x}px,0,0)`;
  });
})();
