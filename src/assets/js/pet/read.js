/**
 * قراءة بيانات المنتج التي يحتاجها المحرك.
 *
 * ‼ الدرس المنقول من ثيم بشت: حمولة بطاقة المنتج عند سلة لا تحمل الخيارات
 *   ولا الخصائص، و‎getDetails‎ كذلك. فالمصدر الوحيد الذي يعمل على البطاقة هو
 *   **وسوم المنتج**. لذلك اصطلاح الوسوم هو عقد الثيم مع التاجر، ويُشرح في
 *   صفحة الدعم:
 *
 *     سعرات ٣٨٠            سعرات لكل ١٠٠ غرام
 *     كيس ٢ كجم            وزن العبوة
 *     قطط  او  كلاب        النوع الذي يناسبه المنتج
 *     عمر جرو | بالغ | كبير
 *
 * وما لا يُعلن لا يُحتسب: بلا وسم سعرات لا جرعة، وبلا وسم نوع لا نقول
 * «لا يناسب حيوانك» — نسكت. الادعاء اسوأ من الصمت.
 */

const AR_DIGITS = /[٠-٩۰-۹]/g;

/** الارقام الهندية والفارسية الى لاتينية — مصيدة كلّفتنا مطابقة فاشلة في بشت */
export function toAscii(str) {
  return String(str == null ? '' : str).replace(AR_DIGITS, (d) => {
    const c = d.charCodeAt(0);
    return String(c >= 0x06f0 ? c - 0x06f0 : c - 0x0660);
  });
}

const norm = (s) =>
  toAscii(s)
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه');

/** كل النصوص التي قد تحمل الوسوم: الاسم والوسوم والوصف */
export function productText(product) {
  if (!product) return '';
  const tags = (product.tags || [])
    .map((t) => (typeof t === 'string' ? t : t && t.name) || '')
    .join(' ');
  return [product.name, tags, product.description, product.subtitle].filter(Boolean).join(' ');
}

/** سعرات لكل ١٠٠ غرام */
export function kcalOf(product) {
  const t = norm(productText(product));
  const m = t.match(/(?:سعرات|كالوري|kcal|calorie)\D{0,6}(\d{2,4})/);
  if (m) return Number(m[1]);
  const m2 = t.match(/(\d{2,4})\s*(?:سعره|سعرة|kcal)/);
  return m2 ? Number(m2[1]) : null;
}

/** وزن العبوة بالكيلو — يقبل «كيس ٢ كجم» و«500 جرام» و«1.5kg» */
export function bagKgOf(product) {
  const t = norm(productText(product));
  const kg = t.match(/(\d+(?:[.,]\d+)?)\s*(?:كجم|كيلو|kg)/);
  if (kg) return parseFloat(String(kg[1]).replace(',', '.'));
  const g = t.match(/(\d{3,4})\s*(?:جرام|جم|g\b)/);
  if (g) return Number(g[1]) / 1000;
  return null;
}

/** النوع الذي يناسبه المنتج: 'dog' | 'cat' | null اذا لم يُعلن */
export function speciesOf(product) {
  const t = norm(productText(product));
  const cat = /(قطط|قطه|قط\b|cat|kitten)/.test(t);
  const dog = /(كلاب|كلب|dog|puppy)/.test(t);
  if (cat && !dog) return 'cat';
  if (dog && !cat) return 'dog';
  return null;
}

/** الفئة العمرية المعلنة: 'puppy' | 'adult' | 'senior' | null */
export function ageBandOf(product) {
  const t = norm(productText(product));
  if (/(جرو|هريره|هريرة|puppy|kitten)/.test(t)) return 'puppy';
  if (/(كبير|مسن|senior)/.test(t)) return 'senior';
  if (/(بالغ|adult)/.test(t)) return 'adult';
  return null;
}

/**
 * هل هذا المنتج لنوع آخر؟ يرجع true فقط اذا **اعلن** نوعا يخالف نوع الحيوان.
 * الصمت لا يعني الرفض.
 */
export function isForOtherSpecies(product, pet) {
  if (!pet) return false;
  const s = speciesOf(product);
  return !!s && s !== pet.species;
}
