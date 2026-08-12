/**
 * الطبقة التجارية: سلّة الشهر، ومقارنة الاطعمة، وتذكير اعادة الشراء من طلبات
 * سلة الحقيقية لا من تخزين المتصفح وحده.
 *
 * ‼ قاعدة مستمرة: كل رقم يُعرض هنا مصدره وسم اعلنه التاجر او طلب فعلي.
 *   ولا نضيف شيئا الى السلة الا بضغطة صريحة من الزائر، ونقول ماذا اضفنا.
 */
import { dailyGrams, bagDuration, refillDate } from './engine';
import { activePet, purchases } from './profile';
import { kcalOf, bagKgOf, speciesOf, toAscii, productText } from './read';
import { t } from './i18n';

const AR = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
const el = (t, c, x) => {
  const e = document.createElement(t);
  if (c) e.className = c;
  if (x != null) e.textContent = x;
  return e;
};

/** البروتين والدهن لكل ١٠٠ غرام من الوسوم — للمقارنة */
export function macroOf(product) {
  const t = toAscii(productText(product)).toLowerCase();
  const pr = t.match(/(?:بروتين|protein)\D{0,6}(\d{1,2})/);
  const fa = t.match(/(?:دهن|دهون|fat)\D{0,6}(\d{1,2})/);
  return { protein: pr ? Number(pr[1]) : null, fat: fa ? Number(fa[1]) : null };
}

/* ═════════ ١ · سلّة الشهر ═════════ */

/**
 * تحسب كم كيساً يحتاجه الحيوان لثلاثين يوما من هذا المنتج،
 * ثم تضيف الكمية الصحيحة — لا كيسا واحدا افتراضا.
 */
function monthlyNeed(product, pet) {
  const kcal = kcalOf(product);
  const bag = bagKgOf(product);
  if (!kcal || !bag || !pet) return null;
  const dose = dailyGrams({ species: pet.species, weight: pet.weight, state: pet.state, kcalPer100g: kcal });
  if (!dose) return null;
  const needKg = (dose.grams * 30) / 1000;
  const bags = Math.max(1, Math.ceil(needKg / bag));
  return { bags, needKg: Math.round(needKg * 10) / 10, grams: dose.grams, days: bagDuration({ bagKg: bag * bags, grams: dose.grams }) };
}

export function mountMonthlyBundle(root) {
  const pet = activePet();
  if (!root || !pet) return;
  let product = null;
  try {
    product = JSON.parse(document.querySelector('[data-rq-product]')?.textContent || 'null');
  } catch (e) {
    product = null;
  }
  if (!product) return;
  const need = monthlyNeed(product, pet);
  if (!need) return;

  const box = el('div', 'rq-bundle');
  box.appendChild(el('strong', null, `سلّة ${pet.name || 'حيوانك'} الشهرية`));
  box.appendChild(el('p', null, `${pet.name || 'حيوانك'} يحتاج ${AR(need.needKg)} كجم في الشهر، اي ${AR(need.bags)} ${need.bags > 1 ? 'اكياس' : 'كيس'} من هذا المنتج.`));

  const btn = el('button', 'rq-bundle__btn', `اضف ${AR(need.bags)} ${need.bags > 1 ? 'اكياس' : 'كيس'} لشهر كامل`);
  btn.type = 'button';
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    btn.textContent = t('rafeeq.bundle_adding');
    try {
      await salla.cart.addItem({ id: product.id, quantity: need.bags });
      btn.textContent = t('rafeeq.bundle_added', { bags: AR(need.bags), days: AR(need.days || 30) });
    } catch (e) {
      btn.disabled = false;
      btn.textContent = t('rafeeq.bundle_failed');
    }
  });
  box.appendChild(btn);
  box.appendChild(el('em', null, 'الكمية محسوبة على جرعة حيوانك، لا رقم ثابت.'));
  root.appendChild(box);
}

/* ═════════ ٢ · مقارنة الاطعمة ═════════ */

