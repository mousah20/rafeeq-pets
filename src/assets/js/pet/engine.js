/**
 * محرك رفيق — الحساب العلمي الذي تقف عليه كل الميزات.
 *
 * لا نخترع ارقاما. الجرعة تُحسب كما يحسبها البيطري:
 *   RER = 70 × (الوزن بالكيلو ^ 0.75)        احتياج الراحة من السعرات
 *   MER = RER × معامل الحالة                  الاحتياج اليومي الفعلي
 *   الجرام/يوم = MER ÷ (سعرات المنتج لكل 100غ) × 100
 *
 * معاملات الحالة من جداول التغذية البيطرية الشائعة (NRC / WSAVA):
 * جرو حتى 4 اشهر 3.0، وحتى سنة 2.0، بالغ سليم 1.6 للكلاب و1.2 للقطط،
 * معقوم 1.4 و1.0، تنحيف 1.0 و0.8، حامل 1.8 و1.6، مرضع 3.0 و2.5.
 *
 * ‼ قاعدة حاكمة: ما لا نعرفه لا نحسبه. لا سعرات على المنتج ⇒ لا جرعة،
 *   ونصرّح بذلك بدل ان نخمّن. الخطأ هنا يمس صحة حيوان لا مقاس ثوب.
 */

/** معاملات الاحتياج اليومي: [كلب, قط] */
const FACTOR = {
  puppy_4m: [3.0, 2.5],
  puppy_1y: [2.0, 1.8],
  adult: [1.6, 1.2],
  neutered: [1.4, 1.0],
  weight_loss: [1.0, 0.8],
  pregnant: [1.8, 1.6],
  nursing: [3.0, 2.5],
  senior: [1.4, 1.1],
};

const SPECIES = { dog: 0, cat: 1 };

/** حدود وزن معقولة لكل نوع — خارجها نرفض الحساب بدل ان نخرج برقم مضحك */
const WEIGHT_RANGE = { dog: [0.5, 90], cat: [0.4, 14] };

export function rer(kg) {
  const w = Number(kg);
  if (!w || w <= 0) return null;
  return 70 * Math.pow(w, 0.75);
}

/**
 * الاحتياج اليومي من السعرات.
 * @returns {{rer:number, mer:number, factor:number}|null}
 */
export function dailyEnergy({ species = 'dog', weight, state = 'adult' }) {
  const sp = SPECIES[species] === undefined ? 0 : SPECIES[species];
  const range = WEIGHT_RANGE[species] || WEIGHT_RANGE.dog;
  const w = Number(weight);
  if (!w || w < range[0] || w > range[1]) return null;

  const base = rer(w);
  if (!base) return null;
  const f = (FACTOR[state] || FACTOR.adult)[sp];
  return { rer: Math.round(base), mer: Math.round(base * f), factor: f };
}

/**
 * الجرعة اليومية بالجرام من سعرات المنتج.
 * kcalPer100g قد تكون غير معروفة — نرجع null ولا نخمّن.
 */
export function dailyGrams({ species, weight, state, kcalPer100g }) {
  const e = dailyEnergy({ species, weight, state });
  const k = Number(kcalPer100g);
  if (!e || !k || k <= 0) return null;
  return { grams: Math.round((e.mer / k) * 100), mer: e.mer, rer: e.rer };
}

/**
 * كم يوما يكفي هذا الكيس؟
 * bagKg وزن الكيس بالكيلو.
 */
export function bagDuration({ bagKg, grams }) {
  const kg = Number(bagKg);
  const g = Number(grams);
  if (!kg || !g || g <= 0) return null;
  const days = Math.floor((kg * 1000) / g);
  return days > 0 ? days : null;
}

/** تاريخ النفاد من تاريخ الشراء وعدد الايام */
export function refillDate(purchasedAtMs, days) {
  const t = Number(purchasedAtMs);
  const d = Number(days);
  // ‼ لا نستعمل !t هنا: الصفر وقت صالح، والحرس الكسول يرفضه بلا سبب
  if (!Number.isFinite(t) || t < 0 || !Number.isFinite(d) || d <= 0) return null;
  return t + d * 86400000;
}

/**
 * مكونات خطرة على الحيوانات — قائمة مختصرة متفق عليها بيطريا.
 * تُطابق على نص (اسم المنتج ووسومه ووصفه)، والمطابقة تحذير لا منع.
 */
const HAZARDS = [
  { key: 'chocolate', ar: 'شوكولاتة', words: ['شوكولا', 'شوكولاتة', 'chocolate', 'cocoa', 'كاكاو'] },
  { key: 'onion', ar: 'بصل او ثوم', words: ['بصل', 'ثوم', 'onion', 'garlic'] },
  { key: 'raisin', ar: 'زبيب او عنب', words: ['زبيب', 'عنب', 'raisin', 'grape'] },
  { key: 'xylitol', ar: 'إكسيليتول', words: ['اكسيليتول', 'إكسيليتول', 'xylitol'] },
  { key: 'macadamia', ar: 'مكاداميا', words: ['مكاداميا', 'macadamia'] },
  { key: 'caffeine', ar: 'كافيين', words: ['قهوة', 'كافيين', 'coffee', 'caffeine'] },
  { key: 'cooked_bone', ar: 'عظام مطبوخة', words: ['عظام مطبوخة', 'cooked bone'] },
  { key: 'alcohol', ar: 'كحول', words: ['كحول', 'alcohol'] },
];

