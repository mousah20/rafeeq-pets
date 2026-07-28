/**
 * Rafeeq Pets — طبقة الحركة والتفاعل «رفيق»
 * ═════════════════════════════════════════════════════════════════
 * مرجع السلوك: «موجز الحركة والواو» (§3 الكشف · §5 كشف الصور ·
 * §7 تفاعلات المؤشر · §10 العدّاد · §14 الأداء) + WCAG 2.2.2.
 *
 * قواعد الأداء المطبَّقة حرفياً:
 *  • pointermove لا mousemove، مع فحص e.pointerType !== 'mouse'.
 *  • getBoundingClientRect() يُقرأ مرة واحدة عند pointerenter فقط،
 *    وكل الكتابة داخل requestAnimationFrame واحد (لا reflow متزامن).
 *  • بوابة matchMedia('(hover:hover) and (pointer:fine)') — لا
 *    'ontouchstart' in window (يفحص القدرة لا الإدخال الأساسي).
 *  • prefers-reduced-motion يُحترم بصرامة: ثيم حيوانات أليفة يُغري
 *    بالحركة الزائدة، فكل أثر تجميلي هنا يتوقف تماماً عند التفضيل.
 *  • بلا أي مكتبة خارجية أو CDN — جافاسكربت أصلية فقط.
 *  • كل النصوص تأتي من trans() عبر data-* في القوالب — لا نص محلي هنا.
 *  • كل شيء تجميلي: أي خطأ لا يكسر المتجر.
 */

const mqFine = window.matchMedia('(hover: hover) and (pointer: fine)');
const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');

const finePointer = () => mqFine.matches;
const reducedMotion = () => mqReduced.matches;

/* ═══════════ 0) خيارات التاجر ═══════════
   master.twig يكتب كل الخصائص على ‎#app‎ مرة واحدة. نقرأها من هناك فقط،
   ولا نستدعي إعداداً في أي مكان آخر. الغياب = التشغيل (حال النموذج). */
const rqOff = (name) => {
  const app = document.getElementById('app');
  return !!app && app.getAttribute('data-rq-' + name) === 'off';
};

/** هل يدعم المتصفح المسار الحديث (CSS خالص) للكشف عند التمرير؟ */
const supportsViewTimeline = () =>
  !!(window.CSS && CSS.supports && CSS.supports('animation-timeline', 'view()'));

function debounce(fn, wait = 160) {
  let timer = 0;
  return function debounced(...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), wait);
  };
}

/* ═══════════ 1) الكشف عند التمرير — بديل view() فقط (§3) ═══════════
   لا يعمل إطلاقاً إذا كان `animation-timeline: view()` مدعوماً.
   بوابة التسليح `.rq-js` تُضاف على <html> **قبل** أي إخفاء — والإخفاء
   في rafeeq.scss مشروط بها ⇒ متصفح بلا JS لا يعلق بمحتوى مخفيّ أبداً.
   مهلة أمان 4 ثوانٍ: لو لم يُطلق المراقب أي استدعاء (بيئة معطوبة)
   نرفع البوابة فيعود كل شيء ظاهراً. */
let revealIO = null;
let revealFired = false;
let revealArmed = false;

function initReveal() {
  if (reducedMotion()) return;
  /* rq_reveal مطفأ ⇒ لا نسلّح بوابة .rq-js أصلاً فلا يُخفى شيء إطلاقاً */
  if (rqOff('reveal')) return;
  if (supportsViewTimeline()) return;
  if (!('IntersectionObserver' in window)) return;

  const targets = document.querySelectorAll('.rq-reveal');
  if (!targets.length) return;

  if (!revealIO) {
    /* التسليح أولاً: الكلاس على <html> قبل مراقبة أي عنصر */
    document.documentElement.classList.add('rq-js');
    revealArmed = true;

    revealIO = new IntersectionObserver(
      (entries, obs) => {
        revealFired = true;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target); /* لا نراقب ما ظهر مرة */
        }
      },
      { rootMargin: '0px 0px -15% 0px', threshold: 0.15 }
    );

    /* شبكة الأمان: 4 ثوانٍ بلا أي استدعاء ⇒ ارفع البوابة وأظهِر الكل */
    setTimeout(() => {
      if (revealFired || !revealArmed) return;
      revealArmed = false;
      document.documentElement.classList.remove('rq-js');
      if (revealIO) revealIO.disconnect();
      revealIO = null;
    }, 4000);
  }

  targets.forEach((el) => {
    if (el.dataset.rqReveal) return;
    el.dataset.rqReveal = '1';
    revealIO.observe(el);
  });
}

