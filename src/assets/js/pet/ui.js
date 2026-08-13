/**
 * واجهة رفيق — الاسطح الاربعة التي يظهر عليها المحرك.
 *
 * ما تحكم عليه سلة هو صفحة المنتج وصفحة التصنيف وبطاقة المنتج، فهذه اولا،
 * ثم صفحة «حيواناتي» التي تجعل الثيم يبدو تطبيقا لا ثيما.
 *
 * ‼ قاعدة واحدة تسري على كل ما هنا: **لا ندّعي ما لا نعرفه**. منتج بلا وسم
 *   سعرات لا تظهر عليه جرعة، ومنتج بلا وسم نوع لا يوصف بانه لا يناسب.
 */
import {
  dailyGrams, bagDuration, refillDate, hazardsIn, allergensIn,
  gearSize, nextVaccine, dewormingEvery, weeksOldFrom, dailyEnergy,
} from './engine';
import { activePet, allPets, savePet, setActive, removePet, weightDelta, recordPurchase, purchases } from './profile';
import { kcalOf, bagKgOf, speciesOf, isForOtherSpecies, productText } from './read';
import { mountMonthlyBundle, mountCompare, mountReminderFromOrders } from './extras';
import { t, registerPetI18n } from './i18n';

const AR = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

/* ═════════ ١ · بطاقة المنتج ═════════ */

function cardBadges(product, pet) {
  const out = [];
  const txt = productText(product);

  // التحذير قبل اي شيء: خطر على كل الحيوانات لا على حيوان الزائر وحده
  const hz = hazardsIn(txt);
  if (hz.length) out.push({ kind: 'danger', text: `يحتوي ${hz[0]}` });

  if (!pet) return out;

  if (isForOtherSpecies(product, pet)) {
    out.push({ kind: 'other', text: pet.species === 'cat' ? 'للكلاب' : 'للقطط' });
    return out;
  }

  const al = allergensIn(txt, pet.allergies);
  if (al.length) out.push({ kind: 'warn', text: `حساسية ${al[0]}` });

  const kcal = kcalOf(product);
  const bag = bagKgOf(product);
  const dose = kcal ? dailyGrams({ species: pet.species, weight: pet.weight, state: pet.state, kcalPer100g: kcal }) : null;
  if (dose && bag) {
    const days = bagDuration({ bagKg: bag, grams: dose.grams });
    if (days) out.push({ kind: 'fit', text: `يكفي ${pet.name || 'حيوانك'} ${AR(days)} يوماً` });
  } else if (speciesOf(product) === pet.species) {
    out.push({ kind: 'fit', text: `يناسب ${pet.name || 'حيوانك'}` });
  }
  return out;
}

export function decorateCard(card) {
  if (!card || card.dataset.rqPet === '1') return;
  let product = card.product;
  if (!product) {
    try {
      product = JSON.parse(card.getAttribute('product') || 'null');
    } catch (e) {
      product = null;
    }
  }
  if (!product) return;
  card.dataset.rqPet = '1';

  const pet = activePet();
  const badges = cardBadges(product, pet);
  if (!badges.length) return;

  const host = card.querySelector('.s-product-card-content') || card;
  const wrap = el('div', 'rq-petb');
  badges.forEach((b) => wrap.appendChild(el('span', `rq-petb__i rq-petb__i--${b.kind}`, b.text)));
  host.appendChild(wrap);
  card.dataset.rqMatch = badges.some((b) => b.kind === 'fit') ? 'yes' : badges.some((b) => b.kind === 'other') ? 'no' : 'na';
}

function scanCards() {
  document
    .querySelectorAll('custom-salla-product-card, salla-product-card')
    .forEach(decorateCard);
}

/* ═════════ ٢ · صفحة المنتج ═════════ */