export async function mountCompare(root) {
  if (!root) return;
  let product = null;
  try {
    product = JSON.parse(document.querySelector('[data-rq-product]')?.textContent || 'null');
  } catch (e) {
    product = null;
  }
  if (!product) return;
  const myKcal = kcalOf(product);
  if (!myKcal) return; // لا نقارن ما لا نعرف سعراته

  const sp = speciesOf(product);
  let list = [];
  try {
    const r = await salla.product.fetch({ source: 'latest', limit: 20 });
    list = (r && (r.data || r)) || [];
  } catch (e) {
    return;
  }

  const rows = list
    .filter((p) => String(p.id) !== String(product.id))
    .filter((p) => !sp || speciesOf(p) === sp)
    .map((p) => ({ p, kcal: kcalOf(p), ...macroOf(p) }))
    .filter((x) => x.kcal)
    .slice(0, 4);

  if (!rows.length) return;

  const mine = { p: product, kcal: myKcal, ...macroOf(product) };
  const all = [mine, ...rows];

  const box = el('div', 'rq-compare');
  box.appendChild(el('h3', null, 'مقارنة بالاطعمة المشابهة'));
  const tbl = el('table');
  const th = el('tr');
  ['المنتج', 'سعرة/١٠٠غ', 'بروتين', 'دهن'].forEach((h) => th.appendChild(el('th', null, h)));
  tbl.appendChild(th);

  all.forEach((x, i) => {
    const tr = el('tr', i === 0 ? 'is-me' : '');
    const name = el('td');
    if (i === 0) name.textContent = t('rafeeq.compare_this_product', { name: x.p.name });
    else {
      const a = el('a', null, x.p.name);
      a.href = x.p.url || '#';
      name.appendChild(a);
    }
    tr.appendChild(name);
    tr.appendChild(el('td', null, AR(x.kcal)));
    tr.appendChild(el('td', null, x.protein ? `${AR(x.protein)}٪` : '—'));
    tr.appendChild(el('td', null, x.fat ? `${AR(x.fat)}٪` : '—'));
    tbl.appendChild(tr);
  });
  box.appendChild(tbl);
  box.appendChild(el('p', null, 'الارقام كما اعلنها المتجر في وسوم المنتج، والشرطة تعني ان الرقم غير معلن.'));
  root.appendChild(box);
}

/* ═════════ ٣ · التذكير من طلبات سلة الحقيقية ═════════ */

/**
 * يبحث في طلبات العميل عن اخر طعام اشتراه، ويحسب تاريخ نفاده.
 * الطلبات متاحة للعميل المسجّل فقط، فنسقط الى سجل المتصفح للزائر.
 */
export async function lastFoodPurchase(pet) {
  if (!pet) return null;

  // ١ الطلبات الحقيقية
  try {
    if (window.salla && salla.order && salla.order.fetch) {
      const r = await salla.order.fetch({ per_page: 10 });
      const orders = (r && (r.data || r)) || [];
      for (let i = orders.length - 1; i >= 0; i -= 1) {
        const o = orders[i];
        const items = o.items || o.products || [];
        for (const it of items) {
          const kcal = kcalOf(it);
          const bag = bagKgOf(it);
          if (!kcal || !bag) continue;
          const dose = dailyGrams({ species: pet.species, weight: pet.weight, state: pet.state, kcalPer100g: kcal });
          if (!dose) continue;
          const at = Date.parse(o.date && (o.date.date || o.date)) || Date.parse(o.created_at) || null;
          if (!at) continue;
          return { at, bagKg: bag * (it.quantity || 1), grams: dose.grams, productId: it.product_id || it.id, name: it.name };
        }
      }
    }
  } catch (e) {
    /* الزائر غير مسجّل او الطلبات غير متاحة — نسقط للاحتياطي */
  }

  // ٢ سجل المتصفح
  const buys = purchases(pet.id);
  if (!buys.length) return null;
  return buys[buys.length - 1];
}

export async function mountReminderFromOrders() {
  const pet = activePet();
  if (!pet || document.querySelector('.rq-petremind')) return;
  const last = await lastFoodPurchase(pet);
  if (!last) return;
  const days = bagDuration({ bagKg: last.bagKg, grams: last.grams });
  const when = refillDate(last.at, days);
  if (!when) return;
  const left = Math.ceil((when - Date.now()) / 86400000);
  if (left > 7 || left < -30) return;

  const bar = el('div', 'rq-petremind');
  bar.appendChild(el('strong', null, left > 0
    ? `كيس ${pet.name || 'حيوانك'} يخلص بعد ${AR(left)} ${left === 1 ? 'يوم' : 'ايام'}`
    : `كيس ${pet.name || 'حيوانك'} خلص — الجرعة ${AR(last.grams)} غراماً يومياً`));
  const b = el('a', 'rq-petremind__btn', 'اعد الشراء');
  b.href = last.productId ? `/p${last.productId}` : '#';
  bar.appendChild(b);
  const x = el('button', 'rq-petremind__x', '×');
  x.type = 'button';
  x.addEventListener('click', () => bar.remove());
  bar.appendChild(x);
  document.body.appendChild(bar);
}