/** مسببات الحساسية الشائعة — تُطابق على ما اعلنه صاحب الحيوان */
const ALLERGENS = [
  { key: 'chicken', ar: 'دجاج', words: ['دجاج', 'chicken'] },
  { key: 'beef', ar: 'لحم بقري', words: ['بقر', 'beef'] },
  { key: 'fish', ar: 'سمك', words: ['سمك', 'تونة', 'سلمون', 'fish', 'tuna', 'salmon'] },
  { key: 'grain', ar: 'حبوب', words: ['حبوب', 'قمح', 'ذرة', 'grain', 'wheat', 'corn'] },
  { key: 'dairy', ar: 'حليب', words: ['حليب', 'البان', 'dairy', 'milk'] },
];

const norm = (s) =>
  String(s == null ? '' : s)
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[ـً-ْ]/g, '');

/** يرجع اسماء المكونات الخطرة الموجودة في النص */
export function hazardsIn(text) {
  const t = norm(text);
  if (!t) return [];
  return HAZARDS.filter((h) => h.words.some((w) => t.includes(norm(w)))).map((h) => h.ar);
}

/** يرجع مسببات الحساسية التي يتحسسها هذا الحيوان وتوجد في النص */
export function allergensIn(text, petAllergies = []) {
  const t = norm(text);
  if (!t || !petAllergies.length) return [];
  const wanted = petAllergies.map(norm);
  return ALLERGENS.filter(
    (a) => wanted.includes(norm(a.key)) || wanted.some((w) => norm(a.ar).includes(w))
  )
    .filter((a) => a.words.some((w) => t.includes(norm(w))))
    .map((a) => a.ar);
}

/**
 * مقاس الطوق والحمّالة من الوزن — جدول شائع عند مصنّعي المستلزمات.
 * القياسات محيط بالسنتيمتر.
 */
const GEAR = [
  { key: 'XS', dog: [0.5, 4], cat: [0.4, 3], neck: [20, 28], chest: [30, 40] },
  { key: 'S', dog: [4, 10], cat: [3, 5], neck: [28, 36], chest: [40, 52] },
  { key: 'M', dog: [10, 22], cat: [5, 8], neck: [36, 46], chest: [52, 66] },
  { key: 'L', dog: [22, 40], cat: [8, 14], neck: [46, 58], chest: [66, 82] },
  { key: 'XL', dog: [40, 90], cat: null, neck: [58, 70], chest: [82, 100] },
];

export function gearSize({ species = 'dog', weight }) {
  const w = Number(weight);
  if (!w) return null;
  const row = GEAR.find((r) => {
    const rng = r[species === 'cat' ? 'cat' : 'dog'];
    return rng && w >= rng[0] && w <= rng[1];
  });
  if (!row) return null;
  // نرجع ارقاما خاما لا نصا مصاغا: التصيير مسؤولية الواجهة وحدها،
  // والا خرجت الشاشة بارقام مختلطة هندية وغربية.
  return { size: row.key, neck: row.neck, chest: row.chest };
}

/**
 * جدول التطعيمات والديدان بالعمر — **تذكير لا نصيحة طبية**.
 * الاعمار بالاسابيع، والمصدر جداول الجمعيات البيطرية الشائعة.
 */
const SCHEDULE = {
  dog: [
    { weeks: 6, ar: 'الجرعة الاولى (نزلة معوية ونكلاس)' },
    { weeks: 9, ar: 'الجرعة الثانية (خماسي)' },
    { weeks: 12, ar: 'الجرعة الثالثة (خماسي) + السعار' },
    { weeks: 16, ar: 'جرعة معززة' },
    { weeks: 52, ar: 'التطعيم السنوي' },
  ],
  cat: [
    { weeks: 8, ar: 'الجرعة الاولى (ثلاثي)' },
    { weeks: 12, ar: 'الجرعة الثانية (ثلاثي)' },
    { weeks: 16, ar: 'السعار' },
    { weeks: 52, ar: 'التطعيم السنوي' },
  ],
};

/** الديدان: كل اسبوعين حتى 12 اسبوعا، ثم شهريا حتى 6 اشهر، ثم كل 3 اشهر */
export function dewormingEvery(weeksOld) {
  const w = Number(weeksOld);
  if (!w) return null;
  if (w <= 12) return 'كل اسبوعين';
  if (w <= 26) return 'شهريا';
  return 'كل ثلاثة اشهر';
}

/** ما التالي في جدول التطعيم بحسب العمر بالاسابيع */
export function nextVaccine({ species = 'dog', weeksOld }) {
  const list = SCHEDULE[species === 'cat' ? 'cat' : 'dog'];
  const w = Number(weeksOld);
  if (!w) return null;
  const next = list.find((x) => x.weeks > w);
  return next
    ? { weeks: next.weeks, label: next.ar, inWeeks: next.weeks - w }
    : { weeks: null, label: 'التطعيم السنوي', inWeeks: null };
}

/** عمر بالاسابيع من تاريخ الميلاد بالمللي ثانية */
export function weeksOldFrom(birthMs, nowMs) {
  const b = Number(birthMs);
  const n = Number(nowMs);
  if (!Number.isFinite(b) || !Number.isFinite(n) || b < 0 || n < b) return null;
  return Math.floor((n - b) / (7 * 86400000));
}

export const STATES = Object.keys(FACTOR);
export const HAZARD_LIST = HAZARDS.map((h) => h.ar);