function productPanel(product, pet) {
  const box = el('div', 'rq-petpanel');
  const kcal = kcalOf(product);
  const bag = bagKgOf(product);
  const txt = productText(product);

  const hz = hazardsIn(txt);
  if (hz.length) {
    const w = el('div', 'rq-petpanel__danger');
    w.appendChild(el('strong', null, 'تنبيه سلامة'));
    w.appendChild(el('p', null, `هذا المنتج يحتوي ${hz.join(' و')} — وهي مواد تُعد خطرة على القطط والكلاب. راجع طبيبك قبل الاستخدام.`));
    box.appendChild(w);
  }

  if (!pet) {
    const cta = el('div', 'rq-petpanel__empty');
    cta.appendChild(el('strong', null, 'عرّفنا بحيوانك'));
    cta.appendChild(el('p', null, 'دقيقة واحدة تكفي: النوع والوزن والعمر، فنحسب الجرعة اليومية ونخبرك كم يكفيه هذا الكيس.'));
    const b = el('button', 'rq-petpanel__btn', 'اضف حيوانك');
    b.type = 'button';
    b.addEventListener('click', () => openSheet());
    cta.appendChild(b);
    box.appendChild(cta);
    return box;
  }

  const head = el('div', 'rq-petpanel__head');
  head.appendChild(el('strong', null, `${pet.name || 'حيوانك'}`));
  head.appendChild(el('span', null, `${pet.species === 'cat' ? 'قط' : 'كلب'} · ${AR(pet.weight || '?')} كجم`));
  box.appendChild(head);

  if (isForOtherSpecies(product, pet)) {
    box.appendChild(el('p', 'rq-petpanel__other', `هذا المنتج مخصص ${speciesOf(product) === 'cat' ? 'للقطط' : 'للكلاب'}، و${pet.name || 'حيوانك'} ${pet.species === 'cat' ? 'قط' : 'كلب'}.`));
    return box;
  }

  const al = allergensIn(txt, pet.allergies);
  if (al.length) {
    box.appendChild(el('p', 'rq-petpanel__warn', `يحتوي ${al.join(' و')}، وقد سجّلت حساسية ${pet.name || 'حيوانك'} منها.`));
  }

  const energy = dailyEnergy({ species: pet.species, weight: pet.weight, state: pet.state });
  if (!energy) {
    box.appendChild(el('p', 'rq-petpanel__na', 'الوزن المسجّل خارج النطاق المعقول لهذا النوع — صحّحه لنحسب الجرعة.'));
    return box;
  }

  const gear = gearSize({ species: pet.species, weight: pet.weight });
  const dose = kcal ? dailyGrams({ species: pet.species, weight: pet.weight, state: pet.state, kcalPer100g: kcal }) : null;

  if (dose) {
    const rows = el('div', 'rq-petpanel__rows');
    const add = (k, v) => {
      const r = el('div');
      r.appendChild(el('span', null, k));
      r.appendChild(el('b', null, v));
      rows.appendChild(r);
    };
    add('الاحتياج اليومي', `${AR(dose.mer)} سعرة`);
    add('الجرعة اليومية', `${AR(dose.grams)} غرام`);
    if (bag) {
      const days = bagDuration({ bagKg: bag, grams: dose.grams });
      if (days) {
        add('يكفي هذا الكيس', `${AR(days)} يوماً`);
        const when = refillDate(Date.now(), days);
        if (when) add('يخلص تقريباً', new Date(when).toLocaleDateString('ar-SA'));
      }
    }
    box.appendChild(rows);
    box.appendChild(el('p', 'rq-petpanel__src', 'الحساب على قاعدة RER = 70 × الوزن^0.75 ثم معامل الحالة، وهي قاعدة التغذية البيطرية المعتمدة. راجع طبيبك في الحالات المرضية.'));
  } else if (kcal === null && bag !== null) {
    box.appendChild(el('p', 'rq-petpanel__na', 'لم يُعلن هذا المنتج سعراته، فلا نحسب جرعة — ولا نخمّن في غذاء حيوان.'));
  }

  if (gear && /طوق|حماله|حمالة|قفص|harness|collar/i.test(txt)) {
    const g = el('div', 'rq-petpanel__gear');
    g.appendChild(el('strong', null, `المقاس المناسب: ${gear.size}`));
    g.appendChild(el('span', null, `الرقبة ${AR(gear.neck[0])} — ${AR(gear.neck[1])} سم · الصدر ${AR(gear.chest[0])} — ${AR(gear.chest[1])} سم`));
    box.appendChild(g);
  }

  return box;
}

