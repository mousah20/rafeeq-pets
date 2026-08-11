/**
 * ملف الحيوان — الطبقة التي تجعل المتجر يخاطب حيوان الزائر باسمه.
 *
 * قرار مقصود: **عدة حيوانات لا واحد**. البيت السعودي فيه قط وكلب،
 * وثيم يفترض حيوانا واحدا يخرج ارقاما خاطئة لصاحب حيوانين.
 * كل حيوان له معرّف ثابت، وواحد منها «النشط» الذي تُحسب عليه الواجهة.
 *
 * ‼ نحفظ المدخلات لا النواتج: الوزن والعمر والحالة تبقى، والجرعة تُحسب
 *   في كل مرة. لو صحّحنا جدولا لاحقا تصحّ الارقام القديمة معه.
 *
 * التخزين محلي بالكامل — لا نرسل بيانات حيوان احد الى اي مكان.
 */

const KEY = 'rafeeq:pets';
const ACTIVE = 'rafeeq:pets:active';

const rid = () => 'p' + Math.random().toString(36).slice(2, 9);

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

function write(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
    document.dispatchEvent(new CustomEvent('rafeeq:pets', { detail: { list } }));
  } catch (e) {
    /* التصفح الخاص: الميزة تعمل بلا حفظ */
  }
}

export function allPets() {
  return read();
}

export function activePet() {
  const list = read();
  if (!list.length) return null;
  let id;
  try {
    id = localStorage.getItem(ACTIVE);
  } catch (e) {
    id = null;
  }
  return list.find((p) => p.id === id) || list[0];
}

export function setActive(id) {
  try {
    localStorage.setItem(ACTIVE, id);
  } catch (e) {
    /* لا شيء */
  }
  document.dispatchEvent(new CustomEvent('rafeeq:pets', { detail: { list: read(), active: id } }));
}

/**
 * حفظ حيوان. الحقول: name, species (dog|cat), weight, state, birthMs, allergies[]
 * يرجع الحيوان بعد الحفظ.
 */
export function savePet(pet) {
  const list = read();
  const clean = {
    id: pet.id || rid(),
    name: String(pet.name || '').slice(0, 24),
    species: pet.species === 'cat' ? 'cat' : 'dog',
    weight: Number(pet.weight) || null,
    state: pet.state || 'adult',
    birthMs: Number.isFinite(Number(pet.birthMs)) ? Number(pet.birthMs) : null,
    allergies: Array.isArray(pet.allergies) ? pet.allergies.slice(0, 6) : [],
    // سجل الوزن: نضيف قراءة جديدة فقط ان تغيّر الوزن
    weights: Array.isArray(pet.weights) ? pet.weights.slice(-24) : [],
  };
  const i = list.findIndex((p) => p.id === clean.id);
  const prev = i > -1 ? list[i] : null;

  if (clean.weight && (!prev || prev.weight !== clean.weight)) {
    clean.weights = [...(prev ? prev.weights || [] : []), { at: Date.now(), kg: clean.weight }].slice(-24);
  }

  if (i > -1) list[i] = clean;
  else list.push(clean);
  write(list);
  if (list.length === 1) setActive(clean.id);
  return clean;
}

export function removePet(id) {
  write(read().filter((p) => p.id !== id));
}

/** فرق الوزن عن اخر قراءة سابقة — يستعمله متعقب الوزن */
export function weightDelta(pet) {
  const w = (pet && pet.weights) || [];
  if (w.length < 2) return null;
  const last = w[w.length - 1];
  const before = w[w.length - 2];
  const diff = Math.round((last.kg - before.kg) * 1000);
  if (!diff) return null;
  return { grams: diff, since: before.at, up: diff > 0 };
}

/* ───────── مشتريات الطعام: لحساب تاريخ النفاد ───────── */

const BUYS = 'rafeeq:pets:buys';

export function recordPurchase({ petId, productId, bagKg, grams, name }) {
  try {
    const raw = localStorage.getItem(BUYS);
    const list = raw ? JSON.parse(raw) : [];
    const next = Array.isArray(list) ? list : [];
    next.push({
      petId: petId || null,
      productId: productId || null,
      name: name || '',
      bagKg: Number(bagKg) || null,
      grams: Number(grams) || null,
      at: Date.now(),
    });
    localStorage.setItem(BUYS, JSON.stringify(next.slice(-30)));
  } catch (e) {
    /* لا شيء */
  }
}

export function purchases(petId) {
  try {
    const raw = localStorage.getItem(BUYS);
    const list = raw ? JSON.parse(raw) : [];
    return (Array.isArray(list) ? list : []).filter((b) => !petId || b.petId === petId);
  } catch (e) {
    return [];
  }
}