/* ═══════════ 2) كشف الصور بتصغير التكبير (§5) ═══════════
   `.rq-img` تُضاف فقط للصورة التي **لم** تُحمَّل بعد (تجاهل img.complete)
   ⇒ صورة جاهزة من الكاش لا تُخفى ولا تومض إطلاقاً.
   الاستماع لـload/error بمرحلة الالتقاط على المستند: الحدثان لا
   يتصاعدان (no bubbling) لكنهما يمرّان في مرحلة الالتقاط، فمستمع واحد
   يغطّي كل الصور — بما فيها ما تحقنه مكوّنات سلة لاحقاً. */
function onAssetSettled(event) {
  const el = event.target;
  if (!el || el.tagName !== 'IMG') return;
  if (!el.classList.contains('rq-img')) return;
  el.classList.add('rq-img--in');
}

function markImage(img) {
  if (img.dataset.rqImg) return;
  img.dataset.rqImg = '1';

  /* محمّلة سلفاً — لا تلمسها */
  if (img.complete && img.naturalWidth) return;

  img.classList.add('rq-img');

  /* مهلة أمان: حتى لو ضاع حدث load/error، الصورة تظهر */
  setTimeout(() => img.classList.add('rq-img--in'), 4000);
}

function initImageReveal() {
  if (reducedMotion()) return;
  document
    .querySelectorAll('main img, .rq-footer img, .store-footer img')
    .forEach((img) => markImage(img));
}

/* ═══════════ 3) زر إيقاف الماركي — WCAG 2.2.2 (مستوى A) ═══════════
   الإيقاف عند hover وحده غير مقبول. النصوص من data-label-* (trans()).
   القالب يضع النص داخل <span data-rq-marquee-label> بجانب أيقونة SVG،
   فنكتب في الـspan لا في الزر كي لا نمحو الأيقونة. */
function initMarqueeToggles() {
  document.querySelectorAll('[data-rq-marquee-toggle]').forEach((btn) => {
    if (btn.dataset.rqBound) return;
    btn.dataset.rqBound = '1';

    const wrap = btn.closest('.rq-marquee');
    if (!wrap) return;

    const labelEl = btn.querySelector('[data-rq-marquee-label]');

    btn.addEventListener('click', () => {
      const paused = wrap.classList.toggle('is-paused');
      btn.setAttribute('aria-pressed', paused ? 'true' : 'false');

      const label = paused ? btn.dataset.labelPlay : btn.dataset.labelPause;
      if (!label) return;
      if (labelEl) labelEl.textContent = label;
      else btn.textContent = label;
    });
  });
}

/* ═══════════ 4) بلوك «ملف رفيقك» — توقيع الثيم ═══════════
   مجموعات chips بـaria-pressed تُركّب توصية حيّة داخل منطقة aria-live.
   المنطق منقول من النموذج `27-حيوانات-أليفة.html` مع فارق جوهري واحد:
   لا خرائط نصوص في JS. كل كلمة تأتي من القالب عبر:
     data-rq-label → يدخل في العنوان،  data-rq-tip → يدخل في الشرح.
   ⚠️ قيد المحتوى: التوصية تسوّقية (مقاس/وزن) لا بيطرية — والتنويه
   الصريح ثابت في القالب (rafeeq.profile_note). */
const RQ_SEP = ' · ';

function readGroups(root) {
  return Array.from(root.querySelectorAll('[data-rq-group]'));
}

function activeChip(group) {
  return (
    group.querySelector('.rq-chip[aria-pressed="true"]') ||
    group.querySelector('.rq-chip')
  );
}