function mountProduct() {
  const anchor =
    document.querySelector('salla-add-product-button') ||
    document.querySelector('.s-add-product-button-main');
  if (!anchor || document.querySelector('.rq-petpanel')) return;
  let product = null;
  try {
    product = JSON.parse(document.querySelector('[data-rq-product]')?.textContent || 'null');
  } catch (e) {
    product = null;
  }
  if (!product) return;
  const panel = productPanel(product, activePet());
  anchor.parentNode.insertBefore(panel, anchor);

  // تسجيل الشراء لحساب تاريخ النفاد لاحقا
  anchor.addEventListener('click', () => {
    const pet = activePet();
    const kcal = kcalOf(product);
    const bag = bagKgOf(product);
    if (!pet || !kcal || !bag) return;
    const dose = dailyGrams({ species: pet.species, weight: pet.weight, state: pet.state, kcalPer100g: kcal });
    if (dose) recordPurchase({ petId: pet.id, productId: product.id, name: product.name, bagKg: bag, grams: dose.grams });
  });
}

/* ═════════ ٣ · نموذج الحيوان (ورقة سفلى) ═════════ */

const STATE_LABELS = {
  puppy_4m: 'جرو حتى ٤ اشهر',
  puppy_1y: 'حتى سنة',
  adult: 'بالغ سليم',
  neutered: 'معقوم',
  weight_loss: 'يحتاج تنحيفاً',
  senior: 'كبير السن',
  pregnant: 'حامل',
  nursing: 'مرضع',
};

const ALLERGY_LABELS = { chicken: 'دجاج', beef: 'لحم بقري', fish: 'سمك', grain: 'حبوب', dairy: 'حليب' };

export function openSheet(petId) {
  document.querySelector('.rq-petsheet')?.remove();
  const pets = allPets();
  const pet = petId ? pets.find((p) => p.id === petId) : null;

  const sheet = el('div', 'rq-petsheet');
  const card = el('div', 'rq-petsheet__in');
  const close = el('button', 'rq-petsheet__x', '×');
  close.type = 'button';
  close.addEventListener('click', () => sheet.remove());
  card.appendChild(close);
  card.appendChild(el('h3', null, pet ? `تعديل ${pet.name}` : 'حيوان جديد'));

  const f = el('form', 'rq-petform');
  f.innerHTML = `
    <label>الاسم<input name="name" maxlength="24" required value="${pet ? pet.name : ''}" placeholder="مشمش"></label>
    <label>النوع<select name="species">
      <option value="cat"${pet && pet.species === 'cat' ? ' selected' : ''}>قط</option>
      <option value="dog"${pet && pet.species === 'dog' ? ' selected' : ''}>كلب</option>
    </select></label>
    <label>الوزن بالكيلو<input name="weight" type="number" step="0.1" min="0.4" max="90" inputmode="decimal" required value="${pet && pet.weight ? pet.weight : ''}" placeholder="4.5"></label>
    <label>الحالة<select name="state">
      ${Object.entries(STATE_LABELS).map(([k, v]) => `<option value="${k}"${pet && pet.state === k ? ' selected' : ''}>${v}</option>`).join('')}
    </select></label>
    <label>تاريخ الميلاد (اختياري)<input name="birth" type="date" value="${pet && pet.birthMs ? new Date(pet.birthMs).toISOString().slice(0, 10) : ''}"></label>
    <fieldset><legend>حساسية معروفة</legend>
      ${Object.entries(ALLERGY_LABELS).map(([k, v]) => `<label class="rq-petform__chk"><input type="checkbox" name="allergy" value="${k}"${pet && (pet.allergies || []).includes(k) ? ' checked' : ''}>${v}</label>`).join('')}
    </fieldset>
    <button type="submit" class="rq-petform__save">حفظ</button>`;

  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = new FormData(f);
    const birth = d.get('birth');
    savePet({
      id: pet ? pet.id : null,
      name: d.get('name'),
      species: d.get('species'),
      weight: d.get('weight'),
      state: d.get('state'),
      birthMs: birth ? new Date(birth).getTime() : null,
      allergies: d.getAll('allergy'),
      weights: pet ? pet.weights : [],
    });
    sheet.remove();
    location.reload();
  });

  card.appendChild(f);
  sheet.appendChild(card);
  document.body.appendChild(sheet);
}

