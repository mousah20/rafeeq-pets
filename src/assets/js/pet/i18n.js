/**
 * نصوص طبقة الحيوانات عبر salla.lang — بلغتي المتجر، على نمط
 * add-product-toast.js نفسه (addBulk ثم get).
 */
const KEYS = {
  'rafeeq.bundle_adding': { ar: 'نضيف…', en: 'Adding…' },
  'rafeeq.bundle_added': { ar: 'اضفنا :bags — يكفي :days يوماً', en: 'Added :bags — enough for :days days' },
  'rafeeq.bundle_failed': { ar: 'تعذر الاضافة — حاول مرة اخرى', en: 'Could not add it — please try again' },
  'rafeeq.compare_this_product': { ar: ':name (هذا المنتج)', en: ':name (this product)' },
  'rafeeq.rail_unknown_kept': { ar: ':count منتجاً لم يُعلن النوع الذي يناسبه — ابقيناها ظاهرة.', en: ':count products do not declare a suitable species — we kept them visible.' },
};

let registered = false;

export function registerPetI18n() {
  if (registered || !window.salla) return;
  registered = true;
  salla.lang.onLoaded(() => salla.lang.addBulk(KEYS));
}

export function t(key, params) {
  return salla.lang.get(key, params);
}