function renderProfile(root, outTitle, outText) {
  const labels = [];
  const tips = [];

  readGroups(root).forEach((group) => {
    const chip = activeChip(group);
    if (!chip) return;
    const label = (chip.dataset.rqLabel || chip.textContent || '').trim();
    const tip = (chip.dataset.rqTip || '').trim();
    if (label) labels.push(label);
    if (tip) tips.push(tip);
  });

  if (outTitle) outTitle.textContent = labels.join(RQ_SEP);
  if (outText) outText.textContent = tips.join(RQ_SEP);
}

function initProfilePicker() {
  document.querySelectorAll('[data-rq-profile]').forEach((root) => {
    if (root.dataset.rqPicker) return;
    root.dataset.rqPicker = '1';

    const outTitle = root.querySelector('[data-rq-out-title]');
    const outText = root.querySelector('[data-rq-out-text]');
    if (!outTitle && !outText) return;

    const groups = readGroups(root);
    if (!groups.length) return;

    groups.forEach((group) => {
      /* مستمع واحد لكل مجموعة (تفويض) — أرخص من N مستمعاً */
      group.addEventListener('click', (event) => {
        const chip = event.target.closest('.rq-chip');
        if (!chip || !group.contains(chip)) return;

        /* زر داخل رابط/نموذج: امنع أي سلوك افتراضي غير مقصود */
        event.preventDefault();

        group
          .querySelectorAll('.rq-chip')
          .forEach((c) => c.setAttribute('aria-pressed', 'false'));
        chip.setAttribute('aria-pressed', 'true');

        renderProfile(root, outTitle, outText);
      });
    });

    /* التركيب الأول من الاختيارات الافتراضية في القالب */
    renderProfile(root, outTitle, outText);
  });
}

/* ═══════════ 5) الكشّاف التابع للمؤشر (§7) ═══════════ */
const litSections = new Set();

function initSpotlight() {
  if (!finePointer() || reducedMotion()) return;
  /* rq_spotlight مطفأ ⇒ لا نحقن طبقة الوهج في DOM أصلاً */
  if (rqOff('spot')) return;

  document.querySelectorAll('.rq-spotlight').forEach((sec) => {
    if (sec.dataset.rqSpot) return;
    sec.dataset.rqSpot = '1';

    if (!sec.querySelector('.rq-spotlight__veil')) {
      const veil = document.createElement('span');
      veil.className = 'rq-spotlight__veil';
      veil.setAttribute('aria-hidden', 'true');
      sec.appendChild(veil);
    }

    const state = { rect: null, x: 0, y: 0, ticking: false };
    sec.rqSpotState = state;

    const write = () => {
      state.ticking = false;
      sec.style.setProperty('--rq-mx', `${state.x}px`);
      sec.style.setProperty('--rq-my', `${state.y}px`);
    };

    sec.addEventListener(
      'pointerenter',
      (e) => {
        if (e.pointerType !== 'mouse') return;
        /* القياس مرة واحدة هنا فقط — لا داخل pointermove أبداً */
        state.rect = sec.getBoundingClientRect();
        litSections.add(sec);
        sec.classList.add('is-lit');
      },
      { passive: true }
    );

    sec.addEventListener(
      'pointerleave',
      () => {
        state.rect = null;
        litSections.delete(sec);
        sec.classList.remove('is-lit');
      },
      { passive: true }
    );

    sec.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType !== 'mouse' || !state.rect) return;
        state.x = e.clientX - state.rect.left;
        state.y = e.clientY - state.rect.top;
        if (state.ticking) return;
        state.ticking = true;
        requestAnimationFrame(write);
      },
      { passive: true }
    );
  });
}

/* ═══════════ 6) الأزرار المغناطيسية (§7) ═══════════ */
const pulledElements = new Set();