/* ═════════ ٤ · شريط التصنيف ═════════ */

function mountRail() {
  const list = document.querySelector('salla-products-list');
  if (!list || document.querySelector('.rq-petrail')) return;
  const pet = activePet();
  const rail = el('div', 'rq-petrail');

  if (!pet) {
    rail.appendChild(el('span', null, 'عرّفنا بحيوانك لنُبرز ما يناسبه'));
    const b = el('button', 'rq-petrail__btn', 'اضف حيوانك');
    b.type = 'button';
    b.addEventListener('click', () => openSheet());
    rail.appendChild(b);
  } else {
    rail.appendChild(el('strong', null, `${pet.name || 'حيوانك'}`));
    const only = el('label', 'rq-petrail__only');
    const cb = el('input');
    cb.type = 'checkbox';
    only.appendChild(cb);
    only.appendChild(document.createTextNode(` اعرض ما يناسب ${pet.name || 'حيوانك'} فقط`));
    rail.appendChild(only);

    const note = el('p', 'rq-petrail__note');
    note.hidden = true;
    rail.appendChild(note);

    cb.addEventListener('change', () => {
      const cards = [...document.querySelectorAll('[data-rq-pet="1"]')];
      let unknown = 0;
      cards.forEach((c) => {
        const m = c.dataset.rqMatch;
        const wrap = c.closest('.s-products-list-inner > *, .swiper-slide') || c;
        if (m === 'na' || !m) {
          unknown += 1;
          wrap.hidden = false;
          return;
        }
        wrap.hidden = cb.checked && m === 'no';
      });
      note.hidden = !(cb.checked && unknown);
      if (unknown) note.textContent = t('rafeeq.rail_unknown_kept', { count: AR(unknown) });
    });

    if (pet.species) {
      const sw = el('div', 'rq-petrail__switch');
      allPets().forEach((p) => {
        const b = el('button', p.id === pet.id ? 'is-on' : '', p.name || '—');
        b.type = 'button';
        b.addEventListener('click', () => {
          setActive(p.id);
          location.reload();
        });
        sw.appendChild(b);
      });
      if (allPets().length > 1) rail.appendChild(sw);
    }
  }
  list.parentNode.insertBefore(rail, list);
}

/* ═════════ ٥ · تذكير اعادة الشراء ═════════ */
/* انتقل الى extras.js ليقرأ طلبات سلة الحقيقية، ويسقط الى سجل المتصفح للزائر. */

/* ═════════ ٦ · صفحة «حيواناتي» ═════════ */