function initMagnetic() {
  if (!finePointer() || reducedMotion()) return;

  document.querySelectorAll('.rq-magnetic').forEach((el) => {
    if (el.dataset.rqMag) return;
    el.dataset.rqMag = '1';

    const state = { rect: null, x: 0, y: 0, ticking: false };
    el.rqMagState = state;

    const write = () => {
      state.ticking = false;
      el.style.setProperty('--rq-magx', `${state.x}px`);
      el.style.setProperty('--rq-magy', `${state.y}px`);
    };

    el.addEventListener(
      'pointerenter',
      (e) => {
        if (e.pointerType !== 'mouse') return;
        state.rect = el.getBoundingClientRect();
        pulledElements.add(el);
        el.classList.add('is-pulling');
      },
      { passive: true }
    );

    const release = () => {
      state.rect = null;
      state.x = 0;
      state.y = 0;
      pulledElements.delete(el);
      el.classList.remove('is-pulling');
      el.style.setProperty('--rq-magx', '0px');
      el.style.setProperty('--rq-magy', '0px');
    };

    el.addEventListener('pointerleave', release, { passive: true });
    el.addEventListener('blur', release, { passive: true });

    el.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType !== 'mouse' || !state.rect) return;
        const r = state.rect;
        state.x = (e.clientX - (r.left + r.width / 2)) * 0.2;
        state.y = (e.clientY - (r.top + r.height / 2)) * 0.2;
        if (state.ticking) return;
        state.ticking = true;
        requestAnimationFrame(write);
      },
      { passive: true }
    );
  });
}

/* إعادة القياس عند scroll/resize فقط — وللعناصر النشطة وحدها */
const remeasureActive = debounce(() => {
  litSections.forEach((sec) => {
    if (sec.rqSpotState) sec.rqSpotState.rect = sec.getBoundingClientRect();
  });
  pulledElements.forEach((el) => {
    if (el.rqMagState) el.rqMagState.rect = el.getBoundingClientRect();
  });
}, 120);

/* ═══════════ 7) العدّاد التنازلي (§10) ═══════════
   مساران:
     • بلا ‎data-rq-end‎ ⇒ ما تبقّى من اليوم — وهو سلوك النموذج حرفياً.
     • مع تاريخ صالح في إعداد ‎rq_offer_end‎ ⇒ عدّ حقيقي حتى ذلك الوقت.
   الأرقام محتوى لا زينة ⇒ تعمل حتى مع prefers-reduced-motion
   (tabular-nums في الـSCSS يمنع رقص الأرقام). الحلقة تتوقف عند إخفاء
   التبويب وعند خروج البلوك من الشاشة، وتُعاد المزامنة عند العودة. */
const RQ_CIRC = 314; /* stroke-dasharray في القالب */

/**
 * قراءة تاريخ الانتهاء الذي يكتبه التاجر بصيغة YYYY-MM-DD HH:mm.
 * نحلّله يدوياً لا بـnew Date(string) لأن سفاري يرفض المسافة بين
 * التاريخ والوقت، وnew Date يتسامح مع «2026-13-45» فيقلبه لتاريخ آخر.
 * أي قيمة غير صالحة ترجع null ⇒ يبقى عدّاد النموذج كما هو بلا كسر.
 */
function rqParseEnd(raw) {
  const m = String(raw || '')
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?$/);
  if (!m) return null;

  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const hour = m[4] === undefined ? 23 : Number(m[4]);
  const minute = m[5] === undefined ? 59 : Number(m[5]);

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
    return null;
  }

  const date = new Date(year, month - 1, day, hour, minute, 0, 0);

  /* حارس الانقلاب: 2026-02-31 يصير 3 مارس، فنرفضه بدل أن نعِد الزائر بوقت خاطئ */
  if (date.getMonth() !== month - 1 || date.getDate() !== day) return null;

  return date;
}

function initCountdown() {
  document.querySelectorAll('[data-rq-countdown]').forEach((box) => {
    if (box.dataset.rqCount) return;
    box.dataset.rqCount = '1';

    const units = {
      h: box.querySelector('[data-rq-unit="h"]'),
      m: box.querySelector('[data-rq-unit="m"]'),
      s: box.querySelector('[data-rq-unit="s"]'),
    };
    if (!units.h || !units.m || !units.s) return;

    const rings = {
      h: box.querySelector('[data-rq-ring="h"]'),
      m: box.querySelector('[data-rq-ring="m"]'),
      s: box.querySelector('[data-rq-ring="s"]'),
    };

    const pad = (n) => (n < 10 ? `0${n}` : String(n));

    const setRing = (ring, ratio) => {
      if (!ring) return;
      ring.setAttribute('stroke-dashoffset', String(RQ_CIRC * (1 - ratio)));
    };

    /* تاريخ التاجر (rq_offer_end) إن وُجد وكان صالحاً — وإلا فالمسار الأصلي */
    const endDate = rqParseEnd(box.dataset.rqEnd);
    if (endDate) box.classList.add('is-live');

    const tick = () => {
      const now = new Date();
      /* بلا تاريخ تاجر: منتصف ليل اليوم المحلي — يعيد ضبط نفسه يومياً */
      const target = endDate
        || new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      const left = Math.max(0, Math.floor((target - now) / 1000));

      if (endDate && left === 0) {
        box.classList.add('is-ended');
        stop(); /* بلغ الصفر ⇒ أوقف الحلقة نهائياً */
      }

      const h = Math.floor(left / 3600);
      const m = Math.floor((left % 3600) / 60);
      const s = left % 60;

      units.h.textContent = pad(h);
      units.m.textContent = pad(m);
      units.s.textContent = pad(s);

      /* عرض أطول من يوم يبقى مقروءاً: الحلقة تدور داخل اليوم الواحد */
      setRing(rings.h, (h % 24) / 24);
      setRing(rings.m, m / 60);
      setRing(rings.s, s / 60);
    };

    let timer = 0;
    let onScreen = true;

    const stop = () => {
      if (!timer) return;
      clearInterval(timer);
      timer = 0;
    };

    const start = () => {
      if (timer || !onScreen || document.hidden || !box.isConnected) return;
      /* انتهى العرض ⇒ لا داعي لحلقة تعيد كتابة أصفار كل ثانية */
      if (box.classList.contains('is-ended')) return;
      tick(); /* مزامنة فورية عند العودة */
      timer = setInterval(tick, 1000);
    };

    tick();

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        (entries) => {
          onScreen = entries.some((entry) => entry.isIntersecting);
          if (onScreen) start();
          else stop();
        },
        { threshold: 0 }
      );
      io.observe(box);
    } else {
      start();
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else start();
    });
  });
}

/* ═════════════════════════ التشغيل ═════════════════════════ */
export default function initRafeeqEffects() {
  /* المجموعة الأولى: وظيفية/إتاحة — لا تعتمد على تفضيلات الحركة */
  try {
    initMarqueeToggles();
    initProfilePicker();
    initCountdown();
  } catch (e) {
    /* لا شيء هنا يستحق كسر المتجر */
  }

  /* المجموعة الثانية: تجميلية بالكامل — تحت الحُرّاس */
  try {
    initReveal();
    initImageReveal();
    initSpotlight();
    initMagnetic();
  } catch (e) {
    /* التأثيرات تجميلية — لا تكسر المتجر أبداً */
  }
}

/* load/error لا يتصاعدان ⇒ الالتقاط على المستند يغطّي كل الصور،
   بما فيها ما تحقنه مكوّنات سلة بعد التحميل الأول. */
document.addEventListener('load', onAssetSettled, true);
document.addEventListener('error', onAssetSettled, true);

document.addEventListener('DOMContentLoaded', initRafeeqEffects);
/* مكوّنات سلة تُركَّب متأخرة — إعادة تشغيل idempotent بعد جهوزية الثيم */
document.addEventListener('theme::ready', initRafeeqEffects);

window.addEventListener('scroll', remeasureActive, { passive: true });
window.addEventListener('resize', remeasureActive, { passive: true });

/* تغيّر تفضيل تقليل الحركة أو نوع المؤشر أثناء الجلسة */
const onMediaChange = () => {
  try {
    initSpotlight();
    initMagnetic();
    initImageReveal();
  } catch (e) {
    /* تجاهل */
  }
};

if (typeof mqFine.addEventListener === 'function') {
  mqFine.addEventListener('change', onMediaChange);
  mqReduced.addEventListener('change', onMediaChange);
}