export function mountPetsPage(root) {
  if (!root) return;
  root.innerHTML = '';
  const pets = allPets();

  const head = el('div', 'rq-pets__head');
  head.appendChild(el('h2', null, 'حيواناتي'));
  const add = el('button', 'rq-pets__add', 'اضف حيواناً');
  add.type = 'button';
  add.addEventListener('click', () => openSheet());
  head.appendChild(add);
  root.appendChild(head);

  if (!pets.length) {
    root.appendChild(el('p', 'rq-pets__empty', 'لم تسجّل حيواناً بعد. سجّله مرة، فيعرف المتجر جرعته ومقاسه وما يناسبه.'));
    return;
  }

  pets.forEach((p) => {
    const c = el('div', 'rq-pets__card');
    const t = el('div', 'rq-pets__t');
    t.appendChild(el('strong', null, p.name || '—'));
    t.appendChild(el('span', null, `${p.species === 'cat' ? 'قط' : 'كلب'} · ${AR(p.weight || '?')} كجم · ${STATE_LABELS[p.state] || ''}`));
    c.appendChild(t);

    const e = dailyEnergy({ species: p.species, weight: p.weight, state: p.state });
    if (e) c.appendChild(el('p', null, `الاحتياج اليومي ${AR(e.mer)} سعرة`));

    const d = weightDelta(p);
    if (d) c.appendChild(el('p', d.up ? 'rq-pets__up' : 'rq-pets__down', `${d.up ? 'زاد' : 'نقص'} ${AR(Math.abs(d.grams))} غراماً عن القياس السابق، وعدّلنا الجرعة معه.`));

    const weeks = weeksOldFrom(p.birthMs, Date.now());
    if (weeks != null) {
      const v = nextVaccine({ species: p.species, weeksOld: weeks });
      const dw = dewormingEvery(weeks);
      const s = el('div', 'rq-pets__sched');
      s.appendChild(el('span', null, `العمر ${AR(Math.floor(weeks / 4))} شهراً`));
      if (v && v.weeks) s.appendChild(el('span', null, `التالي: ${v.label} بعد ${AR(v.inWeeks)} اسبوعاً`));
      else if (v) s.appendChild(el('span', null, 'التطعيم السنوي'));
      if (dw) s.appendChild(el('span', null, `الديدان: ${dw}`));
      s.appendChild(el('em', null, 'تذكير لا نصيحة طبية — راجع طبيبك.'));
      c.appendChild(s);
    }

    const gear = gearSize({ species: p.species, weight: p.weight });
    if (gear) c.appendChild(el('p', 'rq-pets__gear', `مقاس الطوق ${gear.size} · الرقبة ${AR(gear.neck[0])} — ${AR(gear.neck[1])} سم`));

    const acts = el('div', 'rq-pets__acts');
    const ed = el('button', null, 'تعديل');
    ed.type = 'button';
    ed.addEventListener('click', () => openSheet(p.id));
    const rm = el('button', 'is-danger', 'حذف');
    rm.type = 'button';
    rm.addEventListener('click', () => {
      removePet(p.id);
      mountPetsPage(root);
    });
    acts.appendChild(ed);
    acts.appendChild(rm);
    c.appendChild(acts);
    root.appendChild(c);
  });
}

/* ═════════ الاقلاع ═════════ */

export function mountPetLayer() {
  registerPetI18n();
  scanCards();
  mountProduct();
  mountRail();
  mountReminderFromOrders();

  // زر رفيق التوقيعي في الهيدر «حيواني» — تفويض النقر لفتح ملف الحيوان.
  // مندوب على المستند فيعمل مهما أُعيد رسم الهيدر، ولا يكرّر الربط.
  if (!document.body.dataset.rqPetOpenBound) {
    document.body.dataset.rqPetOpenBound = '1';
    document.addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-rq-pet-open]');
      if (!trigger) return;
      e.preventDefault();
      openSheet();
    });
  }

  // الطبقة التجارية على صفحة المنتج: سلة الشهر ثم المقارنة
  const panel = document.querySelector('.rq-petpanel');
  if (panel) {
    mountMonthlyBundle(panel.parentNode);
    mountCompare(panel.parentNode);
  }
  document.querySelectorAll('[data-rq-pets-page]').forEach(mountPetsPage);

  // البطاقات ترندر بعد نداء الشبكة
  const ob = new MutationObserver(() => scanCards());
  ob.observe(document.body, { childList: true, subtree: true });

  document.addEventListener('rafeeq:pets', () => {
    document.querySelectorAll('.rq-petb').forEach((b) => b.remove());
    document.querySelectorAll('[data-rq-pet]').forEach((c) => {
      delete c.dataset.rqPet;
      delete c.dataset.rqMatch;
    });
    scanCards();
  });
}
