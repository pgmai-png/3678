/* 3678% · cliente
   - api: remoteApi() habla con Supabase (REST + RPC + Edge Function «ia»); demoApi() imita
     las mismas reglas en este navegador cuando config.js está vacío.
   - El índice, las rachas y los comodines se calculan aquí a partir de la XP diaria que da el
     servidor; la XP solo la escribe el servidor. */
'use strict';
(() => {

// ─── Constantes ──────────────────────────────────────────────────────────────
const CFG = window.APP_CONFIG || {};
// ?demo en la URL fuerza el modo demo aunque haya backend configurado (para enseñar la app o probarla)
const DEMO = !(CFG.supabaseUrl && CFG.supabaseKey) || new URLSearchParams(location.search).has('demo');
const DAY_CAP = 250;
const DAY_GOAL = 50;
const PALETTE = ['#3A47F5', '#EF5B3B', '#12A17C', '#D99A0B', '#8B5CF6', '#E0457B', '#0E9AB0', '#6F9A1A'];
const RANKS = ['Novato', 'Aprendiz', 'Constante', 'Disciplinado', 'Veterano', 'Experto', 'Maestro', 'Leyenda', 'Compuesto'];
const P = {
  libro: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11',
  pesa: 'M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11',
  moneda: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM14.6 9.6c-.5-1-1.5-1.6-2.6-1.6-1.4 0-2.5.8-2.5 2s1.1 1.7 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2c-1.1 0-2.1-.6-2.6-1.6M12 6.5V8M12 16v1.5',
  maletin: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  bombilla: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
  gente: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.8c1.8.7 3 2.5 3 5.2',
  codigo: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
  pluma: 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3',
  hoja: 'M5 19C5 11 10 5 20 5c0 10-6 15-14 15M5 19l7-7',
  corazon: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  carrera: 'M13.5 3.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM8 21l3-6 3 2v4.5M6.5 12l3.5-3 4 1 2 3h3M11 15l-1-5',
  diana: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2z',
  nota: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  // interfaz
  hoy: 'M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z',
  bandera: 'M5 21V4M5 4h12l-2.5 4.5L17 13H5',
  trofeo: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 21h8M9 18h6',
  radar: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 8l4 2.3v4.4L12 17l-4-2.3v-4.4z',
  yo: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5',
  mas: 'M12 5v14M5 12h14',
  puntos: 'M5 12h.01M12 12h.01M19 12h.01',
  check: 'M5 12.5l4.5 4.5L19 7',
  chispa: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z',
  llama: 'M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3-.5-3 0-6 1-8.5z',
  copo: 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9',
  pulgar: 'M7 11v9H4v-9zM7 11l4-8c1.5 0 2.5 1 2.5 2.5V9h5a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.3 20H7',
  cerrar: 'M6 6l12 12M18 6L6 18',
  compartir: 'M4 12v7h16v-7M12 3v12M7 8l5-5 5 5',
  copiar: 'M9 9h11v11H9zM5 15H4V4h11v1',
  candado: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  editar: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  sube: 'M4 17l6-6 4 4 7-8M15 7h6v6',
  deshacer: 'M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7.5v.5',
  reloj: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  ajustes: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z'
};
const KIND = { registro: 'Registro', habito: 'Reto', mision: 'Misión', diaria: 'Diaria', semanal: 'Semanal', mensual: 'Mensual', reto: 'Reto' };
const AREA_ICONS = ['libro', 'pesa', 'carrera', 'moneda', 'maletin', 'codigo', 'bombilla', 'gente', 'corazon', 'pluma', 'nota', 'hoja', 'diana'];
const TEMPLATES = [
  { name: 'Estudios', icon: 'libro', color: 0, habits: [['Estudiar 1 hora', 20], ['Repasar 15 min con tarjetas', 10], ['Simulacro o tanda de ejercicios', 25, 'week', 2]], kw: ['estudi', 'clase', 'examen', 'apuntes', 'mates', 'temario', 'curso', 'ejercicios', 'repas'] },
  { name: 'Cuerpo', icon: 'pesa', color: 1, habits: [['Entrenar o caminar 30 min', 20], ['Dormir 7 horas o más', 10], ['Sesión de fuerza', 25, 'week', 3]], kw: ['gym', 'gimnasio', 'corr', 'entren', 'pesas', 'andar', 'camin', 'yoga', 'km', 'flexiones', 'nad', 'bici', 'pádel', 'padel', 'fútbol'] },
  { name: 'Dinero', icon: 'moneda', color: 3, habits: [['Apuntar los gastos del día', 5], ['Un día sin compras caprichosas', 10], ['Revisar presupuesto y ahorro', 20, 'week', 1]], kw: ['ahorr', 'gasto', 'invert', 'dinero', 'presupuesto', '€', 'euro', 'factura', 'bolsa'] },
  { name: 'Trabajo', icon: 'maletin', color: 6, habits: [['Bloque de trabajo profundo', 25], ['Planificar el día en 5 min', 5], ['Bandeja de entrada a cero', 10, 'week', 3]], kw: ['trabaj', 'cliente', 'reunión', 'reunion', 'tarea', 'email', 'oficina', 'informe'] },
  { name: 'Mente', icon: 'bombilla', color: 4, habits: [['Meditar 10 minutos', 10], ['Leer 20 páginas', 15], ['Escribir 3 líneas de diario', 5]], kw: ['medit', 'respir', 'diario', 'terapia', 'dorm', 'descans', 'leí', 'leer', 'libro', 'lectura'] },
  { name: 'Relaciones', icon: 'gente', color: 5, habits: [['Hablar con alguien importante', 10], ['Comida o cena sin móvil', 10], ['Quedar con un amigo', 20, 'week', 1]], kw: ['amig', 'familia', 'madre', 'padre', 'abuel', 'pareja', 'llam', 'qued', 'cena', 'herman'] },
  { name: 'Proyecto propio', icon: 'codigo', color: 2, habits: [['Avanzar en el proyecto', 20], ['Publicar o enseñar un avance', 15, 'week', 2], ['Aprender algo nuevo 20 min', 10]], kw: ['program', 'código', 'codigo', 'app', 'web', 'proyecto', 'negocio', 'agencia', 'diseñ', 'cliente'] },
  { name: 'Creatividad', icon: 'pluma', color: 7, habits: [['Crear algo 20 minutos', 15], ['Practicar 10 min tu técnica', 10], ['Terminar y compartir una pieza', 25, 'week', 1]], kw: ['escrib', 'dibuj', 'músic', 'music', 'guitarra', 'piano', 'foto', 'vídeo', 'video', 'pint'] }
];
const ERR = {
  tope_diario: 'Has llegado al tope de 250 XP de hoy. Mañana más.',
  ambito_invalido: 'Esa habilidad ya no existe. Recarga la app.',
  habito_no_hoy: 'Ese hábito no toca hoy.',
  sin_dispositivos: 'Este dispositivo no está suscrito. Activa el recordatorio primero.',
  demasiados_ambitos: 'Puedes tener como mucho 12 habilidades.',
  demasiados_habitos: 'Máximo 8 hábitos activos. Archiva alguno antes de crear otro.',
  demasiadas_misiones: 'Tienes 15 misiones activas. Completa o descarta alguna antes.',
  mision_caducada: 'Esa misión ya ha caducado.',
  mision_invalida: 'Esa misión ya no está activa.',
  compromiso_activo: 'Un compromiso no se puede descartar: o lo cumples o baja tu progreso −1%.',
  habito_invalido: 'Ese hábito ya no está activo.',
  texto_corto: 'Escribe un poco más sobre lo que has hecho.',
  no_borrable: 'Solo puedes borrar registros de hoy.',
  codigo_invalido: 'No hay ninguna liga con ese código.',
  liga_llena: 'Esa liga ya tiene 8 personas.',
  demasiadas_ligas: 'Puedes estar como mucho en 5 ligas.',
  sin_mes_previo: 'La ruleta se abre cuando la liga ha jugado un mes completo con al menos 2 personas.',
  sin_castigos: 'Añade al menos un castigo a la ruleta.',
  limite_diario_ia: 'Has llegado al límite diario de IA. Registra sin IA hasta mañana.',
  stripe_sin_configurar: 'Pagos activándose muy pronto.',
  sin_suscripcion: 'No hay ninguna suscripción que gestionar.',
  stripe_error: 'No se ha podido conectar con el sistema de pago. Inténtalo en un rato.',
  ya_pro: 'Ya eres Pro. Para cambiar de plan, entra en «Gestionar suscripción».',
  otra_cuenta: 'Esta compra de Apple pertenece a otra cuenta de 3678%.',
  compra_invalida: 'Apple no ha podido verificar la compra. Si se te ha cobrado, pulsa «Restaurar compras».',
  apple_error: 'No se ha podido completar la compra con Apple. Inténtalo de nuevo.',
  limite_free_ambitos: 'En Gratis puedes tener 4 habilidades. Con Pro llegas a 12.',
  limite_free_retos: 'En Gratis puedes tener 5 retos activos. Con Pro llegas a 8.',
  limite_free_ligas: 'En Gratis puedes estar en 1 liga. Con Pro, en varias a la vez.',
  demasiados_intentos: 'Demasiados códigos probados. Espera una hora y vuelve a intentarlo.',
  suscripcion_activa: 'Tienes una suscripción Pro activa. Cancélala en «Gestionar suscripción» y vuelve a intentarlo.',
  ia_sin_cuota: 'La IA gratuita está saturada ahora mismo. Prueba en un rato o registra sin IA.',
  ia_sin_configurar: 'La IA no está configurada en el servidor. Registra sin IA.',
  ia_error: 'La IA no ha respondido bien. Inténtalo otra vez.',
  ia_formato: 'La IA no ha respondido bien. Inténtalo otra vez.',
  sin_ambitos: 'Crea primero una habilidad.',
  nombre_usado: 'Ese nombre ya está cogido. Prueba otro.',
  nudge_hoy: 'Ya le has dado un toque hoy en esta liga.',
  rival_fuera: 'Esa persona ya no está en la liga.',
  red: 'Sin conexión. Revisa la red e inténtalo de nuevo.',
  sesion: 'Tu sesión ha caducado. Entra otra vez.'
};

// ─── Utilidades ──────────────────────────────────────────────────────────────
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k === 'vars') for (const [n, val] of Object.entries(v)) el.style.setProperty(n, val);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, kids);
  return el;
}
function append(el, kids) {
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
}
const NS = 'http://www.w3.org/2000/svg';
function s(tag, attrs, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, v);
  append(el, kids);
  return el;
}
const icon = (name, cls) => s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', class: cls }, s('path', { d: P[name] || P.diana }));
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
const color = i => PALETTE[((i | 0) % 8 + 8) % 8];
const initial = name => (String(name || '?').trim()[0] || '?').toUpperCase();
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* idem */ } }
};

// Fechas: el día de juego es el de Madrid, igual que en el servidor
const keyFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' });
const dk = (d = new Date()) => keyFmt.format(d);
const addDays = (k, n) => { const d = new Date(k + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const diffDays = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
const monthOf = k => k.slice(0, 7);
const isoDow = k => new Date(k + 'T12:00:00Z').getUTCDay() || 7; // 1 = lunes … 7 = domingo
const DOW = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const DOW_LONG = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const onDay = (mask, k) => ((mask == null ? 127 : mask) & (1 << (isoDow(k) - 1))) !== 0;
const weekStart = (k = dk()) => addDays(k, -(isoDow(k) - 1));
const monthStart = (k = dk()) => k.slice(0, 8) + '01';
const daysInMonth = (k = dk()) => { const [y, m] = k.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
const missionPeriodStart = (kind, t = dk()) => kind === 'diaria' ? t : kind === 'semanal' ? weekStart(t) : monthStart(t);
const missionDoneInPeriod = (m, t = dk()) => m.status === 'hecha' || S.entries.some(e => e.mission_id === m.id && e.day >= missionPeriodStart(m.kind, t));
const endOfWeek = (k = dk()) => addDays(k, 7 - isoDow(k));
const endOfMonth = (k = dk()) => { const [y, m] = k.split('-').map(Number); const last = new Date(Date.UTC(y, m, 0)).getUTCDate(); return `${y}-${String(m).padStart(2, '0')}-${String(last).padStart(2, '0')}`; };
const daysLabel = mask => {
  if (mask == null || mask === 127) return 'Cada día';
  if (mask === 31) return 'Entre semana';
  if (mask === 96) return 'Fines de semana';
  const on = DOW.map((_, i) => i).filter(i => mask & (1 << i));
  if (on.length === 1) { const w = DOW_LONG[on[0]]; return 'Los ' + (w.endsWith('s') ? w : w + 's'); }
  return on.map(i => DOW[i]).join(' ');
};
const retoUnit = hb => hb.freq_unit || (hb.weekly_target ? 'week' : null);
const retoTarget = hb => retoUnit(hb) ? (hb.freq_target || hb.weekly_target || 1) : 1;
const habitLabel = hb => {
  const u = retoUnit(hb);
  if (!u) return daysLabel(hb.days);
  return `${retoTarget(hb)}× / ${{ day: 'día', week: 'semana', month: 'mes' }[u]}`;
};
// Mínimo diario vigente cada día: el historial de cambios manda, no el valor actual
function goalFn(changes, fallback) {
  const list = (changes || []).map(c => ({ d: String(c.d || c.from_day), g: Number(c.g || c.goal) })).sort((a, b) => a.d.localeCompare(b.d));
  return k => { let g = list.length ? list[0].g : fallback; for (const c of list) { if (c.d <= k) g = c.g; else break; } return g; };
}
function minutesToMidnight() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return 1440 - (Number(p.hour) * 60 + Number(p.minute));
}
const hm = min => min >= 60 ? Math.floor(min / 60) + ' h ' + (min % 60) + ' min' : min + ' min';
const prevMonth = m => { let [y, mo] = m.split('-').map(Number); mo -= 1; if (!mo) { mo = 12; y -= 1; } return y + '-' + String(mo).padStart(2, '0'); };
const daysLeftInMonth = () => { const t = dk(); const [y, m] = t.split('-').map(Number); const last = new Date(Date.UTC(y, m, 0)).getUTCDate(); return last - Number(t.slice(8)); };
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const monthName = m => MONTHS[Number(m.slice(5)) - 1];
const dateLabel = k => { const t = dk(); if (k === t) return 'Hoy'; if (k === addDays(t, -1)) return 'Ayer'; const [, m, d] = k.split('-'); return Number(d) + ' ' + MONTHS[Number(m) - 1].slice(0, 3); };
const timeLabel = iso => new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
const nf1 = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf0 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 });
function pct(idx) {
  const v = (idx - 1) * 100;
  const a = Math.abs(v);
  const txt = a >= 100 ? nf0.format(a) : nf1.format(a);
  return (v < -0.05 ? '−' : '+') + txt;
}

// ─── API remota (Supabase) ───────────────────────────────────────────────────
function friendly(raw, status) {
  const m = String(raw || '');
  for (const k of Object.keys(ERR)) if (m.includes(k)) return ERR[k];
  if (/duplicate key.*username|profiles_username_key/.test(m)) return ERR.nombre_usado;
  if (/Invalid login credentials/i.test(m)) return 'Email o contraseña incorrectos.';
  if (/already registered|already been registered/i.test(m)) return 'Ya existe una cuenta con ese email. Entra con ella.';
  if (/Password should be at least/i.test(m)) return 'La contraseña debe tener al menos 6 caracteres.';
  if (/Email not confirmed/i.test(m)) return 'Confirma tu email con el enlace que te hemos enviado.';
  if (/rate limit|too many/i.test(m) || status === 429) return 'Demasiados intentos seguidos. Espera un poco.';
  if (/invalid.*email|Unable to validate email/i.test(m)) return 'Ese email no parece válido.';
  if (/profiles_id_fkey/i.test(m)) return ERR.sesion;
  if (/profiles_username_check/i.test(m)) return 'El nombre debe tener entre 2 y 20 caracteres (solo letras, números, espacios, puntos o guiones).';
  if (/check constraint|violates/i.test(m)) return 'Algún dato no es válido. Revisa los campos.';
  return 'Algo ha fallado (' + (m.slice(0, 80) || status) + '). Inténtalo de nuevo.';
}
class AppError extends Error {}

function remoteApi() {
  const URL = CFG.supabaseUrl.replace(/\/$/, '');
  const KEY = CFG.supabaseKey;
  let sess = store.get('p3678_s', null);
  let refreshing = null;
  const save = v => { sess = v; v ? store.set('p3678_s', v) : store.del('p3678_s'); };

  async function call(path, { method = 'GET', body, auth = true, headers = {}, _retried = false, _netRetried = false } = {}) {
    if (auth && sess && sess.expires_at && sess.expires_at * 1000 - Date.now() < 60000) {
      const ref = await refresh();
      if (ref === 'dead') { save(null); onSessionLost(); throw new AppError(ERR.sesion); }
    }
    const hd = { 'Content-Type': 'application/json', apikey: KEY, ...headers };
    hd.Authorization = 'Bearer ' + (auth && sess ? sess.access_token : KEY);
    const ac = new AbortController();
    const ms = path.startsWith('/functions/v1/ia') ? 45000 : 18000;
    const timer = setTimeout(() => ac.abort(), ms);
    let r, text;
    try { r = await fetch(URL + path, { method, headers: hd, body: body ? JSON.stringify(body) : undefined, signal: ac.signal }); text = await r.text(); }
    catch (err) {
      clearTimeout(timer);
      const isRead = method === 'GET' || path.startsWith('/rest/v1/rpc/my_');
      if (isRead && !_netRetried && (!err || err.name !== 'AbortError')) {
        await new Promise(res => setTimeout(res, 350));
        return await call(path, { method, body, auth, headers, _retried, _netRetried: true });
      }
      throw new AppError(err && err.name === 'AbortError' ? 'La conexión tarda demasiado. Inténtalo de nuevo.' : ERR.red);
    }
    finally { clearTimeout(timer); }
    if ((r.status === 502 || r.status === 503 || r.status === 504) && (method === 'GET' || path.startsWith('/rest/v1/rpc/my_')) && !_netRetried) {
      await new Promise(res => setTimeout(res, 400));
      return await call(path, { method, body, auth, headers, _retried, _netRetried: true });
    }
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (r.status === 401 && auth && sess && !_retried) {
      const ref = await refresh();
      if (ref === 'ok') return await call(path, { method, body, auth, headers, _retried: true, _netRetried });
      if (ref === 'dead') { save(null); onSessionLost(); throw new AppError(ERR.sesion); }
      throw new AppError(ERR.red);
    }
    if (!r.ok) {
      const msg = data && (data.error_description || data.msg || data.message || (data.error && data.error.message) || data.error);
      const raw = typeof msg === 'string' ? msg : JSON.stringify(data);
      if (/profiles_id_fkey/i.test(raw)) { save(null); onSessionLost(); throw new AppError(ERR.sesion); }
      throw new AppError(friendly(raw, r.status));
    }
    return data;
  }
  function refresh() {
    if (!sess || !sess.refresh_token) return Promise.resolve('dead');
    return refreshing || (refreshing = (async () => {
      const ac = new AbortController();
      const t = setTimeout(() => ac.abort(), 12000);
      try {
        const r = await fetch(URL + '/auth/v1/token?grant_type=refresh_token', {
          method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY },
          body: JSON.stringify({ refresh_token: sess.refresh_token }), signal: ac.signal
        });
        const d = await r.json().catch(() => ({}));
        if (d.access_token) {
          if (!d.expires_at && d.expires_in) d.expires_at = Math.floor(Date.now() / 1000) + Number(d.expires_in);
          save(d);
          return 'ok';
        }
        return (r.status === 400 || r.status === 401) ? 'dead' : 'net';
      } catch { return 'net'; } finally { clearTimeout(t); refreshing = null; }
    })());
  }
  const rest = (p, o) => call('/rest/v1' + p, o);
  const rpc = (name, args) => rest('/rpc/' + name, { method: 'POST', body: args || {} });
  const me = () => sess && sess.user && sess.user.id;
  const one = d => Array.isArray(d) ? d[0] : d;
  const enc = encodeURIComponent;

  return {
    demo: false,
    hasSession: () => !!(sess && sess.access_token),
    userId: me,
    async signIn(email, password) { save(await call('/auth/v1/token?grant_type=password', { method: 'POST', auth: false, body: { email, password } })); },
    async signUp(email, password) {
      const d = await call('/auth/v1/signup', { method: 'POST', auth: false, body: { email, password } });
      if (d && d.access_token) { save(d); return 'ok'; }
      return 'confirm';
    },
    async recover(email) { await call('/auth/v1/recover', { method: 'POST', auth: false, body: { email } }); },
    async setPassword(password) { await call('/auth/v1/user', { method: 'PUT', body: { password } }); },
    adoptRecovery(hash) {
      const q = new URLSearchParams(hash.replace(/^#/, ''));
      if (!q.get('access_token')) return false;
      save({ access_token: q.get('access_token'), refresh_token: q.get('refresh_token'), expires_at: Number(q.get('expires_at')) || 0, user: null });
      return q.get('type') || 'signup';
    },
    async ensureUser() { if (sess && !sess.user) { sess.user = await call('/auth/v1/user'); save(sess); } },
    async signOut() { try { await call('/auth/v1/logout', { method: 'POST' }); } catch { /* da igual */ } save(null); },
    async loadMe() {
      await this.ensureUser();
      const u = me();
      // Los toques son opcionales: si la migración 010 aún no está, no rompen la carga
      // La suscripción tampoco rompe la carga: sin fila (o sin migración 013/014) eres Free
      const [prof, areas, habits, missions, entries, days, axp, an, leagues, goals, nudges, sub] = await Promise.all([
        rest('/profiles?select=*&id=eq.' + u),
        rest('/areas?select=*&order=position,created_at'),
        rest('/habits?select=*&archived=is.false&order=created_at'),
        rest('/missions?select=*&order=created_at.desc&limit=200'),
        rest('/entries?select=*&order=created_at.desc&limit=200'),
        rpc('my_days'),
        rpc('my_area_xp'),
        rest('/analyses?select=*&order=created_at.desc&limit=1'),
        rest('/leagues?select=*&order=created_at'),
        rest('/goal_changes?select=from_day,goal&order=from_day'),
        rest('/league_nudges?select=league_id,from_user,created_at&to_user=eq.' + u + '&day=eq.' + dk() + '&order=created_at.desc').catch(() => []),
        rest('/subscriptions?select=plan,status,billing_interval,current_period_end,subscription_id,provider&user_id=eq.' + u).catch(() => [])
      ]);
      return { profile: prof[0] || null, areas, habits, missions, entries, days, areaXp: axp, analysis: an[0] || null, leagues, goals, nudges, sub: (Array.isArray(sub) && sub[0]) || null };
    },
    createProfile: name => rpc('create_profile', { p_username: name }),
    updateProfile: (name, c, goal) => rpc('update_profile', { p_username: name, p_color: c, p_day_goal: goal }),
    async saveArea(a) {
      const row = { name: a.name, icon: a.icon, color: a.color, goal: a.goal, context: a.context, position: a.position || 0, categories: Array.isArray(a.categories) ? a.categories : [] };
      if (a.id) return one(await rest('/areas?id=eq.' + a.id, { method: 'PATCH', body: row, headers: { Prefer: 'return=representation' } }));
      return one(await rest('/areas', { method: 'POST', body: row, headers: { Prefer: 'return=representation' } }));
    },
    deleteArea: id => rest('/areas?id=eq.' + id, { method: 'DELETE' }),
    async saveHabit(x) {
      const unit = x.freq_unit || null;
      const target = unit ? (x.freq_target || 1) : null;
      const row = { area_id: x.area_id, title: x.title, days: x.days || 127, weekly_target: unit === 'week' ? target : null, freq_unit: unit, freq_target: target };
      if (!x.id) row.xp = x.xp;
      if (x.id) return one(await rest('/habits?id=eq.' + x.id, { method: 'PATCH', body: row, headers: { Prefer: 'return=representation' } }));
      return one(await rest('/habits', { method: 'POST', body: row, headers: { Prefer: 'return=representation' } }));
    },
    archiveHabit: id => rest('/habits?id=eq.' + id, { method: 'PATCH', body: { archived: true } }),
    toggleHabit: (id, delta = 1) => rpc('toggle_habit', { p_habit: id, p_delta: delta }),
    manualEntry: (area, text, minutes) => rpc('add_manual_entry', { p_area: area, p_text: text, p_minutes: minutes }),
    deleteEntry: id => rpc('delete_entry', { p_id: id }),
    createMission: (area, kind, title, category = '', pledge = false) => rpc('create_mission', { p_area: area, p_kind: kind, p_title: title, p_category: category || '', p_pledge: !!pledge }),
    completeMission: id => rpc('complete_mission', { p_id: id }),
    uncompleteMission: id => rpc('uncomplete_mission', { p_id: id }),
    discardMission: id => rpc('discard_mission', { p_id: id }),
    ia: (action, payload) => call('/functions/v1/ia', { method: 'POST', body: { action, ...payload } }),
    createLeague: name => rpc('create_league', { p_name: name }),
    // El servidor devuelve vacío si el código no existe (así registra el intento fallido)
    joinLeague: async code => { const l = await rpc('join_league', { p_code: code }); if (!l || !l.id) throw new AppError(ERR.codigo_invalido); return l; },
    leaveLeague: id => rpc('leave_league', { p_league: id }),
    async loadLeague(id) {
      const period = prevMonth(monthOf(dk()));
      const [board, days, feed, pun, spin, sent] = await Promise.all([
        rpc('league_board', { p_league: id }),
        rpc('league_days', { p_league: id, p_from: addDays(dk(), -400) }),
        rpc('league_feed', { p_league: id }),
        rest('/punishments?select=*&league_id=eq.' + id + '&order=created_at'),
        rest('/spins?select=*&league_id=eq.' + id + '&period=eq.' + enc(period)),
        rest('/league_nudges?select=to_user&league_id=eq.' + id + '&from_user=eq.' + me() + '&day=eq.' + dk()).catch(() => [])
      ]);
      return { board, days, feed, punishments: pun, spin: spin[0] || null, nudged: (sent || []).map(x => x.to_user) };
    },
    // El aviso push va aparte y sin esperar: el toque ya cuenta aunque el rival no tenga notificaciones
    async nudge(league, to) {
      await rpc('send_nudge', { p_league: league, p_to: to });
      call('/functions/v1/avisos', { method: 'POST', body: { action: 'nudge', league_id: league, to_user: to } }).catch(() => {});
    },
    leaguePulse: (xpAdded, justMet) => (xpAdded > 0 || justMet)
      ? call('/functions/v1/avisos', { method: 'POST', body: { action: 'league_pulse', xp_added: xpAdded, just_met: !!justMet } }).catch(() => {})
      : Promise.resolve(),
    addPunishment: (league, text) => rest('/punishments', { method: 'POST', body: { league_id: league, text, added_by: me() } }),
    removePunishment: id => rest('/punishments?id=eq.' + id, { method: 'DELETE' }),
    spin: league => rpc('spin_punishment', { p_league: league }),
    kudos: entry => rpc('give_kudos', { p_entry: entry }),
    pushKey: () => call('/functions/v1/avisos', { method: 'POST', body: { action: 'clave' } }),
    pushTest: () => call('/functions/v1/avisos', { method: 'POST', body: { action: 'probar' } }),
    savePush: (endpoint, p256dh, auth) => rpc('save_push', { p_endpoint: endpoint, p_p256dh: p256dh, p_auth: auth }),
    setReminder: (on, hour) => rpc('set_reminder', { p_on: on, p_hour: hour }),
    // Telemetría de embudo: silenciosa; si la migración 013 no está o falla la red, no pasa nada
    track: (name, props = {}) => sess && sess.access_token ? rpc('track_event', { p_name: name, p_props: props }).catch(() => {}) : Promise.resolve(),
    stripe: (action, extra = {}) => call('/functions/v1/stripe', { method: 'POST', body: { action, ...extra } }),
    apple: (action, extra = {}) => call('/functions/v1/apple', { method: 'POST', body: { action, ...extra } }),
    claimReferral: ref => rpc('claim_referral', { p_ref: ref }),
    deleteAccount: async () => {
      // Cancelar en Stripe sin bloquear el borrado si falla, pero esperando un poco: al borrar la cuenta
      // desaparece la fila de subscriptions y el servidor ya no sabría qué suscripción cancelar
      const cancel = call('/functions/v1/stripe', { method: 'POST', body: { action: 'cancel' } }).catch(() => {});
      await Promise.race([cancel, new Promise(r => setTimeout(r, 4000))]);
      await rpc('delete_account'); save(null);
    }
  };
}

// ─── API demo (mismas reglas, en este navegador) ─────────────────────────────
function demoApi() {
  const KEYD = 'p3678_demo';
  let D = store.get(KEYD, null) || { profile: null, areas: [], habits: [], missions: [], entries: [], analyses: [], leagues: [], members: [], others: [], punishments: [], spins: [], kudos: [] };
  const save = () => store.set(KEYD, D);
  const fail = code => { throw new AppError(ERR[code] || code); };
  const wait = (ms = 160) => new Promise(r => setTimeout(r, ms));
  const today = () => dk();
  const ME = 'yo';
  const usedToday = () => D.entries.filter(e => e.day === today()).reduce((a, e) => a + e.xp, 0);
  function award(area, kind, text, xp, fb = '', tip = '', habit = null, mission = null) {
    if (!D.areas.some(a => a.id === area)) fail('ambito_invalido');
    const v = Math.min(Math.max(xp | 0, 0), 100, DAY_CAP - usedToday());
    if (v <= 0) fail('tope_diario');
    const e = { id: uid(), user_id: ME, area_id: area, day: today(), kind, text: String(text).slice(0, 600), xp: v, feedback: fb, tip, habit_id: habit, mission_id: mission, created_at: new Date().toISOString() };
    D.entries.push(e);
    return e;
  }
  function addMission(area, kind, title, detail, xp, source, category = '', pledge = false) {
    if (D.missions.filter(m => m.status === 'activa' && m.expires_on >= today()).length >= 15) fail('demasiadas_misiones');
    const [lo, hi] = { diaria: [5, 20], semanal: [20, 50], reto: [50, 100] }[kind];
    const t = today();
    const expires_on = '2099-12-31';
    const target_days = kind === 'reto' ? daysInMonth(t) : 1;
    const m = { id: uid(), user_id: ME, area_id: area, kind, title: String(title).slice(0, 120), detail: detail || '', xp: clamp(xp | 0, lo, hi), source, category: String(category || '').slice(0, 30), pledge: !!pledge, target_days, progress_days: [], status: 'activa', expires_on, done_at: null, created_at: new Date().toISOString() };
    D.missions.push(m);
    return m;
  }
  // IA simulada: busca palabras del ámbito y minutos en el texto. Sirve para probar el flujo, no para puntuar de verdad.
  function fakeScore(text) {
    const t = text.toLowerCase();
    let min = 0;
    for (const m of t.matchAll(/(\d+(?:[.,]\d+)?)\s*(h\b|horas?|hora|min\b|minutos?|mins?)/g)) {
      const n = parseFloat(m[1].replace(',', '.'));
      min += /^h/.test(m[2]) ? n * 60 : n;
    }
    const hits = D.areas.filter(a => {
      const tpl = TEMPLATES.find(x => x.name === a.name);
      const words = [a.name.toLowerCase().slice(0, 6), ...(tpl ? tpl.kw : [])];
      return words.some(w => t.includes(w));
    });
    return { hits, min };
  }
  return {
    demo: true,
    hasSession: () => true,
    userId: () => ME,
    async loadMe() {
      await wait(250);
      const days = {}; const axp = {};
      for (const e of D.entries) {
        days[e.day] = (days[e.day] || 0) + e.xp;
        const a = axp[e.area_id] || (axp[e.area_id] = { area_id: e.area_id, xp: 0, xp7: 0 });
        a.xp += e.xp; if (e.day >= addDays(today(), -6)) a.xp7 += e.xp;
      }
      const sorted = [...D.entries].sort((a, b) => b.created_at.localeCompare(a.created_at));
      // Toque simulado: si aún no has cumplido hoy, el primer rival de ejemplo que sí lo ha hecho te da un toque
      const lg0 = D.leagues[0];
      const nudger = lg0 && (days[today()] || 0) < DAY_GOAL ? (D.others || []).find(o => (o.days[today()] || 0) >= o.day_goal) : null;
      const nudges = nudger ? [{ league_id: lg0.id, from_user: nudger.id, created_at: new Date().toISOString() }] : [];
      return {
        nudges,
        profile: D.profile, areas: [...D.areas].sort((a, b) => a.position - b.position), habits: D.habits.filter(x => !x.archived).map(x => ({ ...x, progress: Array.isArray(x.progress) ? [...x.progress] : [] })),
        missions: [...D.missions].sort((a, b) => b.created_at.localeCompare(a.created_at)), entries: sorted.slice(0, 200),
        days: Object.entries(days).sort().map(([day, xp]) => ({ day, xp })), areaXp: Object.values(axp),
        analysis: D.analyses[D.analyses.length - 1] || null, leagues: D.leagues, goals: (D.goals || []).map(x => ({ from_day: x.d, goal: x.g }))
      };
    },
    async createProfile(name) { await wait(); D.profile = { id: ME, username: name.trim(), color: 0, day_goal: DAY_GOAL, created_at: new Date().toISOString() }; D.goals = [{ d: dk(), g: DAY_GOAL }]; save(); return D.profile; },
    async updateProfile(name, c) {
      await wait();
      Object.assign(D.profile, { username: name.trim(), color: c, day_goal: DAY_GOAL });
      save(); return D.profile;
    },
    async saveArea(a) {
      await wait();
      if (a.id) { const x = D.areas.find(y => y.id === a.id); Object.assign(x, a); save(); return x; }
      if (D.areas.length >= 12) fail('demasiados_ambitos');
      const x = { ...a, id: uid(), user_id: ME, created_at: new Date().toISOString() };
      D.areas.push(x); save(); return x;
    },
    async deleteArea(id) {
      await wait();
      D.areas = D.areas.filter(a => a.id !== id); D.habits = D.habits.filter(x => x.area_id !== id);
      D.missions = D.missions.filter(m => m.area_id !== id); D.entries = D.entries.filter(e => e.area_id !== id); save();
    },
    async saveHabit(x) {
      await wait();
      if (x.id) { Object.assign(D.habits.find(y => y.id === x.id), x); save(); return; }
      if (D.habits.filter(y => !y.archived).length >= 8) fail('demasiados_habitos');
      D.habits.push({ ...x, id: uid(), archived: false, created_at: new Date().toISOString() }); save();
    },
    async archiveHabit(id) { await wait(); D.habits.find(y => y.id === id).archived = true; save(); },
    async toggleHabit(id, delta = 1) {
      await wait(90);
      const hb = D.habits.find(y => y.id === id && !y.archived); if (!hb) fail('habito_invalido');
      const t = today(), u = retoUnit(hb), target = retoTarget(hb);
      if (!u) {
        const e = D.entries.find(x => x.habit_id === id && x.day === t);
        if (e) { D.entries = D.entries.filter(x => x !== e); save(); return { done: false, xp: 0, removed: e.xp, count: 0, target: 1 }; }
        if (!onDay(hb.days, t)) fail('habito_no_hoy');
        const n = award(hb.area_id, 'habito', hb.title, hb.xp, '', '', hb.id); save();
        return { done: true, xp: n.xp, count: 1, target: 1 };
      }
      const start = u === 'day' ? t : u === 'week' ? weekStart(t) : monthStart(t);
      let arr = (Array.isArray(hb.progress) ? hb.progress : []).filter(d => d >= start);
      if (u === 'week' || u === 'month') arr = [...new Set(arr)];
      const todayMarked = arr.includes(t);
      const shouldRem = (u === 'week' || u === 'month') ? (delta < 0 || todayMarked) : (delta < 0 || arr.length >= target);
      if (shouldRem) {
        if (!arr.length) return { done: false, xp: 0, removed: 0, count: 0, target, progress: [] };
        if (u === 'week' || u === 'month') arr = arr.filter(d => d !== t);
        else arr.pop();
        hb.progress = arr;
        let rem = 0;
        if (arr.length < target) {
          const prev = D.entries.filter(x => x.habit_id === id && x.day >= start);
          rem = prev.reduce((s, x) => s + x.xp, 0);
          if (rem > 0) D.entries = D.entries.filter(x => !(x.habit_id === id && x.day >= start));
        }
        save();
        return { done: arr.length >= target, xp: 0, removed: rem, count: arr.length, target, progress: [...arr] };
      }
      arr.push(t); hb.progress = arr;
      let xp = 0;
      if (arr.length >= target && !D.entries.some(x => x.habit_id === id && x.day >= start)) {
        const n = award(hb.area_id, 'habito', hb.title, hb.xp, '', '', hb.id);
        xp = n.xp;
      }
      save();
      return { done: arr.length >= target, xp, count: arr.length, target, progress: [...arr] };
    },
    async manualEntry(area, text, minutes) {
      await wait();
      if (String(text).trim().length < 3) fail('texto_corto');
      const e = award(area, 'registro', text.trim(), Math.min(30, Math.max(5, Math.round(clamp(minutes, 5, 600) / 4)))); save(); return e;
    },
    async deleteEntry(id) {
      await wait();
      const e = D.entries.find(x => x.id === id && x.kind === 'registro' && x.day === today()); if (!e) fail('no_borrable');
      D.entries = D.entries.filter(x => x !== e); save();
    },
    async createMission(area, kind, title, category = '', pledge = false) { await wait(); const m = addMission(area, kind, title, '', { diaria: 10, semanal: 30, reto: 60 }[kind], 'manual', category, pledge); save(); return m; },
    async completeMission(id) {
      await wait();
      const m = D.missions.find(x => x.id === id); if (!m || m.status !== 'activa') fail('mision_invalida');
      const t = today();
      if (m.pledge && m.expires_on < t) fail('mision_caducada');
      const start = missionPeriodStart(m.kind, t);
      const isChallenge = m.kind === 'reto' || (m.target_days || 1) > 1;
      if (isChallenge) {
        const target = m.pledge ? (m.target_days || 30) : daysInMonth(t);
        const days = (Array.isArray(m.progress_days) ? m.progress_days : []).filter(d => m.pledge || d >= start);
        if (days.includes(t)) {
          m.progress_days = days.filter(d => d !== t);
          D.entries = D.entries.filter(e => !(e.mission_id === m.id && e.day >= start));
          save();
          return { done: false, today: false, days: m.progress_days.length, target, xp: 0 };
        }
        days.push(t); m.progress_days = days;
        if (days.length >= target) {
          const e = award(m.area_id, 'mision', m.title, m.xp, '', '', null, m.id);
          if (m.pledge) m.status = 'hecha';
          m.done_at = new Date().toISOString(); save();
          return { done: true, today: true, days: days.length, target, xp: e.xp };
        }
        save();
        return { done: false, today: true, days: days.length, target, xp: 0 };
      }
      if (!m.pledge) {
        const prev = D.entries.filter(e => e.mission_id === m.id && e.day >= start);
        if (prev.length) {
          const xp = prev.reduce((s, e) => s + e.xp, 0);
          D.entries = D.entries.filter(e => !(e.mission_id === m.id && e.day >= start));
          save(); return { done: false, xp };
        }
        const e = award(m.area_id, 'mision', m.title, m.xp, '', '', null, m.id);
        m.done_at = new Date().toISOString(); save(); return { done: true, xp: e.xp };
      }
      const e = award(m.area_id, 'mision', m.title, m.xp, '', '', null, m.id);
      m.status = 'hecha'; m.done_at = new Date().toISOString(); save(); return { done: true, xp: e.xp };
    },
    async uncompleteMission(id) {
      await wait();
      const m = D.missions.find(x => x.id === id); if (!m || m.status !== 'hecha') fail('mision_invalida');
      const removed = D.entries.filter(e => e.mission_id === m.id);
      const xp = removed.reduce((s, e) => s + e.xp, 0);
      D.entries = D.entries.filter(e => e.mission_id !== m.id);
      if ((m.target_days || 1) > 1 && Array.isArray(m.progress_days)) {
        const t = today();
        m.progress_days = m.progress_days.includes(t) ? m.progress_days.filter(d => d !== t) : m.progress_days.slice(0, -1);
      }
      m.status = 'activa'; m.done_at = null; save();
      return { xp };
    },
    async discardMission(id) { await wait(); const m = D.missions.find(x => x.id === id); if (m && m.status === 'activa') { if (m.pledge) fail('compromiso_activo'); m.status = 'descartada'; } save(); },
    async ia(action, payload) {
      await wait(900);
      if (!D.areas.length) fail('sin_ambitos');
      if (action === 'registro') {
        const text = String(payload.text || '').trim();
        if (text.length < 3) fail('texto_corto');
        const { hits, min } = fakeScore(text);
        if (!hits.length) return { items: [], nota: 'Modo demo: no he reconocido ninguna habilidad en el texto. Nombra la actividad (por ejemplo «estudié», «entrené», «ahorré») o usa «Sin IA».' };
        const items = [];
        for (const a of hits.slice(0, 2)) {
          try {
            const xp = clamp(Math.round((min || 30) / 4) + 5, 5, 50);
            const e = award(a.id, 'registro', text, xp, 'Modo demo: puntuación aproximada por el tiempo que mencionas. Con la IA real el comentario se adapta a tu objetivo.', 'Apunta el tiempo y el resultado concreto: la puntuación será más justa.');
            items.push({ id: e.id, areaId: a.id, xp: e.xp, feedback: e.feedback, tip: e.tip });
          } catch (err) { if (!items.length) throw err; }
        }
        save(); return { items, nota: '' };
      }
      if (action === 'habito') {
        const a = D.areas.find(x => x.id === payload.area_id); if (!a) fail('ambito_invalido');
        const title = String(payload.title || '').trim();
        if (title.length < 2) fail('texto_corto');
        const xp = clamp(Math.round((10 + Math.min(title.length, 40) * 0.4) / 5) * 5, 5, 40);
        return { xp, motivo: 'Modo demo: XP estimada.' };
      }
      if (action === 'habitos') {
        const a = D.areas.find(x => x.id === payload.area_id); if (!a) fail('ambito_invalido');
        const n = a.name.toLowerCase();
        return { habits: [
          { title: `Dejar preparado lo de ${n} la noche antes`, xp: 5, days: 31, why: 'Modo demo: empezar cuesta menos si ya está decidido qué toca.' },
          { title: `Bloque de 30 minutos de ${n}`, xp: 15, days: 127, why: 'Modo demo: media hora diaria suma más que un atracón el domingo.' },
          { title: `Revisar la semana de ${n}`, xp: 10, days: 64, why: 'Modo demo: el domingo ajustas lo que no ha funcionado.' }
        ] };
      }
      if (action === 'mision') {
        const a = D.areas.find(x => x.id === payload.area_id); if (!a) fail('ambito_invalido');
        const kind = ['diaria', 'semanal', 'reto'].includes(payload.kind) ? payload.kind : 'semanal';
        const title = String(payload.title || '').trim();
        if (title.length < 2) fail('texto_corto');
        const [lo, hi] = { diaria: [5, 20], semanal: [20, 50], reto: [50, 100] }[kind];
        const xp = clamp(Math.round(lo + (hi - lo) * clamp(title.length / 45, 0.25, 0.85)), lo, hi);
        const m = addMission(a.id, kind, title, '', xp, 'ia', payload.category || '', !!payload.pledge);
        save(); return { mission: m, xp: m.xp, motivo: 'Modo demo: XP estimada según el plazo.' };
      }
      if (action === 'misiones') {
        const a = D.areas.find(x => x.id === payload.area_id); if (!a) fail('ambito_invalido');
        const cat = String(payload.category || '').trim().slice(0, 30);
        const lbl = cat ? `${a.name} (${cat})` : a.name;
        const out = [
          addMission(a.id, 'diaria', `${lbl}: 25 minutos sin el móvil delante`, 'Cuenta cuando termines el bloque completo.', 12, 'ia', cat),
          addMission(a.id, 'semanal', `${lbl}: 4 sesiones esta semana`, 'Cuatro días distintos con al menos 30 minutos.', 35, 'ia', cat),
          addMission(a.id, 'reto', `${lbl}: 20 de los próximos 30 días`, 'Lleva la cuenta en el diario; se cumple al llegar a 20.', 80, 'ia', cat)
        ];
        save(); return { missions: out };
      }
      const week = addDays(today(), -6);
      const per = D.areas.map(a => ({ a, xp: D.entries.filter(e => e.area_id === a.id && e.day >= week).reduce((s2, e) => s2 + e.xp, 0) })).sort((x, y) => x.xp - y.xp);
      const byDay = {};
      for (const e of D.entries) if (e.day >= week) byDay[e.day] = (byDay[e.day] || 0) + e.xp;
      const gFn = goalFn(D.goals, D.profile ? D.profile.day_goal : 40);
      const diasCumplidos = Object.entries(byDay).filter(([day, x]) => x >= gFn(day)).length;
      const data = {
        descuidadoId: per[0].a.id, motivo: `Solo ${per[0].xp} XP en los últimos 7 días.`,
        resumen: `Modo demo: has cumplido ${diasCumplidos} de los últimos 7 días. Este informe se calcula con reglas simples; con la IA real recibirás un análisis redactado a partir de tus registros.`,
        prioridades: per.slice(0, 3).map(p => ({ areaId: p.a.id, accion: `Reserva dos bloques de 30 minutos para ${p.a.name.toLowerCase()} esta semana.` })),
        foco: `Sube ${per[0].a.name} sin dejar caer lo que ya va bien.`, diasCumplidos
      };
      const row = { id: uid(), data, created_at: new Date().toISOString() };
      D.analyses.push(row); save(); return { analysis: row };
    },
    async createLeague(name) {
      await wait();
      const l = { id: uid(), name: name.trim(), code: Math.random().toString(16).slice(2, 8).toUpperCase(), owner: ME, created_at: new Date().toISOString() };
      D.leagues.push(l); D.members.push({ league_id: l.id, user_id: ME, joined_at: new Date().toISOString() });
      ['Invita a la cena', 'Foto de perfil elegida por el ganador una semana', 'Lleva los cafés el lunes', '50 flexiones en directo']
        .forEach(t => D.punishments.push({ id: uid(), league_id: l.id, text: t, created_at: new Date().toISOString() }));
      save(); return l;
    },
    async joinLeague() { await wait(); fail('codigo_invalido'); },
    async leaveLeague(id) {
      await wait();
      D.members = D.members.filter(m => !(m.league_id === id && m.user_id === ME));
      D.leagues = D.leagues.filter(l => l.id !== id); save();
    },
    async loadLeague(id) {
      await wait(200);
      const mem = D.members.filter(m => m.league_id === id);
      const board = mem.map(m => {
        if (m.user_id === ME) return { user_id: ME, username: D.profile.username, color: D.profile.color, day_goal: D.profile.day_goal, joined_at: m.joined_at, started: dk(new Date(D.profile.created_at)), goals: (D.goals || []).map(x => ({ d: x.d, g: x.g })) };
        const o = D.others.find(x => x.id === m.user_id);
        return { user_id: o.id, username: o.username, color: o.color, day_goal: o.day_goal, joined_at: m.joined_at, started: o.started, goals: [] };
      });
      const days = [];
      for (const m of board) {
        if (m.user_id === ME) {
          const map = {}; D.entries.forEach(e => { map[e.day] = (map[e.day] || 0) + e.xp; });
          Object.entries(map).forEach(([day, xp]) => days.push({ user_id: ME, day, xp }));
        } else Object.entries(D.others.find(x => x.id === m.user_id).days).forEach(([day, xp]) => days.push({ user_id: m.user_id, day, xp }));
      }
      const week = addDays(today(), -6);
      const feed = [
        ...D.entries.filter(e => e.day >= week).map(e => { const a = D.areas.find(x => x.id === e.area_id) || {}; return { id: e.id, user_id: ME, kind: e.kind, title: e.kind === 'registro' ? '' : e.text, area_name: a.name, area_color: a.color, area_icon: a.icon, xp: e.xp, created_at: e.created_at, kudos: D.kudos.filter(k => k.entry === e.id).length, mine: false }; }),
        ...D.others.filter(o => mem.some(m => m.user_id === o.id)).flatMap(o => o.feed.map(f => ({ ...f, user_id: o.id, mine: D.kudos.some(k => k.entry === f.id && k.from === ME), kudos: f.kudos + (D.kudos.some(k => k.entry === f.id && k.from === ME) ? 1 : 0) })))
      ].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 40);
      const nudged = (D.nudges || []).filter(n => n.league_id === id && n.day === today()).map(n => n.to);
      return { board, days, feed, punishments: D.punishments.filter(p => p.league_id === id), spin: D.spins.find(x => x.league_id === id && x.period === prevMonth(monthOf(today()))) || null, nudged };
    },
    async nudge(league, to) {
      await wait(120);
      D.nudges = (D.nudges || []).filter(n => n.day === today());
      if (D.nudges.some(n => n.league_id === league && n.to === to)) fail('nudge_hoy');
      if (!D.members.some(m => m.league_id === league && m.user_id === to)) fail('rival_fuera');
      D.nudges.push({ league_id: league, to, day: today() }); save();
    },
    async addPunishment(league, text) { await wait(); if (D.punishments.filter(p => p.league_id === league).length >= 24) fail('demasiados_castigos'); D.punishments.push({ id: uid(), league_id: league, text, created_at: new Date().toISOString() }); save(); },
    async removePunishment(id) { await wait(); D.punishments = D.punishments.filter(p => p.id !== id); save(); },
    async spin(league) {
      await wait(300);
      const period = prevMonth(monthOf(today()));
      const prev = D.spins.find(x => x.league_id === league && x.period === period); if (prev) return prev;
      const L = await this.loadLeague(league);
      const start = period + '-01';
      const eligible = L.board.filter(m => dk(new Date(m.joined_at)) < monthOf(today()) + '-01');
      if (eligible.length < 2) fail('sin_mes_previo');
      const sum = id => L.days.filter(d => d.user_id === id && d.day >= start && monthOf(d.day) === period).reduce((a, d) => a + d.xp, 0);
      const loser = eligible.sort((a, b) => sum(a.user_id) - sum(b.user_id))[0];
      const pool = D.punishments.filter(p => p.league_id === league); if (!pool.length) fail('sin_castigos');
      const sp = { league_id: league, period, loser: loser.user_id, result: pool[Math.floor(Math.random() * pool.length)].text, spun_by: ME, created_at: new Date().toISOString() };
      D.spins.push(sp); save(); return sp;
    },
    async kudos(entry) {
      await wait(80);
      const i = D.kudos.findIndex(k => k.entry === entry && k.from === ME);
      if (i >= 0) { D.kudos.splice(i, 1); save(); return false; }
      D.kudos.push({ entry, from: ME }); save(); return true;
    },
    async deleteAccount() { store.del(KEYD); D = null; },
    pushKey() { fail('Las notificaciones solo funcionan con la app conectada, no en la demo.'); },
    pushTest() { fail('Las notificaciones solo funcionan con la app conectada, no en la demo.'); },
    savePush() { fail('Las notificaciones solo funcionan con la app conectada, no en la demo.'); },
    leaguePulse: async () => {},
    async setReminder(on, hour) { await wait(); Object.assign(D.profile, { remind: on, remind_hour: hour }); save(); return D.profile; },
    async signOut() { /* en demo no hay sesión */ },
    // Datos de ejemplo para ver la app funcionando de inmediato
    seed(name) {
      const t = today();
      const started = addDays(t, -26);
      D.profile = { id: ME, username: name || 'Tú', color: 0, day_goal: 40, created_at: new Date(started + 'T08:00:00Z').toISOString() };
      D.goals = [{ d: started, g: 40 }];
      const pick = [TEMPLATES[0], TEMPLATES[1], TEMPLATES[2], TEMPLATES[6]];
      D.areas = pick.map((tp, i) => ({ id: uid(), user_id: ME, name: tp.name, icon: tp.icon, color: tp.color, goal: ['Aprobar las finales de junio con media de 7', 'Correr una 10K en menos de 55 minutos', 'Ahorrar 3.000 € antes del verano', 'Lanzar la primera versión de mi app'][i], context: '', position: i, created_at: new Date().toISOString() }));
      D.habits = pick.map((tp, i) => ({ id: uid(), user_id: ME, area_id: D.areas[i].id, title: tp.habits[0][0], xp: tp.habits[0][1], days: i === 1 ? 21 : 127, archived: false, created_at: new Date().toISOString() }));
      const texts = ['Repasé el tema 4 de Contabilidad y resolví 10 ejercicios', 'Rodaje suave de 6 km', 'Revisé las suscripciones y cancelé dos', 'Monté la pantalla de registro de la app', 'Simulacro de examen de 2 horas', 'Series en la pista: 6x400', 'Pasé 150 € a la cuenta de ahorro', 'Arreglé el login y subí la versión de prueba'];
      let r = 7;
      const rnd = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
      D.entries = [];
      for (let k = started; k < t; k = addDays(k, 1)) {
        if (rnd() < 0.1) continue;
        const n = 2 + Math.floor(rnd() * 2);
        for (let j = 0; j < n; j++) {
          const ai = Math.floor(rnd() * 4);
          const kind = rnd() < .5 ? 'habito' : 'registro';
          D.entries.push({ id: uid(), user_id: ME, area_id: D.areas[ai].id, day: k, kind, text: kind === 'habito' ? D.habits[ai].title : texts[(ai + j * 4) % 8], xp: kind === 'habito' ? D.habits[ai].xp : 15 + Math.floor(rnd() * 26), feedback: kind === 'registro' ? 'Buen bloque: concreto y medible.' : '', tip: kind === 'registro' ? 'La próxima vez apunta cuánto tiempo le dedicaste.' : '', habit_id: kind === 'habito' ? D.habits[ai].id : null, mission_id: null, created_at: new Date(k + 'T' + String(9 + j * 4).padStart(2, '0') + ':15:00Z').toISOString() });
        }
      }
      D.missions = [];
      addMission(D.areas[0].id, 'diaria', 'Resolver 5 ejercicios del tema 5 sin mirar la solución', 'Cuenta cuando tengas los 5 corregidos.', 15, 'ia');
      addMission(D.areas[1].id, 'semanal', 'Tres salidas a correr esta semana, una de 8 km', 'Se cumple con las tres salidas hechas.', 40, 'ia');
      addMission(D.areas[2].id, 'reto', 'Treinta días sin compras impulsivas', 'Todo gasto no previsto espera 48 horas antes de comprarlo.', 80, 'ia');
      // Liga de ejemplo con rivales ficticios, marcados como ejemplo
      const lg = { id: uid(), name: 'Liga de ejemplo', code: 'DEMO42', owner: ME, created_at: new Date().toISOString() };
      D.leagues = [lg];
      D.members = [{ league_id: lg.id, user_id: ME, joined_at: new Date(addDays(t, -60) + 'T10:00:00Z').toISOString() }];
      D.others = [['Marta (ejemplo)', 1, 0.92, 52], ['Iker (ejemplo)', 6, 0.7, 38], ['Lucía (ejemplo)', 4, 0.8, 46]].map(([n, c, rate, avg], i) => {
        const days = {}; const feed = [];
        for (let k = addDays(t, -70); k <= t; k = addDays(k, 1)) {
          if (rnd() < rate) days[k] = Math.round(avg * (0.6 + rnd() * 0.8));
        }
        const id = 'ej' + i;
        [['habito', 'Correr 5 km', 'Cuerpo', 1, 'pesa', 20], ['mision', 'Leer 30 páginas', 'Mente', 4, 'bombilla', 15], ['registro', '', 'Trabajo', 6, 'maletin', 30]].forEach((f, j) => {
          feed.push({ id: 'f' + i + j, kind: f[0], title: f[1], area_name: f[2], area_color: f[3], area_icon: f[4], xp: f[5], created_at: new Date(Date.now() - (i * 3 + j + 1) * 3600e3 * 2).toISOString(), kudos: j % 2 });
        });
        D.members.push({ league_id: lg.id, user_id: id, joined_at: new Date(addDays(t, -60) + 'T1' + i + ':00:00Z').toISOString() });
        return { id, username: n, color: c, day_goal: 40, started: addDays(t, -70), days, feed };
      });
      D.punishments = ['Invita a la cena', 'Foto de perfil elegida por el ganador una semana', 'Lleva los cafés el lunes', '50 flexiones en directo', 'Ducha fría 3 días'].map(x => ({ id: uid(), league_id: lg.id, text: x, created_at: new Date().toISOString() }));
      save();
    },
    track: () => Promise.resolve(),
    // Sin cobros en la demo: Pro se previsualiza con un interruptor local (ver isPro)
    stripe: async () => fail('stripe_sin_configurar'),
    claimReferral: async () => ({ ok: false }),
    reset() { store.del(KEYD); D = { profile: null, areas: [], habits: [], missions: [], entries: [], analyses: [], leagues: [], members: [], others: [], punishments: [], spins: [], kudos: [] }; }
  };
}

const api = DEMO ? demoApi() : remoteApi();
// Dispara y olvida: nunca bloquea ni muestra errores
const track = (name, props) => { try { api.track(name, props || {}).catch(() => {}); } catch { /* sin telemetría */ } };

// ─── Cálculos ────────────────────────────────────────────────────────────────
// Índice compuesto: cada día cumplido ×1,01; cada día fallado ×0,99, salvo que haya comodín.
// Comodines: empiezas con 1 y ganas 1 por cada 7 días seguidos (máximo 2). Se gastan solos.
// bonus: comodines extra (referidos y Pro) que se suman al inicial y al tope.
function computeSeries(dayMap, start, goal, today = dk(), penalties = null, bonus = 0) {
  const gf = typeof goal === 'function' ? goal : () => goal;
  let idx = 1, streak = 0, best = 0, freezes = 1 + bonus, met = 0, miss = 0, frozen = 0, missedPledges = 0;
  const list = [];
  if (!start || start > today) start = today;
  if (diffDays(start, today) > 800) start = addDays(today, -800);
  for (let k = start; k <= today; k = addDays(k, 1)) {
    const prevIdx = idx;
    const xp = dayMap[k] || 0;
    let st;
    const g = gf(k);
    if (xp >= g) { st = 'met'; idx *= 1.01; met++; streak++; if (streak % 7 === 0 && freezes < 2 + bonus) freezes++; }
    else if (k === today) st = 'pending';
    else if (freezes > 0) { st = 'frozen'; freezes--; frozen++; }
    else { st = 'miss'; idx *= 0.99; miss++; streak = 0; }
    const pen = k < today && penalties ? (penalties[k] || 0) : 0;
    if (pen > 0) { idx *= Math.pow(0.99, pen); missedPledges += pen; }
    best = Math.max(best, streak);
    list.push({ k, xp, st, idx, prevIdx, goal: g, pen });
  }
  const n = met + miss + frozen;
  const todayXp = dayMap[today] || 0;
  return { list, idx, streak, best, freezes, met, miss, frozen, missedPledges, n, dayN: list.length, todayXp, todayMet: todayXp >= gf(today), todayGoal: gf(today) };
}
const lvl = (xp, k) => Math.floor((1 + Math.sqrt(1 + 4 * Math.max(0, xp) / k)) / 2);
function levelInfo(xp, k) {
  const l = lvl(xp, k), lo = k * l * (l - 1), hi = k * l * (l + 1);
  return { level: l, cur: xp - lo, span: hi - lo, pct: clamp((xp - lo) / (hi - lo) * 100, 0, 100) };
}
const rankOf = l => RANKS[Math.min(l - 1, RANKS.length - 1)];

// ─── Estado ──────────────────────────────────────────────────────────────────
const S = { loaded: false, me: null, areas: [], habits: [], missions: [], entries: [], days: {}, areaXp: {}, analysis: null, leagues: [], goals: [], nudges: [], sub: null, league: null, leagueId: store.get('p3678_league', null) };
const ui = { tab: 'progreso', prevTab: 'progreso', busy: {}, draft: store.get('p3678_draft', ''), result: null, misArea: 'all', misCat: 'all', expandFrom: null, sheet: null, authMode: 'in', authEmail: '', authMsg: '', authErr: '', theme: store.get('p3678_theme', 'auto'), obPick: [0, 1, 6], obGoal: 40, obStep: 1, obHabits: [], obHabitsInit: false, authOpen: false, installEvt: null, lastLoad: 0, saving: 0 };

// Temas Pro: variantes oscuras con otro acento. Si la suscripción termina, se vuelve a «Auto» (ver render)
const PRO_THEMES = [['esmeralda', 'Esmeralda', '#2FD39A'], ['ambar', 'Ámbar', '#FFB547']];
function applyTheme(mode = ui.theme) {
  ui.theme = ['auto', 'light', 'dark', ...PRO_THEMES.map(t => t[0])].includes(mode) ? mode : 'auto';
  store.set('p3678_theme', ui.theme);
  if (ui.theme === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = ui.theme;
}
applyTheme();

const ST_LABEL = { met: 'Cumplido', frozen: 'Comodín', miss: 'Fallado', pending: 'En juego hoy', pre: 'Antes de empezar', fut: 'Próximamente' };
function dayReadoutText(k, p) {
  if (!p) return [h('b', null, dateLabel(k)), h('span', null, k > dk() ? ST_LABEL.fut : ST_LABEL.pre)];
  const diff = (p.idx - (p.prevIdx || 1)) * 100;
  const diffTxt = Math.abs(diff) >= 0.05
    ? (diff >= 0 ? '+' : '−') + (Math.abs(diff) >= 100 ? nf0.format(Math.abs(diff)) : nf1.format(Math.abs(diff))) + '% ese día'
    : (p.st === 'frozen' ? '0,0% (comodín)' : ST_LABEL[p.st]);
  const cls = diff > 0.05 ? 'up' : diff < -0.05 ? 'down' : '';
  return [
    h('b', null, dateLabel(k) + ' · ' + p.xp + ' / ' + p.goal + ' XP'),
    h('span', { class: cls }, diffTxt + ' · total ' + pct(p.idx) + '%')
  ];
}

const totalXp = () => Object.values(S.days).reduce((a, b) => a + b, 0);
const mySeries = () => {
  const t = dk(), pen = {};
  const started = S.me ? dk(new Date(S.me.created_at)) : t;
  const doneDaysByM = {};
  for (const e of S.entries) if (e.mission_id) (doneDaysByM[e.mission_id] || (doneDaysByM[e.mission_id] = [])).push(e.day);
  for (const m of S.missions) {
    if (!m.pledge || m.status !== 'activa') continue;
    const cDay = m.created_at ? dk(new Date(m.created_at)) : t;
    const from = cDay > started ? cDay : started;
    const days = doneDaysByM[m.id] || [];
    if (m.kind === 'diaria') {
      for (let k = from; k < t; k = addDays(k, 1)) {
        if (!days.includes(k)) pen[k] = (pen[k] || 0) + 1;
      }
    } else if (m.kind === 'semanal') {
      for (let sun = endOfWeek(from); sun < t; sun = addDays(sun, 7)) {
        const ws = weekStart(sun);
        if (!days.some(d => d >= ws && d <= sun)) pen[sun] = (pen[sun] || 0) + 1;
      }
    } else {
      for (let me = endOfMonth(from); me < t; me = endOfMonth(addDays(me, 1))) {
        const ms = monthStart(me);
        if (!days.some(d => d >= ms && d <= me)) pen[me] = (pen[me] || 0) + 1;
      }
    }
  }
  return computeSeries(S.days, started, DAY_GOAL, t, pen, bonusFreezes());
};
// Pro: suscripción activa o en prueba. En la demo se previsualiza con un interruptor local.
const isPro = () => DEMO ? !!store.get('p3678_demo_pro', false)
  : !!(S.sub && S.sub.plan === 'pro' && ['active', 'trialing', 'past_due'].includes(S.sub.status));
const payFailed = () => !DEMO && !!(S.sub && S.sub.status === 'past_due');
// La prueba gratis es solo para quien nunca ha tenido una suscripción (el servidor aplica la misma regla)
const trialEligible = () => !(S.sub && String(S.sub.subscription_id || '').startsWith('sub_'));
// En real los +2 de Pro ya vienen en profiles.bonus_freezes (los pone el webhook); en la demo se simulan
const bonusFreezes = () => clamp(Number(S.me && S.me.bonus_freezes) || 0, 0, 50) + (DEMO && isPro() ? 2 : 0);
const areaById = id => S.areas.find(a => a.id === id);
const axp = id => (S.areaXp[id] || { xp: 0, xp7: 0 });
const retoPeriodStart = (hb, tday = dk()) => {
  const u = retoUnit(hb);
  return u === 'day' ? tday : u === 'week' ? weekStart(tday) : u === 'month' ? monthStart(tday) : tday;
};
const retoProgress = (hb, tday = dk()) => {
  const start = retoPeriodStart(hb, tday);
  const arr = Array.isArray(hb.progress) ? hb.progress.filter(d => d >= start && d <= tday) : [];
  const u = retoUnit(hb);
  return (u === 'week' || u === 'month') ? [...new Set(arr)] : arr;
};
const retoCount = (hb, tday = dk()) => retoProgress(hb, tday).length;
const retoMarkedToday = (hb, tday = dk()) => {
  const u = retoUnit(hb);
  if (!u) return S.entries.some(e => e.habit_id === hb.id && e.day === tday);
  if (u === 'day') return retoCount(hb, tday) >= retoTarget(hb);
  return retoProgress(hb, tday).includes(tday);
};
const habitDone = (id, tday = dk()) => {
  const hb = S.habits.find(x => x.id === id);
  if (hb && retoUnit(hb)) return retoCount(hb, tday) >= retoTarget(hb);
  return S.entries.some(e => e.habit_id === id && e.day === tday);
};
const habitWeekCount = (id, tday = dk()) => {
  const ws = weekStart(tday);
  return S.entries.filter(e => e.habit_id === id && e.day >= ws && e.day <= tday).length;
};

function applyData(d) {
  S.me = d.profile; S.areas = d.areas || []; S.habits = d.habits || []; S.missions = d.missions || []; S.entries = d.entries || [];
  S.days = Object.fromEntries((d.days || []).map(x => [x.day, x.xp]));
  S.areaXp = Object.fromEntries((d.areaXp || []).map(x => [x.area_id, x]));
  S.analysis = d.analysis; S.leagues = d.leagues || []; S.goals = d.goals || [];
  S.nudges = (d.nudges || []).filter(n => !n.day || n.day === dk());
  S.sub = d.sub || null;
  if (!S.leagues.some(l => l.id === S.leagueId)) S.leagueId = S.leagues[0] ? S.leagues[0].id : null;
  store.set('p3678_league', S.leagueId);
  S.loaded = true;
}
// Caché stale-while-revalidate: lo último que dio el servidor, para pintar al instante al abrir.
// Solo con backend real (la demo ya vive en este navegador) y se borra al cerrar sesión.
const cacheKey = () => { const id = !DEMO && api.userId(); return id ? 'p3678_cache_' + id : null; };
function readCache() { const k = cacheKey(); const c = k && store.get(k, null); if (k) ui.cacheKey = k; return c && c.d ? c : null; }
// Tras perder la sesión ya no hay userId: se usa la última clave conocida
function dropCache() { const k = cacheKey() || ui.cacheKey; if (k) store.del(k); }
async function loadAll() {
  const d = await api.loadMe();
  applyData(d);
  ui.lastLoad = Date.now();
  const k = cacheKey();
  if (k) ui.cacheKey = k;
  if (k) store.set(k, { t: ui.lastLoad, d: { ...d, nudges: (d.nudges || []).map(n => ({ ...n, day: dk() })) } });
}
// Recarga en segundo plano agrupando toques seguidos (un solo viaje al servidor)
let refreshT = 0;
function refreshSoon(ms = 1200) {
  clearTimeout(refreshT);
  refreshT = setTimeout(() => { if (!Object.values(ui.busy).some(Boolean)) quiet(loadAll().then(() => { checkAchievements(); render(); })); else refreshSoon(ms); }, ms);
}
async function loadLeague() {
  if (!S.leagueId) { S.league = null; return; }
  const id = S.leagueId;
  const L = await api.loadLeague(id);
  if (id === S.leagueId) { S.league = { id, ...L }; noticeOvertake(id); }
}
// Compara tu puesto con el de la última vez que miraste esta liga y avisa si alguien te ha pasado
function noticeOvertake(id) {
  const rows = standings();
  const i = rows.findIndex(r => r.isMe);
  if (i < 0 || rows.length < 2) return;
  const key = 'p3678_pos_' + id, m = monthOf(dk());
  const prev = store.get(key, null);
  store.set(key, { m, pos: i, ids: rows.map(r => r.user_id) });
  if (!prev || prev.m !== m || prev.pos === i) return;
  // Si es la primera vez que se pinta esta liga en la sesión, la cuenta parte del puesto anterior
  if (!counters.has('pos' + id)) counters.set('pos' + id, { from: prev.pos + 1, to: prev.pos + 1, t0: 0 });
  markJust('pos' + id);
  if (i > prev.pos) {
    const by = rows.slice(0, i).find(r => !prev.ids.slice(0, prev.pos).includes(r.user_id));
    toast((by ? by.username : 'Alguien') + ' te ha adelantado. Vas ' + (i + 1) + 'º.', 'bad');
    haptic('warn');
  } else {
    const passed = rows.slice(i + 1).find(r => prev.ids.slice(0, prev.pos).includes(r.user_id));
    toast('Has adelantado' + (passed ? ' a ' + passed.username : '') + '. Vas ' + (i + 1) + 'º.', 'good');
    haptic('success');
  }
}

// Envuelve una acción: estado de carga, errores visibles, recarga y celebraciones
async function act(key, fn, { reload = true, league = false, before: given, ok, undo } = {}) {
  if (ui.busy[key]) return;
  ui.busy[key] = true; ui.saving++; paintSync(); render();
  const before = given || { level: levelInfo(totalXp(), 60).level, met: mySeries().todayMet };
  const beforeTodayXp = mySeries().todayXp;
  try {
    const r = await fn();
    if (reload) await loadAll();
    if (league || ui.tab === 'liga') await loadLeague().catch(() => {});
    const ser = mySeries();
    const xpGain = Math.max(0, ser.todayXp - beforeTodayXp);
    const justMet = ser.todayMet && !before.met;
    if (S.leagues.length && (xpGain > 0 || justMet)) quiet(api.leaguePulse(xpGain, justMet));
    const lv = levelInfo(totalXp(), 60).level;
    const u = undo ? undo(r) : null;
    let said = true;
    if (ser.todayMet && !before.met) {
      track('day_met', { streak: ser.streak, day: ser.dayN });
      claimRef();
      // Hito de 7 días: oferta Pro después de la celebración, si no hay otra hoja abierta
      if (ser.streak === 7) setTimeout(() => { if (!ui.sheet) offerPro('racha7'); }, 2600);
    }
    if (lv > before.level) { haptic('success'); openSheet({ type: 'levelup', level: lv }); }
    else if (ser.todayMet && !before.met) { haptic('success'); toast('Día cumplido: índice ' + pct(ser.idx) + '%', 'good', u); }
    else if (ok) { const msg = typeof ok === 'function' ? ok(r) : ok; if (msg) toast(msg, null, u); else said = false; }
    else said = false;
    // El logro espera a que se lea el aviso anterior (y no pisa un «Deshacer»)
    checkAchievements(said ? (u ? 5600 : 1800) : 0);
    return r;
  } catch (e) {
    toast(e instanceof AppError ? e.message : 'Algo ha fallado. Inténtalo de nuevo.');
    if (!(e instanceof AppError)) console.error(e);
    throw e;
  } finally {
    ui.busy[key] = false; ui.saving--; paintSync(); render();
  }
}
const quiet = p => p.catch(() => {});

// ─── Avisos ──────────────────────────────────────────────────────────────────
let toastT;
function toast(msg, kind, action) {
  const el = document.getElementById('toast');
  // Sin acción no se pasa null a replaceChildren (lo pintaría como el texto «null»)
  el.replaceChildren(h('span', null, msg), ...(action ? [h('button', { type: 'button', onclick: () => { el.className = 'toast'; action.run(); } }, icon(action.ico || 'deshacer'), action.label)] : []));
  el.className = 'toast show' + (kind ? ' ' + kind : '') + (action ? ' has-action' : '');
  clearTimeout(toastT); toastT = setTimeout(() => { el.className = 'toast'; }, action ? (action.ms || 5500) : 3200);
}
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Cuenta animada hasta el valor nuevo, desde el último mostrado. Si la vista se repinta a mitad
// de la cuenta, el elemento nuevo sigue por donde iba el anterior en vez de saltar al final.
const counters = new Map();
const COUNT_MS = 900;
const countAt = (c, now) => { const p = Math.min(1, (now - c.t0) / COUNT_MS); return c.from + (c.to - c.from) * (1 - Math.pow(1 - p, 3)); };
function countUp(el, key, to, fmt, start = 1) {
  const now = performance.now();
  let c = counters.get(key) || { from: start, to: start, t0: 0 };
  if (c.to !== to) c = { from: countAt(c, now), to, t0: now };
  counters.set(key, c);
  if (now - c.t0 >= COUNT_MS || reduceMotion()) { el.textContent = fmt(to); return; }
  const step = t => {
    el.textContent = fmt(countAt(c, t));
    if (t - c.t0 < COUNT_MS && el.isConnected && counters.get(key) === c) requestAnimationFrame(step);
  };
  el.textContent = fmt(countAt(c, now));
  requestAnimationFrame(step);
}
// Marcas de «acaba de pasar»: sobreviven a los repintados completos de render(). justAnim()
// devuelve la clase y un retraso negativo para que la animación CSS continúe donde iba.
const justAt = new Map();
const markJust = key => justAt.set(key, performance.now());
function justAnim(key, ms) {
  const t = justAt.get(key);
  if (t == null) return null;
  const age = performance.now() - t;
  if (age >= ms) { justAt.delete(key); return null; }
  return { '--just-delay': -Math.round(age) + 'ms' };
}
// Háptica unificada (Android/Chrome; en iOS no hace nada)
const HAPTIC = { tap: 10, success: [14, 50, 22], warn: [30, 60, 30] };
function haptic(kind = 'tap') {
  if (!navigator.vibrate) return;
  try { navigator.vibrate(HAPTIC[kind] || HAPTIC.tap); } catch { /* sin vibración */ }
}
function popXp(ev, xp) {
  if (!ev || !ev.clientX || reduceMotion()) return;
  const el = h('div', { class: 'pop', style: `left:${ev.clientX - 14}px;top:${ev.clientY - 30}px` }, '+' + xp);
  document.body.append(el); setTimeout(() => el.remove(), 950);
}
function paintSync() {
  const el = document.getElementById('sync');
  if (!el) return;
  el.textContent = ui.saving > 0 ? 'GUARDANDO…' : (navigator.onLine === false ? 'SIN CONEXIÓN' : (DEMO ? 'DEMO' : ''));
  el.className = 'sync' + (navigator.onLine === false ? ' err' : '');
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('Copiado'); }
  catch { toast('No se ha podido copiar: ' + text); }
}

// ─── Piezas de interfaz ──────────────────────────────────────────────────────
function btn(label, onclick, { cls = '', busy = false, disabled = false, ico, type = 'button', id } = {}) {
  return h('button', { type, class: 'btn ' + cls, onclick, disabled: disabled || busy, 'aria-busy': busy ? 'true' : null, id },
    busy ? h('span', { class: 'spin', 'aria-hidden': 'true' }) : (ico ? icon(ico) : null), label);
}
// Casilla de hábito/misión. Si se acaba de tocar, anima el trazo y el relleno aunque render() la haya recreado.
function checkBtn(on, key, vars, attrs) {
  const j = justAnim(key, 420);
  return h('button', { ...attrs, type: 'button', class: 'check' + (on ? ' on' : '') + (j ? (on ? ' just-on' : ' just-off') : ''), vars: { ...vars, ...j }, 'aria-pressed': on ? 'true' : 'false' },
    s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: P.check })));
}
// Las barras se animan desde su último valor, no desde 0, aunque la vista se vuelva a pintar
const widths = new Map();
function grow(el, key, pctV) {
  const v = clamp(pctV, 0, 100);
  const from = key && widths.has(key) ? widths.get(key) : 0;
  el.style.width = from + '%';
  if (key) widths.set(key, v);
  if (from === v) return;
  requestAnimationFrame(() => requestAnimationFrame(() => { el.style.width = v + '%'; }));
}
function bar(pctV, c, key) {
  const i = h('i');
  const b = h('div', { class: 'bar', vars: { '--c': c || 'var(--accent)' } }, i);
  grow(i, key, pctV);
  return b;
}
const aico = (a, lg) => h('span', { class: 'aico' + (lg ? ' lg' : ''), vars: { '--c': color(a ? a.color : 0) } }, icon(a ? a.icon : 'diana'));
const avatar = (name, c, cls) => h('span', { class: 'avatar ' + (cls || ''), vars: { '--pc': color(c) }, 'aria-hidden': 'true' }, initial(name));
const statNum = (n, unit, cls) => h('b', { class: cls }, n, h('small', null, unit));
function secHead(title, action) { return h('div', { class: 'sec-head' }, h('h2', { class: 'sec-title' }, title), action || null); }
function field(labelText, control, id) { return h('div', { class: 'field' }, h('label', { for: id }, labelText), control); }
function emptyBox(title, text, action) { return h('div', { class: 'empty' }, h('b', null, title), text ? h('span', null, text) : null, action || null); }
function skeleton() { return [h('div', { class: 'sk', style: 'height:250px;border-radius:22px' }), h('div', { class: 'sk', style: 'height:140px' }), h('div', { class: 'sk', style: 'height:180px' })]; }

// ─── Gráfico del índice (interactivo: desliza para inspeccionar cualquier día) ───
function indexChart(ser) {
  const pts = [1, ...ser.list.map(p => p.idx)];
  const N = pts.length - 1;
  const ideal = pts.map((_, i) => Math.pow(1.01, i));
  let lo = Math.min(1, ...pts), hi = Math.max(...pts, ...ideal);
  if (hi - lo < 0.04) hi = lo + 0.04;
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  const W = 300, H = 100;
  const x = i => N ? (i / N) * W : W;
  const y = v => H - (v - lo) / (hi - lo) * H;
  const line = arr => arr.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
  const gid = 'ig' + Math.random().toString(36).slice(2, 7);
  const defs = s('defs', null,
    s('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 },
      s('stop', { offset: '0%', 'stop-color': '#FFFFFF', 'stop-opacity': '.34' }),
      s('stop', { offset: '100%', 'stop-color': '#FFFFFF', 'stop-opacity': '0' })));
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', role: 'img', 'aria-label': `Tu índice frente a la curva del 1% diario: ${pct(ser.idx)}% frente a ${pct(ideal[N])}%` },
    defs,
    s('line', { class: 'base', x1: 0, x2: W, y1: y(1), y2: y(1), 'vector-effect': 'non-scaling-stroke' }),
    s('path', { d: line(pts) + ` L${x(N)} ${H} L0 ${H} Z`, fill: `url(#${gid})` }),
    s('path', { class: 'ideal', d: line(ideal), 'vector-effect': 'non-scaling-stroke' }),
    s('path', { class: 'mine', d: line(pts), 'vector-effect': 'non-scaling-stroke' }));
  const dot = h('span', { class: 'chart-dot', style: `left:calc(${x(N) / W * 100}% - 5px);top:calc(${y(pts[N]) / H * 100}% - 5px)` });
  const guide = h('i', { class: 'chart-guide', hidden: true });
  const tip = h('div', { class: 'chart-tip', hidden: true });
  const wrap = h('div', { class: 'chart' }, svg, guide, dot, tip);

  if (N >= 1) {
    let dragging = false, moved = false, startX = 0;
    const setAt = idx => {
      const i = clamp(idx, 0, N);
      const px = x(i) / W * 100, py = y(pts[i]) / H * 100;
      dot.style.left = `calc(${px}% - 5px)`;
      dot.style.top = `calc(${py}% - 5px)`;
      guide.style.left = px + '%';
      guide.hidden = false;
      const p = i === 0 ? null : ser.list[i - 1];
      tip.textContent = p ? `${dateLabel(p.k)} · ${pct(p.idx)}% · ${p.xp} XP` : 'Inicio · +0,0%';
      tip.hidden = false;
    };
    const reset = () => {
      guide.hidden = true; tip.hidden = true;
      dot.style.left = `calc(${x(N) / W * 100}% - 5px)`;
      dot.style.top = `calc(${y(pts[N]) / H * 100}% - 5px)`;
    };
    const pickFromX = clientX => {
      const r = wrap.getBoundingClientRect();
      const ratio = clamp((clientX - r.left) / (r.width || 1), 0, 1);
      setAt(Math.round(ratio * N));
    };
    wrap.addEventListener('pointerdown', e => {
      dragging = true; moved = false; startX = e.clientX;
      try { wrap.setPointerCapture(e.pointerId); } catch {}
      pickFromX(e.clientX);
    });
    wrap.addEventListener('pointermove', e => {
      if (!dragging) return;
      if (Math.abs(e.clientX - startX) > 6) moved = true;
      pickFromX(e.clientX);
    });
    const end = () => { if (!dragging) return; dragging = false; reset(); };
    wrap.addEventListener('pointerup', end);
    wrap.addEventListener('pointercancel', end);
    wrap.addEventListener('click', e => { if (moved) { e.stopPropagation(); moved = false; } });
  }
  return wrap;
}

// ─── Vistas ──────────────────────────────────────────────────────────────────
const TABS = [['progreso', 'Progreso', 'sube'], ['ambitos', 'Habilidades', 'radar'], ['hoy', 'Hoy', 'hoy'], ['liga', 'Liga', 'trofeo']];

function dayHoursChart() {
  const todayKey = dk();
  const hourFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23' });
  const hourOf = d => Number(hourFmt.format(d)) % 24;
  const hours = new Array(24).fill(0);
  for (const e of S.entries) {
    if (e.day !== todayKey || !e.created_at) continue;
    const dt = new Date(e.created_at);
    if (!Number.isNaN(dt.getTime())) hours[hourOf(dt)] += Number(e.xp) || 0;
  }
  const curH = hourOf(new Date());
  const cum = new Array(24).fill(0);
  let total = 0;
  for (let i = 0; i < 24; i++) { total += hours[i]; cum[i] = total; }
  const maxH = Math.max(1, ...hours);
  let initH = curH;
  if (total > 0) {
    let best = -1;
    for (let i = 0; i < 24; i++) if (hours[i] > best) { best = hours[i]; initH = i; }
  }

  const W = 360, H = 112, padX = 6, baseY = 88, maxBarH = 74;
  const step = (W - padX * 2) / 24;
  const barW = 9.5;
  const gid = 'hc' + Math.random().toString(36).slice(2, 7);
  const gidNow = gid + 'n';
  const svg = s('svg', { class: 'hours-chart', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': total ? `Actividad de hoy por horas: ${total} XP en total` : 'Actividad de hoy por horas: sin XP todavía' },
    s('defs', null,
      s('linearGradient', { id: gid, x1: 0, y1: 1, x2: 0, y2: 0 },
        s('stop', { offset: '0%', 'stop-color': '#3548F6' }),
        s('stop', { offset: '55%', 'stop-color': '#38A3FF' }),
        s('stop', { offset: '100%', 'stop-color': '#7CE8FF' })),
      s('linearGradient', { id: gidNow, x1: 0, y1: 1, x2: 0, y2: 0 },
        s('stop', { offset: '0%', 'stop-color': '#4A6BFF' }),
        s('stop', { offset: '55%', 'stop-color': '#7CE8FF' }),
        s('stop', { offset: '100%', 'stop-color': '#FFFFFF' }))),
    s('line', { class: 'hours-grid', x1: padX, x2: W - padX, y1: baseY - maxBarH, y2: baseY - maxBarH, 'stroke-dasharray': '2 4' }),
    s('line', { class: 'hours-grid', x1: padX, x2: W - padX, y1: baseY - maxBarH / 2, y2: baseY - maxBarH / 2, 'stroke-dasharray': '2 4' }),
    s('line', { class: 'hours-grid', x1: padX, x2: W - padX, y1: baseY, y2: baseY }));

  const readout = h('div', { class: 'hours-readout', 'aria-live': 'polite' });
  const cols = [];
  const bars = [];
  const showHour = (i, forceDetail = false) => {
    bars.forEach((b, idx) => b.classList.toggle('active', idx === i && (total > 0 || forceDetail)));
    cols.forEach((c, idx) => c.classList.toggle('active', idx === i && (total > 0 || forceDetail)));
    if (total === 0 && !forceDetail) {
      readout.replaceChildren(h('span', null, 'Aún sin XP hoy · tus bloques aparecerán por hora'));
      return;
    }
    const hh = String(i).padStart(2, '0') + ':00';
    readout.replaceChildren(
      h('span', null, h('b', null, hh), ' · ', h('span', { class: hours[i] ? 'up' : '' }, '+' + hours[i] + ' XP')),
      h('span', null, 'acumulado: ', h('b', null, cum[i] + ' XP')));
  };

  for (let i = 0; i < 24; i++) {
    const colX = padX + i * step;
    const bx = colX + (step - barW) / 2;
    const cx = colX + step / 2;
    const isNow = i === curH;
    const val = hours[i];
    const bh = val > 0 ? Math.max(6, Math.round((val / maxH) * maxBarH)) : 3;
    const by = baseY - bh;
    const rect = s('rect', {
      class: 'hours-bar' + (val === 0 ? ' empty' : '') + (isNow ? ' now' : ''),
      x: bx.toFixed(1),
      y: by.toFixed(1),
      width: barW,
      height: bh,
      rx: val > 0 ? 3 : 1.5,
      fill: val > 0 ? `url(#${isNow ? gidNow : gid})` : null
    });
    const hh = String(i).padStart(2, '0') + ':00';
    const col = s('g', {
      class: 'hours-col' + (isNow ? ' now' : ''),
      tabindex: 0,
      role: 'button',
      'aria-label': `${hh}: +${val} XP, acumulado ${cum[i]} XP`
    },
      s('rect', { x: colX.toFixed(1), y: 8, width: step.toFixed(1), height: 84, fill: 'transparent' }),
      s('rect', { class: 'hours-track', x: bx.toFixed(1), y: baseY - maxBarH, width: barW, height: maxBarH, rx: 3 }),
      rect,
      isNow ? s('circle', { class: 'hours-now-dot', cx: cx.toFixed(1), cy: baseY + 5.5, r: 2.1 }) : null);
    col.addEventListener('mouseenter', () => showHour(i, true));
    col.addEventListener('focus', () => showHour(i, true));
    col.addEventListener('click', () => showHour(i, true));
    col.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showHour(i, true); } });
    cols.push(col);
    bars.push(rect);
    svg.append(col);
  }

  [0, 6, 12, 18, 23].forEach(hr => {
    const cx = padX + hr * step + step / 2;
    const anchor = hr === 0 ? 'start' : hr === 23 ? 'end' : 'middle';
    const tx = hr === 0 ? padX : hr === 23 ? W - padX : cx;
    svg.append(s('text', { class: 'hours-axis', x: tx.toFixed(1), y: 106, 'text-anchor': anchor }, String(hr).padStart(2, '0') + 'h'));
  });

  showHour(initH, false);

  return h('section', { class: 'card hours-card' },
    h('div', { class: 'card-head' },
      h('span', { class: 'card-name', style: 'flex:1' }, 'Tu día por horas'),
      h('span', { class: 'mono-label' }, 'Ahora ' + String(curH).padStart(2, '0') + 'h')),
    svg,
    readout);
}

function viewHoy() {
  const ser = mySeries();
  const goal = ser.todayGoal;
  const out = [];
  const todayLabel = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  const capDate = todayLabel.charAt(0).toUpperCase() + todayLabel.slice(1);
  out.push(h('div', null,
    h('h1', { class: 'page-title' }, 'Hoy'),
    ser.todayMet
      ? h('p', { class: 'page-sub' }, capDate + ' · +1% sumado hoy')
      : h('p', { class: 'page-sub' }, capDate, ' · cierra en ', h('b', { id: 'countdown' }, hm(minutesToMidnight())))));
  out.push(nudgeNotice(ser));

  // Estado del día
  const left = Math.max(0, goal - ser.todayXp);
  const stripReadout = h('div', { class: 'day-readout', hidden: true, 'aria-live': 'polite' });
  const strip = [];
  for (let i = 20; i >= 0; i--) {
    const k = addDays(dk(), -i);
    const p = ser.list.find(x => x.k === k);
    const jMet = i === 0 && ser.todayMet ? justAnim('daymet', 700) : null;
    const cell = h('i', {
      class: (p ? p.st : 'pre') + (jMet ? ' just' : ''),
      vars: jMet,
      tabindex: 0,
      role: 'button',
      'aria-label': dateLabel(k) + ': ' + (p ? p.xp + ' XP' : 'antes de empezar'),
      title: dateLabel(k) + ': ' + (p ? p.xp + ' XP' : 'antes de empezar')
    });
    const pick = () => {
      const was = cell.classList.contains('sel');
      strip.forEach(c => c.classList.remove('sel'));
      if (was) { stripReadout.hidden = true; return; }
      cell.classList.add('sel');
      stripReadout.replaceChildren(...dayReadoutText(k, p));
      stripReadout.hidden = false;
    };
    cell.addEventListener('click', pick);
    cell.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    strip.push(cell);
  }
  const xpEl = h('span');
  countUp(xpEl, 'todayxp', ser.todayXp, v => Math.round(v), 0);
  const jChip = ser.todayMet ? justAnim('daymet', 700) : null;
  const meter = h('div', { class: 'meter' + (ser.todayMet ? ' done' : ''), role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': goal, 'aria-valuenow': Math.min(goal, ser.todayXp), 'aria-label': 'XP de hoy frente al mínimo diario' }, h('i'));
  grow(meter.firstChild, 'today', ser.todayXp / goal * 100);
  const tday = dk();
  const allHabits = S.habits.filter(x => areaById(x.area_id));
  const nextReto = !ser.todayMet && allHabits.find(x => (retoUnit(x) || onDay(x.days, tday)) && !retoMarkedToday(x, tday) && !habitDone(x.id, tday));
  const nextMis = !ser.todayMet && !nextReto && S.missions.find(m => m.status === 'activa' && m.kind === 'diaria' && !missionDoneInPeriod(m, tday) && areaById(m.area_id));
  const nextChip = nextReto
    ? h('button', { type: 'button', class: 'next-step', onclick: ev => toggleHabit(nextReto, ev, 1) }, icon('chispa'), h('span', null, 'Siguiente: ', h('b', null, nextReto.title)), h('em', { class: 'num' }, '+' + nextReto.xp + ' →'))
    : nextMis
      ? h('button', { type: 'button', class: 'next-step', onclick: ev => act('m' + nextMis.id, () => api.completeMission(nextMis.id).then(r => { if (r && r.xp > 0) popXp(ev, r.xp); return r; })).catch(() => {}) }, icon('chispa'), h('span', null, 'Siguiente: ', h('b', null, nextMis.title)), h('em', { class: 'num' }, '+' + nextMis.xp + ' →'))
      : !ser.todayMet
        ? h('button', { type: 'button', class: 'next-step', onclick: () => { const el = document.getElementById('log-text'); if (el) { el.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'center' }); el.focus(); } } }, icon('chispa'), h('span', null, 'Siguiente: ', h('b', null, 'Registra lo que has hecho hoy')), h('em', null, 'IA →'))
        : ser.streak >= 3
          ? h('button', { type: 'button', class: 'next-step done', onclick: () => shareCard('progreso') }, icon('compartir'), h('span', null, 'Día cumplido · ', h('b', null, ser.streak + ' días seguidos')), h('em', null, 'Compartir →'))
          : h('button', { type: 'button', class: 'next-step done', onclick: () => goTab(S.leagues.length ? 'liga' : 'progreso') }, icon(S.leagues.length ? 'trofeo' : 'sube'), h('span', null, 'Día cumplido · ', h('b', null, S.leagues.length ? 'Mira tu puesto en la Liga' : 'Ver tu curva del 1%')), h('em', null, 'Ver →'));
  const todayCard = h('section', { class: 'today' },
    h('div', { class: 'today-row' },
      h('div', { class: 'today-xp' }, xpEl, h('span', null, ' / ' + goal + ' XP hoy')),
      ser.todayMet ? h('span', { class: 'chip good' + (jChip ? ' just' : ''), vars: jChip }, icon('check'), '1% sumado') : h('span', { class: 'chip' }, 'Faltan ', h('b', null, left), ' XP')),
    meter,
    nextChip,
    h('div', { class: 'chips' },
      h('span', { class: 'chip streak' + (streakTier(ser.streak) ? ' s' + streakTier(ser.streak) : '') }, icon('llama'), 'Racha ', h('b', null, ser.streak), ser.streak === 1 ? ' día' : ' días'),
      streakRisk(ser) ? h('span', { class: 'chip bad risk', role: 'status' }, icon('reloj'), 'Racha en riesgo') : null,
      h('span', { class: 'chip' }, icon('copo'), h('b', null, ser.freezes), ser.freezes === 1 ? ' comodín' : ' comodines'),
      ser.todayXp >= DAY_CAP - 60 ? h('span', { class: 'chip bad' }, 'Tope: ' + (DAY_CAP - ser.todayXp) + ' XP') : null),
    h('div', { class: 'strip', 'aria-label': 'Últimos 21 días (toca un día para ver detalle)' }, strip),
    stripReadout,
    h('div', { class: 'strip-legend' }, h('span', null, 'Hace 3 semanas'), h('span', { class: 'key' }, h('i', { class: 'met' }), 'Cumplido', h('i', { class: 'frozen' }), 'Comodín', h('i', { class: 'miss' }), 'Fallado'), h('span', null, 'Hoy')));
  if (jChip && !reduceMotion()) {
    requestAnimationFrame(() => {
      const box = todayCard.querySelector('.today-row');
      if (!box) return;
      const b = h('div', { class: 'burst', 'aria-hidden': 'true' });
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2;
        const dist = 28 + (i % 3) * 14;
        b.append(h('i', { vars: { '--tx': (Math.cos(ang) * dist).toFixed(1) + 'px', '--ty': (Math.sin(ang) * dist).toFixed(1) + 'px', '--c': i % 2 ? 'var(--up)' : '#58B8FF' } }));
      }
      box.append(b);
      setTimeout(() => b.remove(), 750);
    });
  }
  out.push(todayCard);

  out.push(dayHoursChart());

  // Retos (pendientes arriba, marcados hoy o completados del periodo abajo)
  const isRetoDoneRow = x => retoUnit(x) ? (retoMarkedToday(x, tday) || habitDone(x.id, tday)) : habitDone(x.id, tday);
  const habits = allHabits
    .filter(x => retoUnit(x) || onDay(x.days, tday) || habitDone(x.id, tday))
    .sort((a, b) => Number(isRetoDoneRow(a)) - Number(isRetoDoneRow(b)));
  const notToday = allHabits.filter(x => !habits.includes(x));
  const doneCount = habits.filter(x => retoMarkedToday(x, tday) || habitDone(x.id, tday)).length;
  out.push(h('section', { class: 'sec' },
    secHead(habits.length ? 'Retos de hoy · ' + doneCount + '/' + habits.length : 'Retos de hoy', h('button', { class: 'link', type: 'button', onclick: () => openSheet({ type: 'habit' }) }, 'Añadir')),
    habits.length ? h('div', { class: 'list' }, habits.map(hb => {
      const a = areaById(hb.area_id), u = retoUnit(hb), target = retoTarget(hb);
      const cnt = u ? retoCount(hb, tday) : (habitDone(hb.id, tday) ? 1 : 0);
      const donePeriod = cnt >= target;
      const checked = u ? (u === 'day' ? donePeriod : retoProgress(hb, tday).includes(tday)) : donePeriod;
      const unitLbl = u === 'day' ? 'hoy' : u === 'week' ? 'sem.' : 'mes';
      return h('div', { class: 'row' + (checked || donePeriod ? ' done' : '') },
        checkBtn(checked, 'h' + hb.id, { '--c': color(a.color) }, { 'aria-label': (checked ? 'Desmarcar ' : 'Marcar ') + hb.title, disabled: ui.busy['h' + hb.id], onclick: ev => toggleHabit(hb, ev, 1) }),
        h('div', { class: 'row-body' }, h('div', { class: 'row-title' }, hb.title),
          h('div', { class: 'row-meta' },
            h('span', { class: 'dot-c', vars: { '--c': color(a.color) } }),
            h('span', null, a.name),
            u
              ? h('span', { class: 'week-pill' + (donePeriod ? ' met' : '') }, cnt + '/' + target + ' ' + unitLbl + (donePeriod ? ' ✓' : (checked ? ' · hoy ✓' : '')))
              : (hb.days && hb.days !== 127 ? h('span', null, daysLabel(hb.days)) : null))),
        u === 'day' && target > 1 && cnt > 0
          ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Restar 1 a ' + hb.title, disabled: ui.busy['h' + hb.id], onclick: ev => toggleHabit(hb, ev, -1) }, '−')
          : null,
        h('span', { class: 'row-xp' }, '+' + hb.xp));
    })) : emptyBox(allHabits.length ? 'Hoy no toca ningún reto' : 'Sin retos todavía', allHabits.length ? 'Descansa o registra otra cosa que hayas hecho.' : 'Crea retos por días concretos o X veces por día, semana o mes.', allHabits.length ? null : btn('Nuevo reto', () => openSheet({ type: 'habit' }), { cls: 'sm', ico: 'mas' })),
    notToday.length ? h('p', { class: 'small faint', style: 'padding:0 2px' }, 'Hoy no tocan: ' + notToday.map(x => x.title).join(' · ')) : null));

  // Registro libre
  const ta = h('textarea', { id: 'log-text', rows: 3, maxlength: 600, placeholder: 'Ej.: estudié 2 h de Contabilidad y salí a correr 40 minutos' });
  ta.value = ui.draft;
  const go = btn('Guardar con IA', () => submitLog(), { busy: ui.busy.log, ico: 'chispa', id: 'log-go' });
  const cnt = h('span');
  const sync = () => {
    const len = ui.draft.length;
    go.disabled = ui.busy.log || ui.draft.trim().length < 3;
    cnt.textContent = len ? len + ' / 600' : '';
    cnt.className = len >= 540 ? 'warn' : '';
  };
  ta.addEventListener('input', e => { ui.draft = e.target.value; store.set('p3678_draft', ui.draft); sync(); });
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submitLog(); });
  sync();
  const areaSamples = S.areas.slice(0, 2).map(a => `30 min de ${a.name}`);
  const chipTexts = areaSamples.length ? [...areaSamples, 'Bloque de foco profundo 1 h'] : ['Entrenamiento de fuerza 45 min', 'Bloque de estudio profundo 1 h', 'Lectura 30 min'];
  const quickChips = chipTexts.map(txt =>
    h('button', { type: 'button', class: 'q-chip', onclick: () => {
      const cur = ui.draft.trim();
      const next = cur && !cur.toLowerCase().includes(txt.toLowerCase()) ? `${cur}, ${txt}` : txt;
      ui.draft = next.slice(0, 600);
      store.set('p3678_draft', ui.draft);
      ta.value = ui.draft;
      sync();
      ta.focus();
    } }, '+ ' + txt));
  out.push(h('section', { class: 'sec' },
    secHead('¿Qué has hecho?'),
    h('div', { class: 'composer' },
      h('div', { class: 'q-chips', 'aria-label': 'Ejemplos rápidos' }, quickChips),
      h('label', { for: 'log-text', class: 'label', style: 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)' }, 'Describe lo que has hecho'),
      ta,
      h('div', { class: 'composer-meta' }, h('span', null, 'Ctrl+Enter para enviar'), cnt),
      h('div', { class: 'composer-foot' },
        h('span', { class: 'small faint', style: 'flex:1;min-width:160px' }, DEMO ? 'Modo demo: puntuación aproximada sin IA.' : 'La IA lo reparte entre tus habilidades y puntúa el esfuerzo real.'),
        h('div', { class: 'actions', style: 'flex:0 0 auto' }, btn('A mano', () => openSheet({ type: 'manual', text: ui.draft }), { cls: 'ghost', disabled: ui.busy.log }), go))),
    resultCards()));

  const todayEntries = S.entries.filter(e => e.day === tday);
  if (todayEntries.length) {
    out.push(h('section', { class: 'sec' },
      secHead('Lo sumado hoy · ' + ser.todayXp + ' XP', h('span', { class: 'mono-label' }, todayEntries.length + (todayEntries.length === 1 ? ' entrada' : ' entradas'))),
      h('div', { class: 'list' }, todayEntries.slice(0, 5).map(e => {
        const a = areaById(e.area_id);
        return h('div', { class: 'row', style: 'min-height:52px' },
          aico(a),
          h('div', { class: 'row-body' },
            h('div', { class: 'row-title' }, e.text || (a ? a.name : 'Registro')),
            h('div', { class: 'row-meta' },
              h('span', { class: 'kind' }, KIND[e.kind] || 'Registro'),
              a ? h('span', null, a.name) : null,
              e.created_at ? h('span', null, timeLabel(e.created_at)) : null)),
          h('span', { class: 'row-xp' }, '+' + e.xp));
      }))));
  }

  return out;
}

// Racha: niveles visuales a los 7, 30 y 100 días; «en riesgo» desde las 20:00 de Madrid
const streakTier = n => n >= 100 ? 3 : n >= 30 ? 2 : n >= 7 ? 1 : 0;
const streakRisk = ser => !ser.todayMet && ser.streak > 0 && minutesToMidnight() <= 240;

// Toques de rivales recibidos hoy (solo mientras el día sigue pendiente)
function nudgeNotice(ser) {
  if (ser.todayMet || !S.nudges.length) return null;
  const nameOf = n => {
    const p = S.league && S.league.id === n.league_id && S.league.board.find(b => b.user_id === n.from_user);
    if (p) return p.username;
    const l = S.leagues.find(x => x.id === n.league_id);
    return l ? 'Alguien de «' + l.name + '»' : 'Alguien de tu liga';
  };
  const who = [...new Set(S.nudges.map(nameOf))];
  return h('div', { class: 'notice nudge', role: 'status' }, icon('pulgar'),
    h('span', null, h('b', null, who.join(', ')), who.length > 1 ? ' te han dado un toque.' : ' te ha dado un toque.', ' Aún estás a tiempo de sumar tu 1% de hoy.'));
}

function resultCards() {
  const r = ui.result;
  if (!r) return null;
  if (!r.items.length) return h('div', { class: 'notice bad', role: 'status' }, r.nota === 'tope_diario' ? ERR.tope_diario : (r.nota || 'No he podido asociarlo a ninguna habilidad. Prueba a ser más concreto.'));
  return h('div', { class: 'sec', role: 'status' }, r.items.map(it => {
    const a = areaById(it.areaId);
    if (!a) return null;
    return h('div', { class: 'card' },
      h('div', { class: 'card-head' }, aico(a), h('span', { class: 'card-name', style: 'flex:1' }, a.name), h('span', { class: 'row-xp up' }, '+' + it.xp + ' XP')),
      it.feedback ? h('p', null, it.feedback) : null,
      it.tip ? h('div', { class: 'fb' }, h('b', null, 'Para mejorar'), h('span', { class: 'muted' }, it.tip)) : null);
  }));
}

function standings() {
  const L = S.league;
  if (!L) return [];
  const t = dk(), m = monthOf(t), pm = prevMonth(m);
  const by = {};
  for (const d of L.days) (by[d.user_id] || (by[d.user_id] = {}))[d.day] = d.xp;
  return L.board.map(p => {
    const days = by[p.user_id] || {};
    const gf = goalFn(p.goals, p.day_goal);
    const ser = computeSeries(days, p.started, gf, t);
    // Constancia sobre atracón: cada día computa como mucho el doble del mínimo (100 XP)
    let mxp = 0, pxp = 0;
    for (const [k, v] of Object.entries(days)) {
      const c = Math.min(v, 2 * gf(k));
      if (monthOf(k) === m) mxp += c; else if (monthOf(k) === pm) pxp += c;
    }
    return { ...p, days, ser, mxp, pxp, idx: ser.idx, streak: ser.streak, todayMet: ser.todayMet, isMe: p.user_id === api.userId() };
  }).sort((a, b) => b.mxp - a.mxp || String(a.joined_at).localeCompare(String(b.joined_at)));
}
function gapLine(rows) {
  const i = rows.findIndex(r => r.isMe);
  if (i < 0 || rows.length < 2) return { pos: 1, text: ['Invita a alguien para competir'] };
  if (i === 0) {
    const d = rows[0].mxp - rows[1].mxp;
    return { pos: 1, text: d > 0 ? ['Sacas ', h('b', null, d + ' XP'), ' a ' + rows[1].username] : ['Empatado con ' + rows[1].username] };
  }
  return { pos: i + 1, text: ['A ', h('b', null, (rows[i - 1].mxp - rows[i].mxp) + ' XP'), ' de ' + rows[i - 1].username] };
}

function missionRow(m) {
  const a = areaById(m.area_id);
  const t = dk();
  const exp = m.kind === 'diaria' ? 'Todos los días' : m.kind === 'semanal' ? 'Cada semana' : 'Cada mes';
  const isChallenge = m.kind === 'reto' || (m.target_days || 1) > 1;
  const target = isChallenge ? (m.pledge ? (m.target_days || 30) : daysInMonth(t)) : 1;
  const pDays = Array.isArray(m.progress_days) ? (m.pledge ? m.progress_days : m.progress_days.filter(d => d >= monthStart(t))) : [];
  const todayDone = isChallenge && pDays.includes(t);
  const donePeriod = missionDoneInPeriod(m, t);
  const checked = isChallenge ? todayDone : donePeriod;
  const cnt = pDays.length;
  const accentC = m.pledge ? 'var(--down)' : color(a ? a.color : 0);
  const onCheck = ev => { haptic('tap'); return act('m' + m.id, async () => {
    const r = await api.completeMission(m.id);
    if (r && r.xp > 0) popXp(ev, r.xp);
    markJust('m' + m.id);
    return r;
  }, {
    ok: r => {
      if (isChallenge && r && !r.done) return r.today ? `Día ${r.days} de ${r.target} marcado` : `Día de hoy desmarcado (${r.days}/${r.target})`;
      if (isChallenge && r && r.done) return `+${r.xp} XP · ¡Reto de ${r.target} días completado!`;
      if (r && !r.done) return 'Misión desmarcada';
      return '+' + (r ? r.xp : m.xp) + ' XP · ' + (m.pledge ? 'compromiso cumplido' : 'misión cumplida');
    },
    undo: r => r && r.done ? { label: 'Deshacer', run: () => act('um' + m.id, () => api.uncompleteMission(m.id), { ok: 'Misión desmarcada' }).catch(() => {}) } : null
  }).catch(() => {}); };

  return h('div', { class: 'row' + (m.pledge ? ' pledge' : '') + (donePeriod ? ' done' : '') },
    checkBtn(checked, 'm' + m.id, { '--c': accentC }, { 'aria-label': (isChallenge ? (todayDone ? 'Desmarcar hoy en ' : 'Marcar hoy en ') : (donePeriod ? 'Desmarcar ' : 'Completar ')) + m.title, disabled: ui.busy['m' + m.id], onclick: onCheck }),
    h('div', { class: 'row-body' },
      h('div', { class: 'row-title' }, m.title),
      m.detail ? h('div', { class: 'mission-detail' }, m.detail) : null,
      isChallenge ? h('div', { class: 'reto-prog' },
        bar(cnt / target * 100, accentC, 'ret' + m.id),
        h('span', { class: 'num' }, cnt + '/' + target + ' días' + (todayDone ? ' · Hoy ✓' : ''))) : null,
      h('div', { class: 'row-meta' }, m.pledge ? h('span', { class: 'pledge-tag' }, 'Compromiso · −1% si falla') : null, h('span', { class: 'kind ' + m.kind }, KIND[m.kind]), a ? h('span', null, a.name) : null, m.category ? h('span', { class: 'cat-pill' }, m.category) : null, h('span', { class: 'expires' }, exp))),
    h('div', { style: 'display:flex;flex-direction:column;align-items:flex-end;gap:2px' },
      h('span', { class: 'row-xp' }, '+' + m.xp),
      m.pledge ? null : h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Descartar ' + m.title, onclick: () => act('d' + m.id, () => api.discardMission(m.id)).catch(() => {}) }, icon('cerrar'))));
}

function viewMisiones() {
  const t = dk();
  const genArea = ui.misArea !== 'all' ? areaById(ui.misArea) : S.areas[0];
  const areaCats = ui.misArea !== 'all' && genArea && Array.isArray(genArea.categories) ? genArea.categories : [];
  if (ui.misCat !== 'all' && ui.misCat !== '__none__' && !areaCats.includes(ui.misCat)) ui.misCat = 'all';
  const filteredArea = ui.misArea !== 'all' ? genArea : null;
  const active = S.missions.filter(m => {
    if (m.status !== 'activa' || !areaById(m.area_id)) return false;
    if (filteredArea && m.area_id !== filteredArea.id) return false;
    if (ui.misCat === '__none__') return !m.category;
    if (ui.misCat !== 'all') return m.category === ui.misCat;
    return true;
  });
  const done = S.missions.filter(m => m.status === 'hecha' && (!filteredArea || m.area_id === filteredArea.id)).slice(0, 12);
  const selectedCat = ui.misCat !== 'all' && ui.misCat !== '__none__' ? ui.misCat : '';
  const out = [];
  if (filteredArea) {
    const x = axp(filteredArea.id), li = levelInfo(x.xp, 25);
    out.push(h('section', { class: 'card area-detail-hero', vars: { '--c': color(filteredArea.color) } },
      h('div', { class: 'sec-head', style: 'padding:0' },
        h('button', { type: 'button', class: 'back-btn', onclick: () => navBack('ambitos') }, '← Habilidades'),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Editar ' + filteredArea.name, onclick: () => openSheet({ type: 'area', area: filteredArea }) }, icon('editar'))),
      h('div', { class: 'card-head' },
        aico(filteredArea, true),
        h('div', { style: 'flex:1;min-width:0' },
          h('h1', { class: 'area-detail-title' }, filteredArea.name),
          h('div', { class: 'small faint num' }, li.cur + ' / ' + li.span + ' XP · +' + x.xp7 + ' esta sem.')),
        h('span', { class: 'lv' }, 'Nv ' + li.level)),
      bar(li.pct, color(filteredArea.color), 'adet' + filteredArea.id),
      filteredArea.goal ? h('div', { class: 'small' }, h('span', { class: 'faint' }, 'Objetivo: '), filteredArea.goal) : null));
  } else {
    out.push(
      h('button', { type: 'button', class: 'back-btn', onclick: () => navBack('ambitos') }, '← Habilidades'),
      h('div', null,
        h('h1', { class: 'page-title' }, 'Misiones'),
        h('p', { class: 'page-sub' }, 'Las diarias se renuevan cada día, las semanales cada lunes y los retos cada mes.')));
    out.push(h('div', { class: 'tags', role: 'group', 'aria-label': 'Filtrar por habilidad' },
      h('button', { type: 'button', 'aria-pressed': ui.misArea === 'all' ? 'true' : 'false', onclick: () => { ui.misArea = 'all'; ui.misCat = 'all'; render(); } }, 'Todas'),
      S.areas.map(a => h('button', { type: 'button', 'aria-pressed': ui.misArea === a.id ? 'true' : 'false', onclick: () => { ui.misArea = a.id; ui.misCat = 'all'; render(); } }, h('span', { class: 'dot-c', vars: { '--c': color(a.color) } }), a.name))));
  }
  if (areaCats.length) {
    out.push(h('div', { class: 'tags', role: 'group', 'aria-label': 'Filtrar por categoría' },
      h('button', { type: 'button', 'aria-pressed': ui.misCat === 'all' ? 'true' : 'false', onclick: () => { ui.misCat = 'all'; render(); } }, 'Todas las categorías'),
      h('button', { type: 'button', 'aria-pressed': ui.misCat === '__none__' ? 'true' : 'false', onclick: () => { ui.misCat = '__none__'; render(); } }, 'General'),
      areaCats.map(c => h('button', { type: 'button', 'aria-pressed': ui.misCat === c ? 'true' : 'false', onclick: () => { ui.misCat = c; render(); } }, c))));
  }
  if (genArea) out.push(h('div', { class: 'card' },
    h('div', { class: 'card-head' }, aico(genArea), h('div', { style: 'flex:1;min-width:0' }, h('div', { class: 'card-name' }, genArea.name + (selectedCat ? ' · ' + selectedCat : '')), h('div', { class: 'small faint' }, selectedCat ? 'Una diaria, una semanal y un reto para «' + selectedCat + '».' : 'Una diaria, una semanal y un reto adaptados a tu objetivo.'))),
    h('div', { class: 'actions' },
      btn('Generar con IA', () => act('gen', async () => { await api.ia('misiones', { area_id: genArea.id, category: selectedCat }); toast('3 misiones nuevas en ' + genArea.name + (selectedCat ? ' · ' + selectedCat : '')); }).catch(() => {}), { busy: ui.busy.gen, ico: 'chispa' }),
      btn('A mano', () => openSheet({ type: 'mission', area: genArea.id, category: selectedCat }), { cls: 'ghost' }))));
  const pledges = active.filter(m => m.pledge).sort((a, b) => Number(missionDoneInPeriod(a, t)) - Number(missionDoneInPeriod(b, t)));
  const normal = active.filter(m => !m.pledge);
  let any = false;
  if (pledges.length) {
    any = true;
    out.push(h('section', { class: 'sec' }, secHead('Compromisos', h('span', { class: 'mono-label down' }, pledges.length + ' · −1% si falla')), h('div', { class: 'list' }, pledges.map(missionRow))));
  }
  const groups = [['diaria', 'Diarias'], ['semanal', 'Semanales'], ['mensual', 'Mensuales'], ['reto', 'Retos de mes']];
  for (const [kind, title] of groups) {
    const list = normal.filter(m => m.kind === kind).sort((a, b) => Number(missionDoneInPeriod(a, t)) - Number(missionDoneInPeriod(b, t)));
    if (!list.length) continue;
    any = true;
    out.push(h('section', { class: 'sec' }, secHead(title, h('span', { class: 'mono-label' }, list.length)), h('div', { class: 'list' }, list.map(missionRow))));
  }
  if (!any) out.push(emptyBox('No hay misiones activas', S.areas.length ? 'Genera unas cuantas con IA o crea una a mano.' : 'Crea primero una habilidad.'));
  if (done.length) out.push(h('details', null, h('summary', null, 'Cumplidas recientemente (' + done.length + ')'),
    h('div', { class: 'list' }, done.map(m => {
      const a = areaById(m.area_id);
      return h('div', { class: 'row done' },
        h('button', { class: 'check on', type: 'button', vars: { '--c': color(a ? a.color : 0) }, 'aria-pressed': 'true', 'aria-label': 'Desmarcar ' + m.title, disabled: ui.busy['um' + m.id], onclick: () => act('um' + m.id, () => api.uncompleteMission(m.id), { ok: 'Misión desmarcada' }).catch(() => {}) },
          s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: P.check }))),
        h('div', { class: 'row-body' }, h('div', { class: 'row-title' }, m.title), h('div', { class: 'row-meta' }, h('span', { class: 'kind ' + m.kind }, KIND[m.kind]), m.category ? h('span', { class: 'cat-pill' }, m.category) : null, m.done_at ? dateLabel(dk(new Date(m.done_at))) : '')),
        h('span', { class: 'row-xp' }, '+' + m.xp));
    }))));
  if (filteredArea) {
    const areaHabits = S.habits.filter(hb => hb.area_id === filteredArea.id);
    out.push(h('section', { class: 'sec' },
      secHead('Retos', areaHabits.length ? h('span', { class: 'mono-label' }, areaHabits.length) : null),
      h('div', { class: 'card' },
        areaHabits.length
          ? h('div', { class: 'habit-list' }, areaHabits.map(hb => {
              const u = retoUnit(hb), target = retoTarget(hb);
              const cnt = u ? retoCount(hb, t) : habitWeekCount(hb.id, t);
              const uLbl = u === 'day' ? 'hoy' : u === 'month' ? 'mes' : 'sem.';
              const activeDays = (hb.days && hb.days !== 127) ? [0, 1, 2, 3, 4, 5, 6].filter(i => (hb.days >> i) & 1).length : 7;
              const prog = u ? ` · ${cnt}/${target} ${uLbl}` : (cnt ? ` · ${cnt}/${activeDays} sem.` : '');
              return h('div', { class: 'habit-line' },
                h('span', null, hb.title, h('span', { class: 'faint num' }, '  +' + hb.xp + ' · ' + habitLabel(hb) + prog)),
                h('button', { type: 'button', onclick: () => openSheet({ type: 'habit', habit: hb }) }, 'Editar'));
            }))
          : h('p', { class: 'small muted' }, 'Sin retos en esta habilidad todavía.'),
        h('div', { class: 'actions' },
          btn('Reto', () => openSheet({ type: 'habit', area: filteredArea.id }), { cls: 'sm line', ico: 'mas' }),
          btn('Sugerir con IA', () => act('sug' + filteredArea.id, () => api.ia('habitos', { area_id: filteredArea.id }), { reload: false }).then(r => r && openSheet({ type: 'suggest', area: filteredArea.id, list: r.habits, added: [] })).catch(() => {}), { cls: 'sm ghost', ico: 'chispa', busy: ui.busy['sug' + filteredArea.id] })))));
  }
  return out;
}

function viewLiga() {
  const out = [];
  if (!S.leagues.length) {
    const name = h('input', { type: 'text', id: 'lg-name', maxlength: 30, placeholder: 'Ej.: Los de siempre' });
    const code = h('input', { type: 'text', id: 'lg-code', maxlength: 8, placeholder: 'A1B2C3', autocapitalize: 'characters', style: 'font-family:var(--f-mono);letter-spacing:.12em' });
    out.push(h('div', null, h('h1', { class: 'page-title' }, 'Liga'), h('p', { class: 'page-sub' }, 'Cada mes gana quien más XP suma. El último gira la ruleta del castigo el día 1. Hasta 8 personas por liga.')));
    out.push(h('div', { class: 'card lp-feat', style: 'padding:16px' },
      h('div', { class: 'lp-liga' },
        h('div', { class: 'lp-liga-rows', 'aria-hidden': 'true' },
          h('div', null, h('b', null, '1º'), h('span', null, 'Tú'), h('i', { class: 'up' }, '1.420 XP')),
          h('div', null, h('b', null, '2º'), h('span', null, 'Carlos'), h('i', null, '1.290 XP')),
          h('div', { class: 'lp-last' }, h('b', null, '3º'), h('span', null, 'Marta'), h('i', { class: 'down' }, 'Ruleta'))),
        h('div', { class: 'lp-wheel', 'aria-hidden': 'true' })),
      h('p', { class: 'small muted' }, 'Crea tu liga en 5 segundos y manda el enlace por WhatsApp: quien quede último a fin de mes gira la ruleta.')));
    out.push(h('form', { class: 'card', onsubmit: e => { e.preventDefault(); const v = name.value.trim(); if (v.length < 2) return toast('Ponle un nombre de al menos 2 letras'); act('lg', async () => { const l = await api.createLeague(v); S.leagueId = l.id; store.set('p3678_league', l.id); }, { league: true }).catch(() => {}); } },
      h('div', { class: 'card-name' }, 'Crear una liga'), field('Nombre', name, 'lg-name'), btn('Crear liga', null, { type: 'submit', busy: ui.busy.lg })));
    out.push(h('form', { class: 'card', onsubmit: e => { e.preventDefault(); joinByCode(code.value); } },
      h('div', { class: 'card-name' }, 'Unirme con un código'), field('Código de invitación', code, 'lg-code'), btn('Unirme', null, { type: 'submit', cls: 'ghost', busy: ui.busy.join })));
    return out;
  }
  const lg = S.leagues.find(l => l.id === S.leagueId) || S.leagues[0];
  out.push(h('div', null, h('h1', { class: 'page-title' }, lg.name), h('p', { class: 'page-sub' }, 'Clasificación de ' + monthName(monthOf(dk())) + ' por XP del mes · máx. ' + 2 * DAY_GOAL + ' XP por día')));
  out.push(h('div', { class: 'tags', role: 'group', 'aria-label': 'Tus ligas' },
    S.leagues.map(l => h('button', { type: 'button', 'aria-pressed': l.id === S.leagueId ? 'true' : 'false', onclick: () => { S.leagueId = l.id; store.set('p3678_league', l.id); S.league = null; render(); quiet(loadLeague().then(render)); } }, l.name)),
    h('button', { type: 'button', onclick: () => openSheet({ type: 'league-add' }) }, icon('mas', ''), 'Otra liga')));
  if (!S.league || S.league.id !== lg.id) { out.push(h('div', { class: 'sk', style: 'height:300px;border-radius:22px' })); return out; }
  const rows = standings();
  const g = gapLine(rows);
  const top = Math.max(1, ...rows.map(r => r.mxp));
  const posEl = h('span');
  countUp(posEl, 'pos' + lg.id, g.pos, v => Math.round(v), g.pos);
  const jPos = justAnim('pos' + lg.id, 600);
  const metTodayCnt = rows.filter(r => r.todayMet).length;
  const link = location.origin + location.pathname + '?liga=' + lg.code;
  out.push(h('section', { class: 'board', 'aria-label': 'Clasificación del mes' },
    h('div', { class: 'board-head' }, h('span', { class: 'board-pos' + (jPos ? ' just' : ''), vars: jPos }, posEl, h('sup', null, 'º')),
      h('div', { class: 'board-gap' }, g.text, h('span', { class: 'faint' }, 'QUEDAN ' + daysLeftInMonth() + ' DÍAS · ' + metTodayCnt + '/' + rows.length + ' CUMPLIDOS HOY'))),
    h('div', { class: 'lanes' }, rows.map((r, i) => h('button', { type: 'button', class: 'lane' + (r.isMe ? ' me' : ''), 'data-flip': lg.id + ':' + r.user_id, vars: { '--pc': color(r.color) }, 'aria-label': 'Ver ficha de ' + r.username, onclick: () => openSheet({ type: 'rival', user: r.user_id }) },
      h('span', { class: 'p' }, i + 1),
      h('span', { class: 'n' }, avatar(r.username, r.color), h('span', null, r.isMe ? r.username + ' (tú)' : r.username), r.isMe ? proBadge() : null, rows.length >= 2 && i === rows.length - 1 ? h('span', { class: 'pledge-tag' }, 'Ruleta') : null),
      h('span', { class: 'x' }, r.mxp),
      h('div', { class: 'b' }, bar(r.mxp / top * 100, color(r.color), 'lane' + r.user_id),
        h('div', { class: 'meta' }, h('span', { class: r.idx >= 1 ? 'up' : 'down' }, 'Índice ' + pct(r.idx) + '%'), h('span', null, 'Racha ' + r.streak), h('span', null, r.todayMet ? 'Hoy cumplido' : 'Hoy pendiente')))))),
    nudgeBar(lg.id, rows),
    rows.length < 8 ? h('button', { type: 'button', class: 'next-step', style: 'margin-top:8px', onclick: () => { if (navigator.share) navigator.share({ title: '3678%', text: 'Únete a mi liga «' + lg.name + '» en 3678%', url: link }).catch(() => copyText(link)); else copyText(link); } }, icon('compartir'), h('span', null, 'Invitar amigos (', h('b', null, rows.length + '/8'), ') · Código ', h('b', { class: 'num' }, lg.code)), h('em', null, 'Invitar →')) : null));

  // Actividad
  const names = Object.fromEntries(S.league.board.map(b => [b.user_id, b]));
  const feed = S.league.feed;
  out.push(h('section', { class: 'sec feed' }, secHead('Actividad de la semana'),
    feed.length ? h('div', { class: 'list' }, feed.slice(0, 20).map(f => {
      const p = names[f.user_id] || { username: '—', color: 0 };
      const mine = f.user_id === api.userId();
      const what = f.kind === 'registro' ? 'Registro en ' + f.area_name : f.title;
      return h('div', { class: 'row' }, avatar(p.username, p.color),
        h('div', { class: 'row-body' }, h('div', { class: 'row-title' }, h('span', null, p.username), h('span', { class: 'faint', style: 'font-weight:500' }, ' · ' + what)),
          h('div', { class: 'row-meta' }, h('span', { class: 'kind' }, KIND[f.kind]), h('span', null, f.area_name), h('span', null, dateLabel(dk(new Date(f.created_at))) + ', ' + timeLabel(f.created_at)), h('span', { class: 'up', style: 'font-family:var(--f-mono);font-weight:600' }, '+' + f.xp))),
        mine ? (f.kudos ? h('span', { class: 'kudo', title: 'Ánimos recibidos' }, icon('pulgar'), f.kudos) : null)
          : h('button', { class: 'kudo', type: 'button', 'aria-pressed': f.mine ? 'true' : 'false', 'aria-label': 'Dar ánimo a ' + p.username, onclick: () => { haptic('tap'); act('k' + f.id, () => api.kudos(f.id), { reload: false, league: true }).catch(() => {}); } }, icon('pulgar'), f.kudos || ''));
    })) : emptyBox('Sin actividad esta semana', 'Lo que marquéis aparecerá aquí. De los registros libres solo se ve la habilidad, no el texto.')));

  // Mes pasado y ruleta
  const pm = prevMonth(monthOf(dk()));
  const eligible = rows.filter(r => dk(new Date(r.joined_at)) < monthOf(dk()) + '-01');
  const prevSorted = [...eligible].sort((a, b) => b.pxp - a.pxp);
  const pun = S.league.punishments;
  const spin = S.league.spin;
  const sec = h('section', { class: 'sec' }, secHead('Ruleta de ' + monthName(pm)));
  if (eligible.length >= 2) {
    const winner = prevSorted[0];
    sec.append(h('div', { class: 'card' },
      h('div', { class: 'small faint' }, 'Ganó ' + monthName(pm)),
      h('div', { class: 'card-head' }, avatar(winner.username, winner.color), h('span', { class: 'card-name', style: 'flex:1' }, winner.username), h('span', { class: 'row-xp' }, winner.pxp + ' XP')),
      wheel(pun, spin),
      spin ? h('div', { class: 'notice info', role: 'status' }, h('b', null, (names[spin.loser] || { username: '—' }).username), ' quedó último. Castigo: ', h('b', null, spin.result)) : null,
      spin ? btn('Compartir resultado', () => shareCard('ruleta', { league: lg.name, month: monthName(pm), winner: winner.username, winnerXp: winner.pxp, loser: (names[spin.loser] || { username: '—' }).username, result: spin.result, items: pun.map(p => p.text) }), { cls: 'ghost block', ico: 'compartir' })
        : btn('Girar la ruleta', () => doSpin(), { busy: ui.busy.spin, disabled: !pun.length, ico: 'diana' })));
  } else {
    sec.append(h('p', { class: 'small muted', style: 'padding:0 2px' }, 'El día 1 de cada mes se cierra la clasificación y quien quedó último gira esta ruleta. Hace falta que la liga haya jugado el mes entero con al menos 2 personas.'));
  }
  const pin = h('input', { type: 'text', id: 'pun-new', maxlength: 80, placeholder: 'Añadir castigo' });
  sec.append(h('div', { class: 'list' },
    pun.map(p => h('div', { class: 'row', style: 'min-height:48px' }, h('div', { class: 'row-body' }, h('div', { class: 'row-title', style: 'font-weight:500' }, p.text)),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Quitar ' + p.text, onclick: () => act('p' + p.id, () => api.removePunishment(p.id), { reload: false, league: true }).catch(() => {}) }, icon('cerrar')))),
    h('form', { class: 'row', onsubmit: e => { e.preventDefault(); const v = pin.value.trim(); if (v.length < 2) return; act('padd', () => api.addPunishment(S.leagueId, v), { reload: false, league: true }).catch(() => {}); } },
      h('label', { for: 'pun-new', style: 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)' }, 'Nuevo castigo'),
      pin, btn('Añadir', null, { type: 'submit', cls: 'sm ghost', busy: ui.busy.padd }))));
  out.push(sec);

  // Invitar
  out.push(h('section', { class: 'sec' }, secHead('Invitar'),
    h('div', { class: 'card' },
      h('div', { class: 'small faint' }, 'Código de la liga'),
      h('div', { class: 'code num' }, lg.code),
      h('div', { class: 'actions' },
        btn('Copiar enlace', () => copyText(link), { cls: 'ghost sm', ico: 'copiar' }),
        navigator.share ? btn('Compartir', () => navigator.share({ title: '3678%', text: 'Únete a mi liga «' + lg.name + '» en 3678%', url: link }).catch(() => {}), { cls: 'ghost sm', ico: 'compartir' }) : null)),
    h('button', { class: 'link', type: 'button', style: 'color:var(--down);align-self:flex-start', onclick: () => openSheet({ type: 'confirm', title: 'Salir de ' + lg.name, text: 'Dejarás de aparecer en la clasificación. Tu XP no se pierde. Si eres la última persona, la liga se borra.', ok: 'Salir de la liga', danger: true, run: () => act('leave', async () => { await api.leaveLeague(lg.id); S.league = null; }) }) }, 'Salir de la liga')));
  return out;
}

// «Dar un toque»: uno al día por rival que aún no ha cumplido hoy
function nudgeBar(lid, rows) {
  const pending = rows.filter(r => !r.isMe && !r.todayMet);
  if (!pending.length) return null;
  const sent = (S.league && S.league.nudged) || [];
  return h('div', { class: 'nudges' },
    h('span', { class: 'mono-label' }, 'Sin cumplir hoy'),
    h('div', { class: 'nudge-list' }, pending.map(r => {
      const done = sent.includes(r.user_id), key = 'nudge' + r.user_id;
      return h('button', { type: 'button', class: 'nudge-btn' + (done ? ' sent' : ''), vars: { '--pc': color(r.color) }, disabled: done || ui.busy[key], 'aria-busy': ui.busy[key] ? 'true' : null, onclick: () => sendNudge(lid, r) },
        ui.busy[key] ? h('span', { class: 'spin', 'aria-hidden': 'true' }) : icon(done ? 'check' : 'pulgar'),
        done ? 'Toque enviado a ' : 'Dar un toque a ', h('b', null, r.username));
    })));
}
function sendNudge(lid, r) {
  haptic('tap');
  const mark = () => { if (S.league && S.league.id === lid && !(S.league.nudged || []).includes(r.user_id)) S.league.nudged = [...(S.league.nudged || []), r.user_id]; };
  act('nudge' + r.user_id, async () => { await api.nudge(lid, r.user_id); mark(); }, { reload: false, ok: 'Toque enviado a ' + r.username })
    .catch(e => { if (e && e.message === ERR.nudge_hoy) { mark(); render(); } });
}

function wheel(items, spin) {
  const n = Math.max(items.length, 1), R = 100, c = 110;
  const g = s('g', { class: 'wheel', id: 'wheel' });
  items.forEach((p, i) => {
    const a0 = (i / n) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const d = n === 1 ? `M${c} ${c - R}A${R} ${R} 0 1 1 ${c - 0.01} ${c - R}Z` : `M${c} ${c}L${c + R * Math.cos(a0)} ${c + R * Math.sin(a0)}A${R} ${R} 0 ${large} 1 ${c + R * Math.cos(a1)} ${c + R * Math.sin(a1)}Z`;
    g.append(s('path', { d, fill: color(i), stroke: 'var(--s1)', 'stroke-width': 2 }));
    const am = (a0 + a1) / 2;
    const tx = c + R * 0.58 * Math.cos(am), ty = c + R * 0.58 * Math.sin(am);
    const label = p.text.length > 16 ? p.text.slice(0, 15) + '…' : p.text;
    const deg = am * 180 / Math.PI;
    g.append(s('text', { x: tx, y: ty, 'text-anchor': 'middle', 'dominant-baseline': 'middle', transform: `rotate(${deg > 90 && deg < 270 ? deg + 180 : deg} ${tx} ${ty})` }, label));
  });
  g.append(s('circle', { cx: c, cy: c, r: 14, fill: 'var(--t1)' }));
  const svg = s('svg', { viewBox: '0 0 220 220', role: 'img', 'aria-label': 'Ruleta con ' + items.length + ' castigos' }, g);
  if (spin) {
    const i = Math.max(0, items.findIndex(p => p.text === spin.result));
    g.style.transition = 'none';
    g.style.transform = `rotate(${-((i + 0.5) / n) * 360}deg)`;
  }
  return h('div', { class: 'wheel-wrap' }, h('span', { class: 'wheel-pin', 'aria-hidden': 'true' }), svg);
}
async function doSpin() {
  const lid = S.leagueId;
  try {
    const sp = await act('spin', () => api.spin(lid), { reload: false });
    if (!S.league || S.league.id !== lid) return;
    const items = S.league.punishments || [];
    if (!items.length) { S.league.spin = sp; render(); toast('Castigo: ' + sp.result); return; }
    const g = document.getElementById('wheel');
    S.league.spin = null; render();
    const g2 = document.getElementById('wheel');
    const i = Math.max(0, items.findIndex(p => p.text === sp.result));
    const target = 360 * 6 - ((i + 0.5) / items.length) * 360;
    if (g2) { g2.getBoundingClientRect(); g2.style.transform = `rotate(${target}deg)`; haptic('tap'); }
    setTimeout(() => {
      if (!S.league || S.league.id !== lid) return;
      S.league.spin = sp;
      if (ui.tab === 'liga') render();
      haptic('warn');
      toast('Castigo: ' + sp.result);
    }, g || g2 ? 4300 : 0);
  } catch { /* ya avisado */ }
}

function radarCard() {
  const areas = S.areas, n = areas.length;
  if (n < 3) return null;
  const cx = 220, cy = 200, R = 98;
  const cont = xp => { const i = levelInfo(xp, 25); return i.level - 1 + i.cur / i.span; };
  const infos = areas.map(a => { const x = axp(a.id); return { a, x, li: levelInfo(x.xp, 25), val: cont(x.xp), prev: cont(x.xp - x.xp7) }; });
  const max = Math.max(3, Math.ceil(Math.max(...infos.map(o => o.val))) + 1);
  const pt = (i, r) => { const ang = -Math.PI / 2 + 2 * Math.PI * i / n; return [cx + r * Math.cos(ang), cy + r * Math.sin(ang), Math.cos(ang), Math.sin(ang)]; };
  const poly = vals => vals.map((v, i) => pt(i, Math.max(0.14, v) / max * R).slice(0, 2).map(x => x.toFixed(1)).join(',')).join(' ');
  const svg = s('svg', { class: 'radar', viewBox: '0 0 440 390', role: 'img', 'aria-label': 'Radar de niveles: ' + infos.map(o => o.a.name + ' nivel ' + o.li.level).join(', ') });

  // Degradados y resplandor neón
  svg.append(s('defs', null,
    s('radialGradient', { id: 'radar-fill', cx: '50%', cy: '50%', r: '55%' },
      s('stop', { offset: '0%', 'stop-color': '#5CE1FF', 'stop-opacity': '.52' }),
      s('stop', { offset: '65%', 'stop-color': '#3A5BFF', 'stop-opacity': '.28' }),
      s('stop', { offset: '100%', 'stop-color': '#2B38E8', 'stop-opacity': '.14' })),
    s('linearGradient', { id: 'radar-stroke', x1: '0%', y1: '0%', x2: '100%', y2: '100%' },
      s('stop', { offset: '0%', 'stop-color': '#7CE8FF' }),
      s('stop', { offset: '55%', 'stop-color': '#5E7BFF' }),
      s('stop', { offset: '100%', 'stop-color': '#B48BFF' })),
    s('filter', { id: 'radar-glow', x: '-30%', y: '-30%', width: '160%', height: '160%' },
      s('feGaussianBlur', { stdDeviation: '4.5', result: 'b' }),
      s('feMerge', null, s('feMergeNode', { in: 'b' }), s('feMergeNode', { in: 'SourceGraphic' })))));

  // Anillos concéntricos alternados
  for (let r = max; r >= 1; r--) {
    const pts = areas.map((_, i) => pt(i, r / max * R).slice(0, 2).map(x => x.toFixed(1)).join(',')).join(' ');
    if (r % 2 === 0) svg.append(s('polygon', { class: 'ring-bg', points: pts }));
    svg.append(s('polygon', { class: 'grid', points: pts }));
    if (r === max || max <= 4 || r % Math.ceil(max / 3) === 0) svg.append(s('text', { class: 'tick', x: cx + 6, y: cy - r / max * R - 4 }, 'Nv ' + (r + 1)));
  }
  // Radios y marcas exteriores
  areas.forEach((_, i) => {
    const e = pt(i, R);
    svg.append(s('line', { class: 'spoke', x1: cx, y1: cy, x2: e[0].toFixed(1), y2: e[1].toFixed(1) }));
    svg.append(s('circle', { cx: e[0].toFixed(1), cy: e[1].toFixed(1), r: 2, fill: 'rgba(180,205,255,.35)' }));
  });
  // Polígonos: hace 7 días + actual con resplandor
  svg.append(s('polygon', { class: 'prev', points: poly(infos.map(o => o.prev)) }));
  if (ui.shownTab !== 'ambitos') markJust('radar');
  const jr = justAnim('radar', 450);
  svg.append(s('polygon', { class: 'now' + (jr ? ' in' : ''), style: jr ? '--just-delay:' + jr['--just-delay'] : null, points: poly(infos.map(o => o.val)) }));

  const readout = h('div', { class: 'radar-readout', 'aria-live': 'polite' });
  const showInfo = o => {
    readout.replaceChildren(
      h('span', { style: 'display:inline-flex;align-items:center;gap:8px' }, h('span', { class: 'dot-c', vars: { '--c': color(o.a.color) } }), h('b', null, o.a.name), h('span', null, 'Nv ' + o.li.level)),
      h('span', null, nf0.format(o.x.xp) + ' XP · ', h('span', { class: o.x.xp7 ? 'up' : '' }, '+' + o.x.xp7 + ' esta sem.')));
  };
  showInfo([...infos].sort((a, b) => b.x.xp - a.x.xp)[0]);

  // Nodos luminosos por ámbito y etiquetas con nivel
  infos.forEach((o, i) => {
    const p = pt(i, Math.max(0.14, o.val) / max * R);
    const c = color(o.a.color);
    const node = s('g', { class: 'node', tabindex: 0, role: 'button', 'aria-label': `${o.a.name}, nivel ${o.li.level}, ${o.x.xp} XP. Abrir misiones` },
      s('circle', { class: 'node-ring', cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: 10, fill: c, 'fill-opacity': '.28' }),
      s('circle', { cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: 5.2, fill: c, stroke: '#FFFFFF', 'stroke-width': 1.8 }));
    node.addEventListener('click', () => openAreaMissions(o.a.id, node));
    node.addEventListener('mouseenter', () => showInfo(o));
    node.addEventListener('focus', () => showInfo(o));
    node.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openAreaMissions(o.a.id, node); } });
    svg.append(node);

    const l = pt(i, R + 24);
    const anchor = l[2] > 0.25 ? 'start' : l[2] < -0.25 ? 'end' : 'middle';
    const dy = l[3] > 0.3 ? 10 : l[3] < -0.3 ? -12 : -2;
    const name = o.a.name.length > 13 ? o.a.name.slice(0, 12) + '…' : o.a.name;
    const lbl = s('text', { class: 'lbl', x: l[0].toFixed(1), y: (l[1] + dy).toFixed(1), 'text-anchor': anchor, style: 'cursor:pointer' }, name);
    const sub = s('text', { class: 'lbl-sub', x: l[0].toFixed(1), y: (l[1] + dy + 14).toFixed(1), 'text-anchor': anchor, style: 'cursor:pointer' }, 'Nv ' + o.li.level + (o.x.xp7 ? ' · +' + o.x.xp7 : ''));
    lbl.addEventListener('mouseenter', () => showInfo(o));
    sub.addEventListener('mouseenter', () => showInfo(o));
    lbl.addEventListener('click', () => openAreaMissions(o.a.id, node));
    sub.addEventListener('click', () => openAreaMissions(o.a.id, node));
    svg.append(lbl, sub);
  });

  return h('section', { class: 'card radar-card' },
    h('div', { class: 'card-head' },
      h('span', { class: 'card-name', style: 'flex:1' }, 'Tu equilibrio'),
      h('div', { class: 'radar-legend' },
        h('span', null, h('i'), 'Hoy'),
        h('span', null, h('i', { class: 'prev-k' }), 'Hace 7 d'))),
    svg,
    readout);
}

function viewAmbitos() {
  const out = [h('div', { class: 'sec-head', style: 'align-items:flex-end' }, h('h1', { class: 'page-title' }, 'Habilidades'), btn('Añadir', () => openSheet({ type: 'area' }), { cls: 'sm', ico: 'mas' }))];
  if (!S.areas.length) { out.push(emptyBox('Sin habilidades', 'Cada habilidad tiene su nivel, su objetivo y sus retos.')); return out; }
  if (S.areas.length >= 3) {
    out.push(radarCard());
    const ranked = [...S.areas].map(a => ({ a, x: axp(a.id) })).sort((u, v) => v.x.xp7 - u.x.xp7 || v.x.xp - u.x.xp);
    const topA = ranked[0], lowA = ranked[ranked.length - 1];
    if (topA && lowA && topA.a.id !== lowA.a.id) {
      out.push(h('section', { class: 'card' },
        h('div', { class: 'card-head' }, h('span', { class: 'card-name', style: 'flex:1' }, 'Balance de la semana'), h('span', { class: 'mono-label' }, '7 días')),
        h('div', { class: 'stats' },
          h('div', { class: 'stat' }, h('b', { class: 'up' }, '+' + topA.x.xp7), h('span', { class: 'mono-label' }, 'Fuerte: ' + topA.a.name)),
          h('div', { class: 'stat' }, h('b', { class: lowA.x.xp7 === 0 ? 'down' : '' }, '+' + lowA.x.xp7), h('span', { class: 'mono-label' }, 'A reforzar: ' + lowA.a.name))),
        btn('Reforzar ' + lowA.a.name, () => openAreaMissions(lowA.a.id), { cls: 'sm ghost block', ico: 'diana' })));
    }
    out.push(h('p', { class: 'small faint', style: 'text-align:center;padding:0 8px' }, 'Pulsa cualquier habilidad en el radar para abrir sus misiones, retos y ajustes.'));
    return out;
  }
  const today = dk();
  for (const a of S.areas) {
    const x = axp(a.id), li = levelInfo(x.xp, 25);
    const activeCount = S.missions.filter(m => m.status === 'activa' && m.area_id === a.id).length;
    const cardEl = h('section', {
      class: 'card area-card',
      tabindex: 0,
      onclick: e => { if (e.target.closest('button,a,input,select,textarea')) return; openAreaMissions(a.id, cardEl); },
      onkeydown: e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openAreaMissions(a.id, cardEl); } }
    },
      h('div', { class: 'card-head' }, aico(a, true), h('div', { style: 'flex:1;min-width:0' }, h('div', { class: 'card-name' }, a.name), h('div', { class: 'small faint num' }, li.cur + ' / ' + li.span + ' XP · +' + x.xp7 + ' esta sem.' + (activeCount ? ' · ' + activeCount + (activeCount === 1 ? ' misión' : ' misiones') : ''))), h('span', { class: 'lv' }, 'Nv ' + li.level), h('span', { class: 'area-arr', 'aria-hidden': 'true' }, '›'),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Editar ' + a.name, onclick: () => openSheet({ type: 'area', area: a }) }, icon('editar'))),
      bar(li.pct, color(a.color), 'area' + a.id),
      a.goal ? h('div', { class: 'small' }, h('span', { class: 'faint' }, 'Objetivo: '), a.goal) : null);
    out.push(cardEl);
  }
  out.push(h('p', { class: 'small faint', style: 'text-align:center;padding:0 8px' }, 'Añade al menos 3 habilidades para ver tu árbol de habilidades en radar.'));
  return out;
}

// [nombre, descripción, icono, color, conseguido, progreso mostrado mientras está bloqueado]
const ACHS = [
  ['Primer paso', 'Consigue tus primeros puntos', 'chispa', 0, d => d.total > 0, () => 'Aún sin XP'],
  ['En marcha', 'Racha de 3 días', 'llama', 1, d => d.best >= 3, d => d.best + '/3 días'],
  ['Primera semana', 'Racha de 7 días', 'llama', 3, d => d.best >= 7, d => d.best + '/7 días'],
  ['Imparable', 'Racha de 30 días', 'llama', 5, d => d.best >= 30, d => d.best + '/30 días'],
  ['Club de los 100', 'Racha de 100 días', 'trofeo', 4, d => d.best >= 100, d => d.best + '/100 días'],
  ['Despegue', 'Progreso por encima de +10%', 'sube', 2, d => d.idx >= 1.1, d => pct(d.idx) + '% / +10%'],
  ['Al doble', 'Progreso por encima de +100%', 'sube', 6, d => d.idx >= 2, d => pct(d.idx) + '% / +100%'],
  ['Especialista', 'Nivel 5 en una habilidad', 'diana', 0, d => d.maxArea >= 5, d => 'Nv ' + d.maxArea + '/5'],
  ['Vida en equilibrio', '3 habilidades en nivel 3', 'radar', 7, d => d.areas3 >= 3, d => d.areas3 + '/3 habilidades'],
  ['Cazador de retos', '10 misiones cumplidas', 'bandera', 1, d => d.missions >= 10, d => d.missions + '/10 misiones'],
  ['Día perfecto', '250 XP en un mismo día', 'pesa', 3, d => d.maxDay >= DAY_CAP, d => d.maxDay + '/' + DAY_CAP + ' XP'],
  ['Constancia real', '50 días cumplidos', 'check', 2, d => d.met >= 50, d => d.met + '/50 días']
];
function achData(ser = mySeries()) {
  return {
    total: totalXp(), best: ser.best, idx: ser.idx, met: ser.met, maxDay: Math.max(0, ...Object.values(S.days)),
    maxArea: Math.max(0, ...S.areas.map(a => levelInfo(axp(a.id).xp, 25).level)),
    areas3: S.areas.filter(a => levelInfo(axp(a.id).xp, 25).level >= 3).length,
    missions: S.entries.filter(e => e.kind === 'mision').length + S.missions.filter(m => m.status === 'hecha').length
  };
}
// Avisa de los logros recién conseguidos. La primera vez solo memoriza los que ya tenías.
let achT = 0;
function checkAchievements(delay = 0) {
  if (!S.loaded || !S.me) return;
  const key = 'p3678_achs_' + (api.userId() || 'x');
  const d = achData();
  const have = ACHS.filter(a => a[4](d)).map(a => a[0]);
  const prev = store.get(key, null);
  store.set(key, have);
  if (!prev) return;
  const fresh = have.filter(n => !prev.includes(n));
  if (!fresh.length) return;
  clearTimeout(achT);
  achT = setTimeout(() => {
    haptic('success');
    toast('Logro desbloqueado · ' + fresh.join(' · '), 'good ach-toast');
  }, delay);
}
function simCard(ser) {
  const pro = isPro();
  const rem = Math.max(0, 365 - ser.dayN);
  const curRate = ser.met + ser.miss ? ser.met / (ser.met + ser.miss) : 1;
  const simFor = r => ser.idx * Math.pow(1.01, r * rem) * Math.pow(0.99, (1 - r) * rem);
  const baseProj = simFor(curRate);
  if (!pro) {
    const p90 = simFor(0.9);
    return h('section', { class: 'card' },
      h('div', { class: 'card-head' },
        h('span', { class: 'card-name', style: 'flex:1' }, 'Simulador «¿Y si...?»', h('span', { class: 'pro-badge pro-lock', style: 'margin-left:6px' }, 'PRO')),
        h('span', { class: 'mono-label' }, 'Día 365')),
      h('p', { class: 'small muted' }, 'Si subes al ', h('b', null, '90% de constancia'), ', acabarías el año en ', h('b', { class: 'up num' }, pct(p90) + '%'), ' (vs ', pct(baseProj) + '% actual).'),
      btn('Simular otros escenarios', () => openPro('simulador'), { cls: 'sm ghost block', ico: 'sube' }));
  }
  const opts = [
    ['cur', 'Actual (' + Math.round(curRate * 100) + '%)', curRate],
    ['85', '85%', 0.85],
    ['95', '95%', 0.95],
    ['100', '100%', 1],
  ];
  const selKey = ui.simRate || '95';
  const picked = opts.find(o => o[0] === selKey) || opts[2];
  const targetIdx = simFor(picked[2]);
  const diffPts = Math.round((targetIdx - baseProj) * 100);
  const diffTxt = (diffPts >= 0 ? '+' : '−') + nf0.format(Math.abs(diffPts)) + '%';
  return h('section', { class: 'card' },
    h('div', { class: 'card-head' },
      h('span', { class: 'card-name', style: 'flex:1' }, 'Simulador «¿Y si...?»', proBadge()),
      h('span', { class: 'mono-label' }, rem + ' días restantes')),
    h('div', { class: 'tags', role: 'group', 'aria-label': 'Escenario de constancia' },
      opts.map(([k, lbl]) => h('button', { type: 'button', 'aria-pressed': selKey === k ? 'true' : 'false', onclick: () => { ui.simRate = k; render(); } }, lbl))),
    h('div', { class: 'stats' },
      h('div', { class: 'stat' }, h('b', { class: 'up num' }, pct(targetIdx) + '%'), h('span', { class: 'mono-label' }, 'Proyección día 365')),
      h('div', { class: 'stat' }, h('b', { class: diffPts >= 0 ? 'up num' : 'down num' }, diffTxt), h('span', { class: 'mono-label' }, 'Vs tu ritmo actual'))));
}
function viewProgreso() {
  const ser = mySeries();
  const goal = ser.todayGoal;
  const idealNow = Math.pow(1.01, ser.n);
  const rate = ser.met + ser.miss ? ser.met / (ser.met + ser.miss) : 1;
  const rem = Math.max(0, 365 - ser.dayN);
  const proj = ser.idx * Math.pow(1.01, rate * rem) * Math.pow(0.99, (1 - rate) * rem);
  const out = [];

  // Hero del progreso (tocar abre el detalle por día, semana, mes y año)
  const numEl = h('span');
  countUp(numEl, 'idx', ser.idx, pct);
  const yest = ser.list.length > 1 ? ser.list[ser.list.length - 2] : null;
  out.push(h('section', {
    class: 'hero hero-click',
    tabindex: 0,
    role: 'button',
    'aria-label': 'Tu progreso: pulsa para ver el desglose por día, semana, mes y año',
    onclick: e => { if (e.target.closest('button')) return; openSheet({ type: 'progress' }); },
    onkeydown: e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openSheet({ type: 'progress' }); } }
  },
    h('div', { class: 'hero-top' },
      h('span', { class: 'mono-label' }, 'Tu progreso · día ' + ser.dayN + (ser.dayN <= 365 ? ' de 365' : '')),
      h('button', { type: 'button', class: 'hero-info', onclick: () => openSheet({ type: 'how' }), 'aria-label': 'Cómo funciona el índice' }, 'Meta ' + pct(Math.pow(1.01, 365)) + '%', icon('info'))),
    h('div', { class: 'hero-num num' }, numEl, h('small', null, '%')),
    h('div', { class: 'hero-chips' },
      ser.todayMet ? h('span', { class: 'hc up' }, '▲ +1% hoy')
        : h('button', { type: 'button', class: 'hc go', onclick: () => goTab('hoy'), 'aria-label': 'Faltan ' + Math.max(0, goal - ser.todayXp) + ' XP para sumar el 1% de hoy. Ir a Hoy' }, 'Faltan ', h('b', null, Math.max(0, goal - ser.todayXp)), ' XP', h('span', { class: 'hc-arr', 'aria-hidden': 'true' }, '→')),
      ser.todayMet ? null : h('span', { class: 'hc' }, icon('reloj'), 'Cierra en ', h('b', { id: 'countdown' }, hm(minutesToMidnight()))),
      streakRisk(ser) ? h('span', { class: 'hc down' }, icon('llama'), 'Racha de ' + ser.streak + ' en riesgo') : null,
      yest && yest.st === 'miss' ? h('span', { class: 'hc down' }, '▼ −1% ayer') : null,
      yest && yest.st === 'frozen' ? h('span', { class: 'hc' }, icon('copo'), 'Ayer te salvó un comodín') : null,
      ser.missedPledges ? h('span', { class: 'hc down' }, '▼ −' + ser.missedPledges + '% por compromiso' + (ser.missedPledges > 1 ? 's' : '')) : null),
    h('p', { class: 'hero-sub' }, ser.n === 0
      ? ['Primer día. Llega a ', h('b', null, goal + ' XP'), ' hoy y tu índice sube un 1%.']
      : ['La curva del 1% diario va en ', h('b', null, pct(idealNow) + '%'), '. A tu ritmo actual, el día 365 estarías en ', h('b', null, pct(proj) + '%'), '.']),
    indexChart(ser),
    h('div', { class: 'hero-foot' },
      h('div', { class: 'chart-legend' }, h('span', null, h('i'), 'Tú'), h('span', null, h('i', { class: 'd' }), '1% cada día')),
      h('button', { type: 'button', class: 'hero-share', onclick: () => shareCard('progreso'), 'aria-label': 'Compartir mi progreso como imagen' }, icon('compartir'), 'Compartir'))));

  out.push(yearCard(ser));
  out.push(simCard(ser));
  out.push(informeCard(true));
  return out;
}

function viewPerfil() {
  const ser = mySeries();
  const total = totalXp();
  const gi = levelInfo(total, 60);
  const d = achData(ser);
  const out = [];
  out.push(h('button', { type: 'button', class: 'back-btn', onclick: () => navBack(ui.prevTab || 'progreso') }, '← Volver'));
  out.push(h('div', { class: 'sec-head', style: 'align-items:flex-end' },
    h('h1', { class: 'page-title' }, 'Perfil'),
    btn('Ajustes', () => goTab('ajustes'), { cls: 'sm ghost', ico: 'ajustes' })));
  out.push(h('section', { class: 'profile' }, avatar(S.me.username, S.me.color),
    h('div', { style: 'flex:1;min-width:0;display:flex;flex-direction:column;gap:6px' },
      h('div', { class: 'card-name', style: 'font-size:22px' }, S.me.username, proBadge()),
      h('div', { class: 'small muted' }, 'Nivel ' + gi.level + ' · ' + rankOf(gi.level)),
      bar(gi.pct, color(S.me.color), 'level'),
      h('div', { class: 'small faint num' }, gi.cur + ' / ' + gi.span + ' XP para el nivel ' + (gi.level + 1) + (gi.level < RANKS.length ? ' · Próximo rango: ' + RANKS[gi.level] : '')))));
  out.push(h('div', { class: 'stats stats-4' },
    h('div', { class: 'stat' }, h('b', null, nf0.format(total)), h('span', { class: 'mono-label' }, 'XP total')),
    h('div', { class: 'stat' }, statNum(ser.streak, ser.streak === 1 ? 'día' : 'días'), h('span', { class: 'mono-label' }, 'Racha actual')),
    h('div', { class: 'stat' }, statNum(ser.best, ser.best === 1 ? 'día' : 'días'), h('span', { class: 'mono-label' }, 'Mejor racha')),
    h('div', { class: 'stat' }, h('b', null, ser.met), h('span', { class: 'mono-label' }, 'Días cumplidos'))));
  out.push(btn('Compartir mi progreso', () => shareCard('progreso'), { cls: 'ghost block', ico: 'compartir' }));

  // Próximo logro más cercano + Logros en Perfil
  const nextAch = ACHS.find(a => !a[4](d));
  out.push(h('section', { class: 'sec' }, secHead('Logros', h('span', { class: 'mono-label' }, ACHS.filter(a => a[4](d)).length + ' / ' + ACHS.length)),
    nextAch ? h('div', { class: 'notice info', style: 'display:flex;align-items:center;gap:10px' },
      h('span', { class: 'aico', vars: { '--c': color(nextAch[3]) } }, icon(nextAch[2])),
      h('div', { style: 'flex:1;min-width:0' },
        h('div', { style: 'font-weight:700;font-size:13.5px' }, 'Próximo: ', nextAch[0], h('span', { class: 'num faint', style: 'margin-left:6px;font-weight:500' }, nextAch[5](d))),
        h('div', { class: 'small muted' }, nextAch[1]))) : null,
    h('div', { class: 'ach' }, ACHS.map(([name, desc, ic, c, test, prog]) => {
      const on = test(d);
      const left = on ? null : prog(d);
      return h('div', { 'aria-label': name + (on ? ', conseguido' : ', bloqueado · ' + left) },
        h('span', { class: on ? '' : 'off' }, s('svg', { viewBox: '0 0 30 30', 'aria-hidden': 'true' }, s('rect', { width: 30, height: 30, rx: 9, fill: color(c) }), s('g', { transform: 'translate(5 5) scale(.8333)', fill: 'none', stroke: '#fff', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, s('path', { d: P[ic] })))),
        h('b', null, name), h('span', null, desc), left ? h('em', { class: 'ach-prog num' }, left) : null);
    }))));

  out.push(informeCard());
  out.push(proCard('perfil'));
  out.push(referralCard());
  out.push(h('button', { type: 'button', class: 'card perfil-settings-btn', onclick: () => goTab('ajustes') },
    h('span', { class: 'aico', vars: { '--c': 'var(--accent)' } }, icon('ajustes')),
    h('div', { style: 'flex:1;min-width:0;text-align:left' },
      h('div', { class: 'card-name' }, 'Ajustes'),
      h('div', { class: 'small faint' }, 'Nombre, aspecto, recordatorio y cuenta')),
    h('span', { class: 'area-arr', 'aria-hidden': 'true' }, '›')));
  return out;
}

function viewAjustes() {
  const out = [];
  out.push(h('button', { type: 'button', class: 'back-btn', onclick: () => navBack('perfil') }, '← Perfil'));
  out.push(h('h1', { class: 'page-title' }, 'Ajustes'));

  // Perfil, color y aspecto
  const nm = h('input', { type: 'text', id: 'set-name', maxlength: 20, value: S.me.username });
  let col = S.me.color;
  const sw = h('div', { class: 'pick', role: 'group', 'aria-label': 'Tu color' }, PALETTE.map((c, i) => h('button', { type: 'button', class: 'sw', vars: { '--c': c }, 'aria-label': 'Color ' + (i + 1), 'aria-pressed': i === col ? 'true' : 'false', onclick: e => { col = i; sw.querySelectorAll('button').forEach((b, j) => b.setAttribute('aria-pressed', j === i ? 'true' : 'false')); e.preventDefault(); } })));
  const themeSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Tema de la app' },
    [['auto', 'Auto'], ['light', 'Claro'], ['dark', 'Oscuro']].map(([k, lbl]) =>
      h('button', { type: 'button', 'aria-pressed': ui.theme === k ? 'true' : 'false', onclick: () => { applyTheme(k); render(); } }, lbl)));
  const proThemes = h('div', { class: 'theme-pro', role: 'group', 'aria-label': 'Temas Pro' }, PRO_THEMES.map(([k, lbl, c]) =>
    h('button', { type: 'button', class: 'theme-sw', vars: { '--c': c }, 'aria-pressed': ui.theme === k ? 'true' : 'false',
      onclick: () => { if (!isPro()) { openPro('tema'); return; } applyTheme(k); render(); } },
      h('i', { 'aria-hidden': 'true' }), lbl, isPro() ? null : h('span', { class: 'pro-badge pro-lock' }, 'PRO'))));
  out.push(h('form', { class: 'card fields', onsubmit: e => { e.preventDefault(); const v = nm.value.trim(); if (v.length < 2) return toast('El nombre necesita al menos 2 letras'); act('set', async () => { await api.updateProfile(v, col, DAY_GOAL); toast('Guardado'); }).catch(() => {}); } },
    field('Nombre en la liga', nm, 'set-name'),
    h('div', null, h('span', { class: 'label' }, 'Color'), sw),
    h('div', null, h('span', { class: 'label' }, 'Aspecto'), themeSeg),
    h('div', null, h('span', { class: 'label' }, 'Temas Pro'), proThemes),
    h('div', { class: 'notice info' }, h('b', null, 'Estándar diario fijo: ' + DAY_GOAL + ' XP'), h('div', { class: 'small muted', style: 'margin-top:2px' }, 'Todo el mundo necesita ' + DAY_GOAL + ' XP al día (~1 h de esfuerzo real) para sumar +1% y competir en igualdad.')),
    btn('Guardar', null, { type: 'submit', busy: ui.busy.set })));

  out.push(reminderCard());
  out.push(proCard('ajustes'));

  // Instalar
  const ios = isIOS() && !isStandalone();
  if (ui.installEvt || ios) out.push(h('section', { class: 'card' }, h('div', { class: 'card-name' }, 'Instalar en el móvil'),
    ios ? h('p', { class: 'small muted' }, 'En Safari, pulsa Compartir y después «Añadir a pantalla de inicio».')
      : btn('Instalar 3678%', async () => { ui.installEvt.prompt(); await ui.installEvt.userChoice.catch(() => {}); ui.installEvt = null; render(); }, { cls: 'ghost', ico: 'compartir' })));

  // Cuenta
  const exportJson = () => {
    const payload = {
      app: '3678%', exported_at: new Date().toISOString(),
      profile: S.me, areas: S.areas, habits: S.habits, missions: S.missions,
      entries: S.entries, days: S.days, goals: S.goals, analysis: S.analysis
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `3678-backup-${dk()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Copia descargada', 'good');
  };
  out.push(h('section', { class: 'sec' }, secHead('Cuenta'),
    h('div', { class: 'actions' },
      btn('Exportar datos', exportJson, { cls: 'ghost', ico: 'compartir' }),
      DEMO ? btn('Reiniciar demo', () => openSheet({ type: 'confirm', title: 'Reiniciar la demo', text: 'Se borran todos los datos de prueba de este navegador.', ok: 'Reiniciar', danger: true, run: async () => { api.reset(); S.me = null; await loadAll(); render(); } }), { cls: 'line' })
        : btn('Cerrar sesión', async () => { dropCache(); await api.signOut(); location.replace(location.pathname); }, { cls: 'line' }),
      DEMO ? null : btn('Borrar cuenta', () => openSheet({ type: 'confirm', title: 'Borrar tu cuenta', text: 'Se borran para siempre tu perfil, tus habilidades, tu historial y tu participación en las ligas. No se puede deshacer.' + (S.sub && S.sub.provider === 'apple' && isPro() ? ' Tu suscripción de Apple NO se cancela sola: cancélala en Ajustes del iPhone > tu nombre > Suscripciones.' : '') + ' Escribe BORRAR para confirmar.', ok: 'Borrar para siempre', danger: true, require: 'BORRAR', run: async () => { await api.deleteAccount(); dropCache(); location.replace(location.pathname); } }), { cls: 'danger' })),
    h('p', { class: 'small faint', style: 'padding:0 2px' }, DEMO
      ? 'Modo demo: todo se guarda solo en este navegador y la IA está simulada.'
      : 'Privacidad: el texto de tus registros se envía a un proveedor de IA gratuito (Groq, Google Gemini u OpenRouter) para puntuarlo, y en los planes gratuitos pueden usarlo para mejorar sus modelos. No escribas datos sensibles de salud ni de terceros. Tus amigos solo ven tu XP, tus hábitos y misiones cumplidos, y la habilidad de tus registros.'),
    h('button', { type: 'button', class: 'link', style: 'align-self:flex-start', onclick: () => openSheet({ type: 'legal', tab: 'privacidad' }) }, 'Privacidad, términos y RGPD')));
  return out;
}


// ─── Recordatorio diario ─────────────────────────────────────────────────────
const b64u = str => { const p = '='.repeat((4 - str.length % 4) % 4); const raw = atob((str + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(raw, c => c.charCodeAt(0)); };
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const isStandalone = () => !!navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
const nativeApp = () => (window.AndroidApp && typeof window.AndroidApp.isNativeApp === 'function' && window.AndroidApp.isNativeApp()) ? window.AndroidApp : null;
// App de tienda (Google Play): las suscripciones digitales deben cobrarse con el sistema de la tienda,
// así que aquí no se ofrece ni se enlaza la compra de Pro. Quien ya es Pro (pagó en la web) lo sigue siendo.
const storeBuild = () => { const n = nativeApp(); return !!(n && typeof n.isStoreBuild === 'function' && n.isStoreBuild()); };
// App de iPhone: Pro se compra con Apple (StoreKit). En Android (Play) no hay compra dentro de la app.
const iap = () => { const n = nativeApp(); return n && n.iap && n.iap.available ? n.iap : null; };
const noBuy = () => storeBuild() && !iap();
const askNotifPerm = () => new Promise(res => {
  try {
    const p = Notification.requestPermission(r => res(r));
    if (p && typeof p.then === 'function') p.then(res, () => res('denied'));
  } catch { res('denied'); }
});
function reminderCard() {
  const apk = nativeApp();
  const supported = !!apk || ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window);
  const iosBrowser = !apk && isIOS() && !isStandalone();
  const on = !!S.me.remind;
  const hour = S.me.remind_hour || 21;
  const sel = h('select', { id: 'rm-hour', onchange: e => {
    const v = Number(e.target.value);
    if (on) act('rm', async () => { if (apk) apk.scheduleDailyReminder(v); await api.setReminder(true, v); }, { ok: 'Te avisaré a las ' + v + ':00' }).catch(() => {});
    else { S.me.remind_hour = v; }
  } },
    Array.from({ length: 18 }, (_, i) => i + 6).map(v => h('option', { value: v, selected: v === hour ? 'selected' : null }, String(v).padStart(2, '0') + ':00')));
  let body;
  if (DEMO) body = h('p', { class: 'small muted' }, 'En la demo no hay notificaciones: necesitan la app conectada.');
  else if (iosBrowser) body = h('p', { class: 'small muted' }, 'En iPhone primero instala la app: en Safari, pulsa Compartir → «Añadir a pantalla de inicio». Ábrela desde el icono y activa aquí el aviso.');
  else if (!supported) body = h('p', { class: 'small muted' }, 'Este navegador no admite notificaciones.');
  else if (!apk && Notification.permission === 'denied') body = h('p', { class: 'small muted' }, 'Has bloqueado las notificaciones de esta web. Actívalas en los ajustes del navegador y vuelve aquí.');
  else body = [
    h('div', { class: 'two' }, field('Hora del aviso', sel, 'rm-hour'),
      h('div', { class: 'field' }, h('span', { class: 'label' }, 'Estado'), h('span', { class: 'chip ' + (on ? 'good' : ''), style: 'min-height:46px;justify-content:center' }, on ? 'Activado' : 'Desactivado'))),
    h('div', { class: 'actions' }, on
      ? [btn('Enviar prueba', () => act('rmt', async () => {
          if (apk) { const ok = apk.showTestNotification(); return { sent: ok, nativeAsk: !ok }; }
          return api.pushTest();
        }, { reload: false, ok: r => r.nativeAsk ? 'Acepta el permiso de notificaciones en tu móvil y vuelve a probar.' : r.sent ? 'Enviada. Debería llegarte en unos segundos.' : 'No se ha podido entregar.' }).catch(() => {}), { cls: 'ghost sm', busy: ui.busy.rmt }),
         btn('Desactivar', () => act('rm', async () => { if (apk) apk.cancelDailyReminder(); return api.setReminder(false, hour); }, { ok: 'Recordatorio desactivado' }).catch(() => {}), { cls: 'line sm', busy: ui.busy.rm })]
      : btn('Activar recordatorio', () => enableReminder(Number(sel.value)), { ico: 'reloj', busy: ui.busy.rm }))];
  return h('section', { class: 'card' },
    h('div', { class: 'card-name' }, 'Recordatorio y avisos de Liga'),
    h('p', { class: 'small muted' }, 'Aviso diario a tu hora si aún no llegas al 1%, más alertas si alguien te adelanta, cumple su 1% o te da un toque en tu liga.'),
    body);
}
function enableReminder(hour) {
  const apk = nativeApp();
  if (apk) {
    return act('rm', async () => {
      apk.scheduleDailyReminder(hour);
      await api.setReminder(true, hour);
    }, { ok: apk.hasNotificationPermission() ? 'Listo: te avisaré a las ' + hour + ':00' : 'Acepta el permiso en tu móvil para recibir el aviso a las ' + hour + ':00' }).catch(() => {});
  }
  // En iPhone/Safari el permiso debe pedirse síncronamente dentro del click antes de cualquier await
  const permP = askNotifPerm();
  return act('rm', async () => {
    const perm = await permP;
    if (perm !== 'granted') throw new AppError('Sin permiso para notificaciones. Puedes darlo en los ajustes del navegador o de iOS.');
    const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    await navigator.serviceWorker.ready;
    const { key } = await api.pushKey();
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(key) });
    const j = sub.toJSON();
    await api.savePush(j.endpoint, j.keys.p256dh, j.keys.auth);
    await api.setReminder(true, hour);
  }, { ok: 'Listo: te avisaré a las ' + hour + ':00 si no has llegado al mínimo' }).catch(() => {});
}
async function syncPushSub() {
  if (DEMO || !S.me || !S.me.remind) return;
  const apk = nativeApp();
  if (apk) { if (apk.hasNotificationPermission()) apk.scheduleDailyReminder(S.me.remind_hour || 21); return; }
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const { key } = await api.pushKey();
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(key) });
    }
    const j = sub.toJSON();
    if (j && j.endpoint && j.keys) await api.savePush(j.endpoint, j.keys.p256dh, j.keys.auth);
  } catch { /* reintentará en el próximo arranque */ }
}

// ─── Curvas del año (pantalla de acceso) ─────────────────────────────────────
// 1,01^n frente a 0,99^n. Se dibujan al cargar y el deslizador recorre los 365 días.
function yearCurves() {
  const W = 320, H = 150, MAX = 40;
  const up = n => Math.pow(1.01, n), down = n => Math.pow(0.99, n);
  const x = n => n / 365 * W, y = v => H - v / MAX * H;
  const path = f => { let d = ''; for (let n = 0; n <= 365; n += 5) d += (n ? 'L' : 'M') + x(n).toFixed(1) + ' ' + y(f(n)).toFixed(1); return d + 'L' + W + ' ' + y(f(365)).toFixed(1); };
  const ns = { 'vector-effect': 'non-scaling-stroke' };
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' },
    [10, 20, 30].map(v => s('line', { class: 'cv-grid', x1: 0, x2: W, y1: y(v), y2: y(v), ...ns })),
    s('line', { class: 'cv-base', x1: 0, x2: W, y1: y(1), y2: y(1), ...ns }),
    s('path', { class: 'cv-area', d: path(up) + `L${W} ${H}L0 ${H}Z` }),
    // Sin non-scaling-stroke: con él, Chrome ignora pathLength y la animación del trazo no se ve
    s('path', { class: 'cv-down', d: path(down), pathLength: 1 }),
    s('path', { class: 'cv-up', d: path(up), pathLength: 1 }));
  const mark = h('span', { class: 'cv-mark' });
  const dotUp = h('span', { class: 'cv-dot' }), dotDown = h('span', { class: 'cv-dot dn' });
  const big = h('span', { class: 'num' }), small = h('span', { class: 'num' }), day = h('span');
  const fmt = v => { const p = (v - 1) * 100; return (p < 0 ? '−' : '+') + (Math.abs(p) >= 100 ? nf0.format(Math.abs(p)) : nf1.format(Math.abs(p))) + '%'; };
  const range = h('input', { type: 'range', id: 'cv-day', min: 0, max: 365, step: 1, 'aria-label': 'Día del año' });
  const set = n => {
    n = Math.round(n); ui.curveDay = n; range.value = n;
    day.textContent = n === 0 ? 'Hoy' : n === 365 ? 'Día 365' : 'Día ' + n;
    big.textContent = fmt(up(n)); small.textContent = fmt(down(n));
    const px = x(n) / W * 100;
    mark.style.left = px + '%';
    dotUp.style.cssText = `left:${px}%;top:${y(up(n)) / H * 100}%`;
    dotDown.style.cssText = `left:${px}%;top:${y(down(n)) / H * 100}%`;
  };
  range.addEventListener('input', e => { ui.curvePlayed = true; set(Number(e.target.value)); });
  set(ui.curveDay ?? (ui.curvePlayed ? 365 : 0));
  // Recorrido automático la primera vez: de hoy al día 365
  if (!ui.curvePlayed) {
    ui.curvePlayed = true;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) set(365);
    else {
      const t0 = performance.now() + 500, dur = 2400;
      const step = now => { const p = clamp((now - t0) / dur, 0, 1); set(365 * (1 - Math.pow(1 - p, 3))); if (p < 1 && range.isConnected && ui.curveDay !== null) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
  }
  return h('section', { class: 'hero curves', 'aria-label': 'Un año mejorando un 1% al día frente a empeorando un 1%' },
    h('div', { class: 'hero-top' }, h('span', { class: 'mono-label' }, 'Un año al 1%'), h('span', { class: 'mono-label' }, day)),
    h('div', { class: 'cv-read' },
      h('div', null, h('div', { class: 'cv-big' }, big), h('div', { class: 'cv-cap' }, 'si mejoras un 1% cada día')),
      h('div', { class: 'cv-right' }, h('span', { class: 'cv-small' }, small), h('span', { class: 'cv-cap' }, ' si empeoras un 1%'))),
    h('div', { class: 'cv-chart' }, svg, mark, dotUp, dotDown),
    range,
    h('div', { class: 'chart-legend' }, h('span', null, 'Hoy'), h('span', null, 'Arrastra para ver cada día'), h('span', null, '1 año')));
}

// ─── Tarjetas para compartir (PNG 1080×1350 con Canvas) ──────────────────────
// Siempre en la estética oscura de la app, sea cual sea el tema: es la «marca» que circula fuera.
const CARD = { w: 1080, h: 1350, bg: '#070A15', s2: '#17203F', t1: '#F0F4FF', t2: '#9AA8CC', t3: '#6C7AA3', accent: '#5E7BFF', sky: '#58B8FF', up: '#3CE89A', down: '#FF6B70', line: 'rgba(138,168,255,.16)' };
const F_DISP = "'Archivo','Arial Narrow',system-ui,sans-serif";
const F_MONO = "'Martian Mono',ui-monospace,Consolas,monospace";
const appUrl = () => location.origin + location.pathname;
let cardBusy = false;

async function cardFonts() {
  if (!document.fonts || !document.fonts.load) return;
  const want = Promise.all([document.fonts.load('800 80px Archivo'), document.fonts.load('500 24px "Martian Mono"')]).catch(() => {});
  await Promise.race([want, new Promise(r => setTimeout(r, 1500))]);
}
function rrect(ctx, x, y, w, hgt, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + hgt, r); ctx.arcTo(x + w, y + hgt, x, y + hgt, r);
  ctx.arcTo(x, y + hgt, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function setFont(ctx, f, spacing = 0) { ctx.font = f; if ('letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px'; }
// Encoge la fuente hasta que el texto cabe en maxW
function fitFont(ctx, text, weight, size, family, maxW, min = 28) {
  let s = size;
  do { setFont(ctx, `${weight} ${s}px ${family}`); s -= 4; } while (ctx.measureText(text).width > maxW && s >= min);
}
function wrapLines(ctx, text, maxW, maxLines) {
  const words = String(text).split(/\s+/), lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + '…'; }
  return lines;
}
function cardBase(ctx, label) {
  const { w, h: H } = CARD;
  ctx.fillStyle = CARD.bg; ctx.fillRect(0, 0, w, H);
  let g = ctx.createRadialGradient(540, -160, 0, 540, -160, 980);
  g.addColorStop(0, 'rgba(67,97,255,.34)'); g.addColorStop(1, 'rgba(67,97,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, H);
  g = ctx.createRadialGradient(1000, 1380, 0, 1000, 1380, 760);
  g.addColorStop(0, 'rgba(56,232,255,.12)'); g.addColorStop(1, 'rgba(56,232,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, H);
  // Retícula de telemetría
  ctx.strokeStyle = 'rgba(138,168,255,.05)'; ctx.lineWidth = 1;
  for (let y = 90; y < H; y += 90) { ctx.beginPath(); ctx.moveTo(0, y + .5); ctx.lineTo(w, y + .5); ctx.stroke(); }
  rrect(ctx, 36, 36, w - 72, H - 72, 44); ctx.strokeStyle = CARD.line; ctx.lineWidth = 2; ctx.stroke();
  // Marca: icono + «3678%»
  rrect(ctx, 84, 92, 76, 76, 20);
  const bg = ctx.createLinearGradient(84, 92, 160, 168); bg.addColorStop(0, '#141C42'); bg.addColorStop(1, '#070A19');
  ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = 'rgba(111,143,255,.45)'; ctx.lineWidth = 2; ctx.stroke();
  const cv = ctx.createLinearGradient(96, 156, 150, 104); cv.addColorStop(0, '#4A6BFF'); cv.addColorStop(.6, CARD.sky); cv.addColorStop(1, '#fff');
  ctx.beginPath(); ctx.moveTo(96, 152); ctx.bezierCurveTo(122, 150, 138, 140, 146, 106);
  ctx.strokeStyle = cv; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.stroke();
  ctx.beginPath(); ctx.arc(146, 106, 5, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  setFont(ctx, `800 56px ${F_DISP}`, -2);
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.fillStyle = CARD.t1;
  ctx.fillText('3678', 184, 150);
  const wd = ctx.measureText('3678').width;
  setFont(ctx, `800 46px ${F_DISP}`, -1);
  const pg = ctx.createLinearGradient(184 + wd, 110, 184 + wd + 40, 150); pg.addColorStop(0, CARD.accent); pg.addColorStop(1, CARD.sky);
  ctx.fillStyle = pg; ctx.fillText('%', 186 + wd, 150);
  setFont(ctx, `500 22px ${F_MONO}`, 3);
  ctx.textAlign = 'right'; ctx.fillStyle = CARD.t3; ctx.fillText('1% CADA DÍA', 996, 142);
  // Etiqueta de la tarjeta
  ctx.textAlign = 'left'; ctx.fillStyle = CARD.t2;
  setFont(ctx, `500 24px ${F_MONO}`, 3);
  ctx.fillText(label.toUpperCase(), 84, 262);
}
function cardFooter(ctx, left) {
  ctx.strokeStyle = CARD.line; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(84, 1214); ctx.lineTo(996, 1214); ctx.stroke();
  setFont(ctx, `500 22px ${F_MONO}`, 1);
  ctx.textAlign = 'left'; ctx.fillStyle = CARD.t2; ctx.fillText(left, 84, 1264);
  // Marca de agua (enlace a la app): solo en Free; Pro comparte la tarjeta limpia
  if (isPro()) return;
  ctx.textAlign = 'right'; ctx.fillStyle = CARD.accent;
  ctx.fillText(appUrl().replace(/^https?:\/\//, '').replace(/\/$/, ''), 996, 1264);
}
function drawProgressCard(ctx) {
  const ser = mySeries(), gi = levelInfo(totalXp(), 60);
  cardBase(ctx, 'Mi progreso · día ' + ser.dayN + (ser.dayN <= 365 ? ' de 365' : ''));
  // Cifra grande
  const num = pct(ser.idx);
  fitFont(ctx, num, 800, 220, F_DISP, 780, 90);
  ctx.textAlign = 'left'; ctx.fillStyle = CARD.t1; if ('letterSpacing' in ctx) ctx.letterSpacing = '-8px';
  ctx.fillText(num, 76, 480);
  const nw = ctx.measureText(num).width;
  setFont(ctx, `800 110px ${F_DISP}`, -2);
  const pg = ctx.createLinearGradient(0, 380, 0, 480); pg.addColorStop(0, CARD.sky); pg.addColorStop(1, CARD.accent);
  ctx.fillStyle = pg; ctx.fillText('%', 76 + nw + 14, 480);
  // Chip de estado
  const chip = ser.todayMet ? ['▲ +1% HOY', CARD.up, 'rgba(60,232,154,.14)'] : ser.streak ? ['RACHA DE ' + ser.streak + (ser.streak === 1 ? ' DÍA' : ' DÍAS'), CARD.sky, 'rgba(88,184,255,.14)'] : ['DÍA ' + ser.dayN, CARD.t2, 'rgba(138,168,255,.12)'];
  setFont(ctx, `600 24px ${F_MONO}`, 2);
  const cw = ctx.measureText(chip[0]).width + 44;
  rrect(ctx, 84, 520, cw, 52, 26); ctx.fillStyle = chip[2]; ctx.fill();
  ctx.fillStyle = chip[1]; ctx.fillText(chip[0], 106, 555);
  // Curva: tú frente al 1% diario
  const x0 = 84, x1 = 996, y0 = 640, y1 = 950;
  const pts = ser.list.map(p => p.idx);
  if (!pts.length) pts.push(1);
  const n = Math.max(pts.length, 2);
  const ideal = Array.from({ length: n }, (_, i) => Math.pow(1.01, i + 1));
  const all = pts.concat(ideal);
  const lo = Math.min(1, ...all), hi = Math.max(...all) * 1.04;
  const X = i => x0 + (x1 - x0) * (n === 1 ? 0 : i / (n - 1)), Y = v => y1 - (y1 - y0) * ((v - lo) / ((hi - lo) || 1));
  ctx.strokeStyle = 'rgba(138,168,255,.10)'; ctx.lineWidth = 1;
  for (let k = 0; k <= 3; k++) { const y = y0 + (y1 - y0) * k / 3; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); }
  ctx.setLineDash([10, 12]); ctx.strokeStyle = 'rgba(154,168,204,.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ideal.forEach((v, i) => (i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)))); ctx.stroke();
  ctx.setLineDash([]);
  const line = () => { ctx.beginPath(); pts.forEach((v, i) => (i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)))); if (pts.length === 1) ctx.lineTo(X(1), Y(pts[0])); };
  line(); ctx.lineTo(X(Math.max(pts.length - 1, 1)), y1); ctx.lineTo(x0, y1); ctx.closePath();
  const fill = ctx.createLinearGradient(0, y0, 0, y1); fill.addColorStop(0, 'rgba(94,123,255,.38)'); fill.addColorStop(1, 'rgba(94,123,255,0)');
  ctx.fillStyle = fill; ctx.fill();
  line(); const st = ctx.createLinearGradient(x0, 0, x1, 0); st.addColorStop(0, '#4A6BFF'); st.addColorStop(1, CARD.sky);
  ctx.strokeStyle = st; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
  const lx = X(Math.max(pts.length - 1, pts.length === 1 ? 1 : 0)), ly = Y(pts[pts.length - 1]);
  ctx.beginPath(); ctx.arc(lx, ly, 13, 0, Math.PI * 2); ctx.fillStyle = 'rgba(88,184,255,.25)'; ctx.fill();
  ctx.beginPath(); ctx.arc(lx, ly, 7, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  setFont(ctx, `500 20px ${F_MONO}`, 1); ctx.textAlign = 'left';
  ctx.fillStyle = CARD.sky; ctx.fillText('— YO', x0, 992);
  ctx.fillStyle = CARD.t3; ctx.fillText('- - 1% CADA DÍA', x0 + 110, 992);
  // Cifras
  const stats = [[ser.streak, 'RACHA'], [ser.best, 'MEJOR RACHA'], [ser.met, 'DÍAS CUMPLIDOS'], [gi.level, 'NIVEL']];
  const bw = (x1 - x0 - 3 * 16) / 4;
  stats.forEach(([v, l], i) => {
    const bx = x0 + i * (bw + 16);
    rrect(ctx, bx, 1030, bw, 140, 22); ctx.fillStyle = 'rgba(23,32,63,.72)'; ctx.fill(); ctx.strokeStyle = CARD.line; ctx.lineWidth = 2; ctx.stroke();
    fitFont(ctx, String(v), 800, 64, F_DISP, bw - 40, 30); ctx.fillStyle = CARD.t1; ctx.fillText(String(v), bx + 22, 1110);
    setFont(ctx, `500 17px ${F_MONO}`, 1.5); ctx.fillStyle = CARD.t3; ctx.fillText(l, bx + 22, 1146);
  });
  cardFooter(ctx, 'Un 1% al día = +3678% en un año');
}
function drawRouletteCard(ctx, d) {
  cardBase(ctx, 'Ruleta de ' + d.month + ' · ' + d.league);
  // Rueda girada para que el castigo quede bajo la aguja
  const cx = 540, cy = 540, R = 230, items = d.items.length ? d.items : [d.result];
  const n = items.length, hit = Math.max(0, items.indexOf(d.result));
  const rot = -Math.PI / 2 - ((hit + 0.5) / n) * Math.PI * 2;
  ctx.save(); ctx.translate(cx, cy);
  ctx.beginPath(); ctx.arc(0, 0, R + 16, 0, Math.PI * 2); ctx.fillStyle = 'rgba(23,32,63,.8)'; ctx.fill();
  ctx.strokeStyle = CARD.line; ctx.lineWidth = 2; ctx.stroke();
  items.forEach((t, i) => {
    const a0 = rot + (i / n) * Math.PI * 2, a1 = rot + ((i + 1) / n) * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, a0, a1); ctx.closePath();
    ctx.fillStyle = color(i); ctx.globalAlpha = i === hit ? 1 : 0.42; ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = CARD.bg; ctx.lineWidth = 4; ctx.stroke();
    if (n > 1) {
      const am = (a0 + a1) / 2;
      ctx.save(); ctx.rotate(am); ctx.translate(R * 0.6, 0);
      if (Math.cos(am) < 0) ctx.rotate(Math.PI);
      setFont(ctx, `600 ${n > 8 ? 17 : 20}px ${F_DISP}`); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff'; ctx.fillText(t.length > 16 ? t.slice(0, 15) + '…' : t, 0, 0);
      ctx.restore();
    }
  });
  ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fillStyle = CARD.t1; ctx.fill();
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
  // Aguja
  ctx.beginPath(); ctx.moveTo(cx - 22, cy - R - 34); ctx.lineTo(cx + 22, cy - R - 34); ctx.lineTo(cx, cy - R + 10); ctx.closePath();
  ctx.fillStyle = '#fff'; ctx.fill();
  // Resultado
  ctx.textAlign = 'center';
  setFont(ctx, `500 22px ${F_MONO}`, 3); ctx.fillStyle = CARD.t3; ctx.fillText('LE TOCA A', cx, 846);
  fitFont(ctx, d.loser, 800, 78, F_DISP, 900, 40); ctx.fillStyle = CARD.t1; ctx.fillText(d.loser, cx, 924);
  setFont(ctx, `500 22px ${F_MONO}`, 3); ctx.fillStyle = CARD.t3; ctx.fillText('CASTIGO', cx, 986);
  setFont(ctx, `800 52px ${F_DISP}`, -1); ctx.fillStyle = CARD.down;
  wrapLines(ctx, d.result, 880, 2).forEach((l, i) => ctx.fillText(l, cx, 1050 + i * 60));
  setFont(ctx, `500 22px ${F_MONO}`, 1); ctx.fillStyle = CARD.up;
  ctx.fillText('▲ GANÓ ' + d.winner.toUpperCase() + ' · ' + d.winnerXp + ' XP', cx, 1174);
  cardFooter(ctx, 'Liga mensual entre amigos');
}
function drawMonthCard(ctx) {
  const ser = mySeries();
  const t = dk(), curM = monthOf(t);
  const mDays = ser.list.filter(p => monthOf(p.k) === curM);
  const mXp = mDays.reduce((a, p) => a + p.xp, 0);
  const mMet = mDays.filter(p => p.st === 'met').length;
  const topArea = [...S.areas].sort((a, b) => axp(b.id).xp - axp(a.id).xp)[0];
  const topLv = topArea ? levelInfo(axp(topArea.id).xp, 25).level : 1;
  const x0 = 76, x1 = CARD.w - 76;
  cardBase(ctx, 'Resumen de ' + monthName(curM) + ' · ' + (S.me ? S.me.username : ''));
  ctx.textAlign = 'left';
  setFont(ctx, `500 22px ${F_MONO}`, 2.5); ctx.fillStyle = CARD.t3;
  ctx.fillText('XP SUMADA ESTE MES', x0, 290);
  fitFont(ctx, nf0.format(mXp) + ' XP', 850, 152, F_DISP, x1 - x0, 80);
  ctx.fillStyle = '#FFFFFF'; ctx.fillText(nf0.format(mXp) + ' XP', x0, 440);
  setFont(ctx, `600 32px ${F_DISP}`); ctx.fillStyle = CARD.up;
  ctx.fillText(`▲ ${mMet} ${mMet === 1 ? 'día cumplido' : 'días cumplidos'} este mes · Índice ${pct(ser.idx)}%`, x0, 510);
  // Tarjeta de habilidad estrella
  rrect(ctx, x0, 580, x1 - x0, 220, 28); ctx.fillStyle = 'rgba(23,32,63,.76)'; ctx.fill(); ctx.strokeStyle = CARD.line; ctx.lineWidth = 2; ctx.stroke();
  setFont(ctx, `500 20px ${F_MONO}`, 2); ctx.fillStyle = CARD.t3;
  ctx.fillText('HABILIDAD PRINCIPAL', x0 + 34, 636);
  fitFont(ctx, topArea ? topArea.name : 'En marcha', 800, 62, F_DISP, x1 - x0 - 68, 36);
  ctx.fillStyle = CARD.t1; ctx.fillText(topArea ? topArea.name : 'En marcha', x0 + 34, 718);
  setFont(ctx, `600 24px ${F_MONO}`); ctx.fillStyle = CARD.sky;
  ctx.fillText('Nivel ' + topLv + ' · ' + rankOf(levelInfo(totalXp(), 60).level), x0 + 34, 766);
  // Stats inferiores
  const stats = [[ser.streak, 'RACHA ACTUAL'], [ser.best, 'MEJOR RACHA'], [S.areas.length, 'HABILIDADES'], [ser.met, 'DÍAS TOTALES']];
  const bw = (x1 - x0 - 3 * 16) / 4;
  stats.forEach(([v, l], i) => {
    const bx = x0 + i * (bw + 16);
    rrect(ctx, bx, 860, bw, 150, 22); ctx.fillStyle = 'rgba(23,32,63,.72)'; ctx.fill(); ctx.strokeStyle = CARD.line; ctx.lineWidth = 2; ctx.stroke();
    fitFont(ctx, String(v), 800, 64, F_DISP, bw - 36, 30); ctx.fillStyle = CARD.t1; ctx.fillText(String(v), bx + 22, 944);
    setFont(ctx, `500 16px ${F_MONO}`, 1.2); ctx.fillStyle = CARD.t3; ctx.fillText(l, bx + 22, 982);
  });
  cardFooter(ctx, 'Tu mes en 3678% · 1% cada día');
}
async function shareCard(kind, data) {
  if (cardBusy) return;
  cardBusy = true;
  try {
    await cardFonts();
    const cv = document.createElement('canvas');
    cv.width = CARD.w; cv.height = CARD.h;
    const ctx = cv.getContext('2d');
    if (!ctx) throw new Error('canvas');
    if (kind === 'ruleta') drawRouletteCard(ctx, data);
    else if (kind === 'mes') drawMonthCard(ctx);
    else drawProgressCard(ctx);
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    if (!blob) throw new Error('png');
    const name = `3678-${kind}-${dk()}.png`;
    const text = kind === 'ruleta'
      ? `Ruleta de ${data.month} en «${data.league}»: le toca a ${data.loser} → ${data.result}. ${appUrl()}`
      : kind === 'mes'
        ? `Mi mes en 3678%: ${pct(mySeries().idx)}% · 1% cada día. ${appUrl()}`
        : `Mi progreso en 3678%: ${pct(mySeries().idx)}% · 1% cada día. ${appUrl()}`;
    track('share_card', { kind });
    let file = null;
    try { file = new File([blob], name, { type: 'image/png' }); } catch { /* WebView antigua: se descarga */ }
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: '3678%', text }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; /* si falla, se descarga */ }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Tarjeta descargada', 'good');
  } catch (e) {
    console.error(e);
    toast('No se ha podido crear la tarjeta.');
  } finally { cardBusy = false; }
}

// ─── 3678% Pro (Stripe vía Edge Function «stripe») ───────────────────────────
// Solo se anuncian ventajas que existen de verdad: cuota IA 30/día (servidor), informe semanal,
// simulador de año, límites ampliados, +2 comodines, insignia, temas y tarjetas sin marca de agua.
const PRO = { month: 4.99, year: 29.99, life: 79.99, trial: 7, aiFree: 4, aiPro: 30, areasFree: 4, areasPro: 12, habitsFree: 5, habitsPro: 8, leaguesFree: 1 };
const eur = v => v.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const proBadge = () => isPro() ? h('span', { class: 'pro-badge', 'aria-label': 'Pro' }, 'PRO') : null;
function openPro(from, reason) {
  if (noBuy() && !isPro()) { track('pro_blocked_store', { from }); toast('Esta función estará disponible pronto en la app.'); return; }
  track('pro_view', { from }); openSheet({ type: 'pro', plan: 'year', reason: reason || from });
}
// Oferta automática: como mucho una al día, nunca a quien ya es Pro, y siempre con «Ahora no»
function offerPro(reason, onSkip) {
  if (isPro() || noBuy() || store.get('p3678_pro_asked', '') === dk()) return false;
  store.set('p3678_pro_asked', dk());
  track('pro_view', { from: reason });
  openSheet({ type: 'pro', plan: 'year', reason, onSkip });
  return true;
}
function proCard(from) {
  const pro = isPro();
  if (noBuy() && !pro) return null;
  return h('button', { type: 'button', class: 'card perfil-settings-btn pro-card', onclick: () => openPro(from) },
    h('span', { class: 'aico', vars: { '--c': 'var(--accent)' } }, icon('chispa')),
    h('div', { style: 'flex:1;min-width:0;text-align:left' },
      h('div', { class: 'card-name' }, '3678', h('span', { class: 'pro-pct' }, '%'), ' Pro', proBadge()),
      h('div', { class: 'small faint' }, pro ? (storeBuild() && !(iap() && S.sub && S.sub.provider === 'apple') ? 'Tu suscripción está activa' : payFailed() ? 'No hemos podido cobrar · Actualiza tu tarjeta' : 'Tu suscripción está activa · Gestionar') : iap() ? 'Más IA, simulador de año y comodines extra' : (trialEligible() ? PRO.trial + ' días gratis en el plan anual · ' : '') + 'desde ' + eur(PRO.year / 12) + '/mes')),
    h('span', { class: 'area-arr', 'aria-hidden': 'true' }, '›'));
}
// Abre Checkout o el portal de cliente. Sin claves de Stripe en el servidor: aviso suave, sin error rojo.
async function proGo(sh, action, plan) {
  if (ui.busy.pro || storeBuild()) return;
  ui.busy.pro = true; sh.soon = false; renderSheet();
  try {
    const r = await api.stripe(action, plan ? { plan } : {});
    if (!r || !r.url) throw new AppError(ERR.stripe_error);
    track(action === 'checkout' ? 'pro_checkout' : 'pro_portal', plan ? { plan } : {});
    location.href = r.url;
  } catch (e) {
    if (e instanceof AppError && e.message === ERR.stripe_sin_configurar) sh.soon = true;
    else toast(e instanceof AppError ? e.message : ERR.stripe_error);
  } finally {
    ui.busy.pro = false;
    if (ui.sheet === sh) renderSheet();
  }
}
function proReason(r) {
  return {
    ia_limit: 'Has usado tus ' + PRO.aiFree + ' análisis IA de hoy. Con Pro tienes ' + PRO.aiPro + ' al día.',
    racha7: '¡7 días de racha! Protégela con +2 comodines extra.',
    max_areas: 'En Gratis tienes hasta ' + PRO.areasFree + ' habilidades. Con Pro desbloqueas hasta ' + PRO.areasPro + '.',
    max_retos: 'En Gratis tienes hasta ' + PRO.habitsFree + ' retos activos. Con Pro subes a ' + PRO.habitsPro + '.',
    multi_liga: 'En Gratis puedes competir en ' + PRO.leaguesFree + ' liga. Con Pro puedes estar en varias a la vez.',
    simulador: 'Simula en qué % acabarás el día 365 si subes tu constancia al 85%, 95% o 100%.',
    tema: 'Desbloquea los temas visuales exclusivos Esmeralda y Ámbar.',
    informe: 'Consigue tu informe semanal redactado por la IA con tus puntos fuertes y dónde mejorar.',
  }[r];
}
function proFeatureList() {
  const feat = (ic, t, d) => h('div', { class: 'pro-feat' }, h('span', { class: 'aico', vars: { '--c': 'var(--accent)' } }, icon(ic)), h('div', null, h('b', null, t), h('span', { class: 'small muted' }, d)));
  return h('div', { class: 'pro-list' },
    feat('chispa', PRO.aiPro + ' análisis IA/día + Informe semanal IA', 'Gratis: ' + PRO.aiFree + ' al día. Con Pro multiplicas tu límite ×7,5 y recibes análisis semanal.'),
    feat('sube', 'Simulador de año «¿Y si...?»', 'Comprueba en vivo en qué % terminarías el día 365 al 85%, 95% o 100% de constancia.'),
    feat('diana', 'Hasta ' + PRO.areasPro + ' habilidades, ' + PRO.habitsPro + ' retos y varias ligas', 'Gratis: ' + PRO.areasFree + ' habilidades, ' + PRO.habitsFree + ' retos y ' + PRO.leaguesFree + ' liga privada.'),
    feat('copo', '+2 comodines extra para tu racha', 'Dos días de margen adicional para no romper rachas largas.'),
    feat('compartir', 'Temas exclusivos, insignia PRO y PNG limpio', 'Colores Esmeralda/Ámbar, insignia en Liga y tarjetas sin marca de agua.'));
}

// ─── Pro con compras de Apple (app de iPhone) ────────────────────────────────
// Apple exige: precio y periodo visibles, renovación automática explicada, enlaces a términos y privacidad,
// y «Restaurar compras». La compra solo se confirma (finish) cuando el servidor ha verificado la firma.
const APPLE_IDS = { month: 'com.p3678.app.pro.mensual', year: 'com.p3678.app.pro.anual' };
const APPLE_EULA = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
const PRIVACY_URL = 'https://pgmai-png.github.io/3678/privacidad.html';
function loadAppleProducts(sh) {
  if (ui.appleProducts || ui.appleLoading) return;
  ui.appleLoading = true;
  iap().getProducts([APPLE_IDS.month, APPLE_IDS.year])
    .then(list => { ui.appleProducts = list || []; })
    .catch(() => { ui.appleProducts = []; })
    .then(() => { ui.appleLoading = false; if (ui.sheet === sh) renderSheet(); });
}
async function appleSync(tx) {
  if (!tx || !tx.jws) return null;
  const res = await api.apple('verify', { jws: tx.jws });
  // Solo se cierra la transacción en Apple cuando el servidor ya ha dado (o confirmado) Pro
  if (res && res.ok) await iap().finish(tx.transactionId).catch(() => {});
  return res;
}
async function applePurchase(sh, productId) {
  if (ui.busy.pro) return;
  ui.busy.pro = true; renderSheet();
  try {
    if (!S.me || !S.me.id) throw new AppError('Inicia sesión para comprar.');
    track('pro_cta', { plan: productId, store: 'apple' });
    const r = await iap().purchase(productId, S.me.id);
    if (!r || r.cancelled) return;
    if (r.pending) { toast('Compra pendiente de aprobación. Pro se activará solo cuando Apple la confirme.'); return; }
    await appleSync(r);
    await loadAll(); render();
    if (isPro()) { haptic('success'); track('pro_active', { store: 'apple' }); toast('¡Ya eres Pro! Gracias por apoyar 3678%.', 'good'); }
    else toast(ERR.compra_invalida);
  } catch (e) {
    toast(e instanceof AppError ? e.message : ERR.apple_error);
  } finally {
    ui.busy.pro = false;
    if (ui.sheet === sh) renderSheet();
  }
}
async function appleRestore(sh) {
  if (ui.busy.pro) return;
  ui.busy.pro = true; renderSheet();
  try {
    const list = await iap().restore();
    for (const t of list) await appleSync(t).catch(() => null);
    await loadAll(); render();
    toast(isPro() ? 'Compras restauradas: eres Pro.' : 'No hay ninguna suscripción activa con esta cuenta de Apple.');
  } catch { toast(ERR.apple_error); }
  finally { ui.busy.pro = false; if (ui.sheet === sh) renderSheet(); }
}
// Al abrir la app de iPhone: reenvía al servidor lo vigente y lo pendiente (renovaciones, compras a medias)
let appleBooted = false;
function appleBootSync() {
  const a = iap();
  if (!a || DEMO || !api.hasSession() || appleBooted) return;
  appleBooted = true;
  a.onTransaction(t => appleSync(t).then(() => quiet(loadAll().then(render))).catch(() => {}));
  a.entitlements()
    .then(list => Promise.all(list.map(t => appleSync(t).catch(() => null))))
    .then(res => { if (res.some(r => r && r.changed)) quiet(loadAll().then(render)); })
    .catch(() => {});
}
function sheetProApple(sh) {
  const pro = isPro();
  const plan = sh.plan === 'month' ? 'month' : 'year';
  const products = ui.appleProducts;
  if (!products) loadAppleProducts(sh);
  const byKey = k => (products || []).find(p => p.id === APPLE_IDS[k]);
  const trialOf = p => p && p.introEligible && p.introFree && p.introDays ? p.introDays + ' días gratis' : null;
  const per = k => k === 'year' ? 'al año' : 'al mes';
  const opt = (k, title) => {
    const p = byKey(k);
    return h('button', { type: 'button', class: 'pro-plan', 'aria-pressed': plan === k ? 'true' : 'false', disabled: !p, onclick: () => { sh.plan = k; renderSheet(); } },
      h('span', { class: 'mono-label' }, title), h('b', { class: 'num' }, p ? p.displayPrice : '…'), h('span', { class: 'small faint' }, per(k)),
      trialOf(p) ? h('span', { class: 'pro-trial' }, trialOf(p)) : null);
  };
  const appleSub = S.sub && S.sub.provider === 'apple';
  const end = S.sub && S.sub.current_period_end ? dateLabel(dk(new Date(S.sub.current_period_end))) : '';
  let cta;
  if (pro) {
    cta = appleSub
      ? btn('Gestionar suscripción', () => iap().manage().catch(() => {}), { cls: 'block', ico: 'ajustes' })
      : h('p', { class: 'small muted', style: 'text-align:center' }, 'Tu Pro se contrató en la web de 3678% y se gestiona allí, con la misma cuenta.');
  } else if (!products) {
    cta = btn('Cargando planes…', null, { cls: 'block', busy: true });
  } else if (!products.length) {
    cta = h('div', { class: 'notice info', role: 'status' }, 'No se han podido cargar los planes de Apple. Comprueba la conexión e inténtalo más tarde.');
  } else {
    const p = byKey(plan);
    cta = btn(trialOf(p) ? 'Probar ' + trialOf(p) : 'Suscribirme por ' + (p ? p.displayPrice : '') + ' ' + per(plan),
      () => p && applePurchase(sh, p.id), { cls: 'block', ico: 'chispa', busy: ui.busy.pro, disabled: !p });
  }
  const reason = proReason(sh.reason);
  return [head('3678% Pro'),
    reason && !pro ? h('div', { class: 'pro-reason' }, reason) : null,
    h('div', { class: 'pro-hero' },
      h('span', { class: 'mono-label' }, pro ? 'Eres Pro' : 'Para quien va en serio con su 1%'),
      h('p', { class: 'pro-lead' }, pro ? 'Gracias por apoyar 3678%.' + (end ? ' Próxima renovación: ' + end + '.' : '') : 'Más IA y más margen para tu racha. Lo que ya usas sigue siendo gratis.')),
    proFeatureList(),
    pro ? null : h('div', { class: 'pro-plans', role: 'group', 'aria-label': 'Plan' }, opt('month', 'Mensual'), opt('year', 'Anual')),
    cta,
    pro ? null : btn('Restaurar compras', () => appleRestore(sh), { cls: 'block ghost', busy: ui.busy.pro }),
    sh.reason && !pro ? btn('Ahora no', () => { if (sh.onSkip) sh.onSkip(); else closeSheet(); }, { cls: 'block ghost' }) : null,
    h('p', { class: 'small faint', style: 'text-align:center' },
      'Suscripción con renovación automática. Se cobra a tu cuenta de Apple al confirmar y se renueva al mismo precio salvo que la canceles al menos 24 horas antes del final del periodo. Gestiónala o cancélala en Ajustes > tu nombre > Suscripciones. ',
      h('a', { href: APPLE_EULA, target: '_blank', rel: 'noopener' }, 'Términos de uso'), ' · ',
      h('a', { href: PRIVACY_URL, target: '_blank', rel: 'noopener' }, 'Privacidad'))];
}

function sheetPro(sh) {
  if (iap()) return sheetProApple(sh);
  const plan = sh.plan || 'year';
  const pro = isPro();
  const save = Math.round((1 - PRO.year / (PRO.month * 12)) * 100);
  const opt = (k, title, price, per, note, trial) => h('button', { type: 'button', class: 'pro-plan', 'aria-pressed': plan === k ? 'true' : 'false', onclick: () => { sh.plan = k; renderSheet(); } },
    h('span', { class: 'mono-label' }, title), h('b', { class: 'num' }, price), h('span', { class: 'small faint' }, per),
    trial ? h('span', { class: 'pro-trial' }, trial) : null, note ? h('em', { class: 'pro-save' }, note) : null);
  const reason = proReason(sh.reason);
  const failed = pro && payFailed() && !storeBuild() ? h('div', { class: 'notice bad', role: 'status' }, h('b', null, 'No hemos podido cobrar tu renovación.'),
    h('div', { class: 'small muted', style: 'margin-top:2px' }, 'Stripe lo reintentará unos días y mientras tanto sigues siendo Pro. Actualiza tu tarjeta en «Gestionar suscripción» para no perderlo.')) : null;
  const soon = sh.soon ? h('div', { class: 'notice info', role: 'status' }, h('b', null, 'Pagos activándose muy pronto.'), h('div', { class: 'small muted', style: 'margin-top:2px' }, 'Aún no se puede contratar Pro. Mientras tanto, todo lo demás sigue gratis.')) : null;
  let cta;
  if (DEMO) {
    cta = btn(pro ? 'Salir de la vista Pro (demo)' : 'Previsualizar Pro (demo)', () => { store.set('p3678_demo_pro', !pro); toast(pro ? 'Vista Free' : 'Vista Pro activada (solo demo)'); render(); renderSheet(); }, { cls: 'block' + (pro ? ' ghost' : ''), ico: 'chispa' });
  } else if (pro && storeBuild()) {
    cta = h('p', { class: 'small muted', style: 'text-align:center' }, 'Tu suscripción se gestiona desde la web de 3678%, con la misma cuenta.');
  } else if (pro) {
    cta = btn('Gestionar suscripción', () => proGo(sh, 'portal'), { cls: 'block', ico: 'ajustes', busy: ui.busy.pro });
  } else {
    cta = btn(
      plan === 'year' ? (trialEligible() ? 'Probar ' + PRO.trial + ' días gratis' : 'Suscribirme por ' + eur(PRO.year) + '/año')
        : plan === 'life' ? 'Desbloquear para siempre · ' + eur(PRO.life)
        : 'Suscribirme por ' + eur(PRO.month) + '/mes',
      () => { track('pro_cta', { plan }); proGo(sh, 'checkout', plan === 'year' ? 'annual' : plan === 'life' ? 'lifetime' : 'monthly'); },
      { cls: 'block', ico: 'chispa', busy: ui.busy.pro }
    );
  }
  const end = S.sub && S.sub.current_period_end ? dateLabel(dk(new Date(S.sub.current_period_end))) : '';
  return [head('3678% Pro'),
    reason && !pro ? h('div', { class: 'pro-reason' }, reason) : null,
    h('div', { class: 'pro-hero' },
      h('span', { class: 'mono-label' }, pro ? 'Eres Pro' : 'Para quien va en serio con su 1%'),
      h('p', { class: 'pro-lead' }, pro
        ? (S.sub && S.sub.status === 'trialing' ? 'Estás en la prueba gratuita' + (end ? ' hasta el ' + end : '') + '.' : 'Gracias por apoyar 3678%.' + (end ? ' Próxima renovación: ' + end + '.' : ''))
        : 'Más IA y más margen para tu racha. Lo que ya usas sigue siendo gratis.')),
    proFeatureList(),
    pro ? null : h('div', { class: 'pro-plans', role: 'group', 'aria-label': 'Plan' },
      opt('month', 'Mensual', eur(PRO.month), 'al mes'),
      opt('year', 'Anual', eur(PRO.year), 'al año · ' + eur(PRO.year / 12) + '/mes', '−' + save + '%', trialEligible() ? PRO.trial + ' días gratis' : null),
      h('button', { type: 'button', class: 'pro-plan pro-life', 'aria-pressed': plan === 'life' ? 'true' : 'false', onclick: () => { sh.plan = 'life'; renderSheet(); } },
        h('div', { style: 'display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%' },
          h('span', { class: 'mono-label' }, 'Founder · De por vida'),
          h('span', { class: 'pro-save' }, 'Pago único · Sin cuotas')),
        h('b', { class: 'num' }, eur(PRO.life)),
        h('span', { class: 'small faint' }, 'Acceso Pro permanente + 3 comodines extra'))),
    failed,
    soon,
    cta,
    sh.reason && !pro ? btn('Ahora no', () => { if (sh.onSkip) sh.onSkip(); else closeSheet(); }, { cls: 'block ghost' }) : null,
    h('p', { class: 'small faint', style: 'text-align:center' }, DEMO
      ? 'Modo demo: no se cobra nada; el interruptor solo cambia la vista.'
      : pro ? (storeBuild() ? '' : 'Cambia de plan, actualiza el pago o cancela desde «Gestionar suscripción».')
        : 'Precios con IVA incluido. Pago seguro con Stripe. Cancela cuando quieras desde «Gestionar suscripción».')];
}

// ─── Informe semanal IA (Pro) ────────────────────────────────────────────────
function informeCard(compact) {
  const pro = isPro();
  return h('button', { type: 'button', class: 'card perfil-settings-btn' + (compact ? ' informe-row' : ''), onclick: () => pro ? openSheet({ type: 'informe' }) : openPro('informe') },
    h('span', { class: 'aico', vars: { '--c': 'var(--accent)' } }, icon(pro ? 'sube' : 'candado')),
    h('div', { style: 'flex:1;min-width:0;text-align:left' },
      h('div', { class: 'card-name' }, 'Informe semanal IA', pro ? null : h('span', { class: 'pro-badge pro-lock' }, 'PRO')),
      h('div', { class: 'small faint' }, pro ? (S.analysis ? 'Último: ' + dateLabel(dk(new Date(S.analysis.created_at))) : 'Genera el primero') : 'Tu semana analizada por la IA · solo Pro')),
    h('span', { class: 'area-arr', 'aria-hidden': 'true' }, '›'));
}
function sheetInforme() {
  const an = S.analysis, d = an && an.data;
  const name = id => { const a = areaById(id); return a ? a.name : 'Habilidad'; };
  const gen = btn(an ? 'Generar informe nuevo' : 'Generar mi informe', () => act('informe', () => api.ia('informe'), { ok: 'Informe listo' }).catch(() => {}).then(() => { if (ui.sheet && ui.sheet.type === 'informe') renderSheet(); }), { cls: 'block', ico: 'chispa', busy: ui.busy.informe });
  if (!d) return [head('Informe semanal IA'), emptyBox('Aún no tienes informe', 'La IA analiza tus últimos 7 días: qué va bien, qué habilidad se queda atrás y en qué centrarte.'), gen];
  return [head('Informe semanal IA'),
    h('div', { class: 'informe' },
      h('span', { class: 'mono-label' }, dateLabel(dk(new Date(an.created_at))) + ' · ' + (d.diasCumplidos || 0) + '/7 días cumplidos'),
      d.resumen ? h('p', null, d.resumen) : null,
      d.descuidadoId ? h('div', { class: 'notice info' }, h('b', null, 'Se queda atrás: ' + name(d.descuidadoId)), d.motivo ? h('div', { class: 'small muted', style: 'margin-top:2px' }, d.motivo) : null) : null,
      d.prioridades && d.prioridades.length ? h('div', null, h('span', { class: 'label' }, 'Prioridades'),
        h('ol', null, d.prioridades.map(p => h('li', null, h('b', null, name(p.areaId) + ': '), p.accion)))) : null,
      d.foco ? h('div', { class: 'notice' }, h('b', null, 'Foco de la semana: '), d.foco) : null),
    gen];
}

// ─── Referidos (?ref=usuario) ────────────────────────────────────────────────
// Se guarda el padrino al llegar por enlace y se reclama al arrancar y al cumplir un día:
// el servidor premia (+1 comodín a cada uno) cuando el invitado cumple su primer día.
function claimRef() {
  const ref = store.get('p3678_ref', null);
  if (!ref || DEMO || !S.me) return;
  api.claimReferral(ref).then(r => {
    if (!r || !r.ok || r.cap) { store.del('p3678_ref'); return; }
    if (r.rewarded) { store.del('p3678_ref'); toast('+1 comodín por venir invitado. ¡Bienvenido!', 'good'); refreshSoon(400); }
  }).catch(() => {});
}
function referralCard() {
  const link = appUrl() + '?ref=' + encodeURIComponent(S.me.username);
  const text = 'Mejora un 1% cada día conmigo en 3678%: ' + link;
  return h('section', { class: 'card ref-card' },
    h('div', { class: 'card-head' }, h('span', { class: 'aico', vars: { '--c': 'var(--accent)' } }, icon('gente')),
      h('div', { style: 'flex:1;min-width:0' }, h('div', { class: 'card-name' }, 'Invita a un amigo → +1 comodín'),
        h('div', { class: 'small faint' }, 'Cuando cumpla su primer día, ganáis un comodín cada uno (máx. 5 al mes).'))),
    h('div', { class: 'actions' },
      btn('Copiar enlace', () => { track('ref_copy'); copyText(link); }, { cls: 'ghost sm', ico: 'copiar' }),
      navigator.share ? btn('Compartir', () => { track('ref_share'); navigator.share({ title: '3678%', text }).catch(() => {}); }, { cls: 'ghost sm', ico: 'compartir' }) : null));
}

// ─── Legal: privacidad, términos y RGPD ──────────────────────────────────────
// Texto base: revisar con asesoría legal antes de cobrar (Pro). El email de contacto sale de config.js.
function sheetLegal(sh) {
  const tab = sh.tab || 'privacidad';
  const contact = CFG.contactEmail || 'el email de contacto indicado en la ficha de la app';
  const p = (...c) => h('p', { class: 'small muted' }, ...c);
  const item = (t, ...d) => h('div', { class: 'fb' }, h('b', null, t), h('span', { class: 'muted' }, ...d));
  const tabs = [['privacidad', 'Privacidad'], ['terminos', 'Términos'], ['rgpd', 'RGPD'], ['ia', 'IA']];
  const body = {
    privacidad: [
      item('Responsable', 'El titular de 3678%. Contacto para cualquier tema de privacidad: ', contact, '.'),
      item('Qué datos tratamos', 'Email y contraseña (cifrada), tu nombre en la liga y color, habilidades, hábitos, misiones, registros y su XP, ligas y castigos, la suscripción a avisos del dispositivo y eventos de uso básicos (p. ej. «abrió la app», «cumplió el día») sin cookies de terceros ni publicidad.'),
      item('Para qué', 'Darte el servicio (calcular tu progreso, la liga y los avisos), puntuar con IA lo que registras y medir de forma agregada qué partes de la app funcionan.'),
      item('Base legal', 'Ejecución del contrato al usar la app (art. 6.1.b RGPD); interés legítimo para la medición de uso propia (art. 6.1.f); tu consentimiento para las notificaciones, que puedes retirar cuando quieras.'),
      item('Quién lo ve', 'Tus amigos de liga ven tu nombre, XP, índice, racha, hábitos y misiones cumplidos y la habilidad (no el texto) de tus registros. Nadie más, salvo los proveedores que lo alojan o procesan.'),
      item('Dónde se guarda', 'En Supabase, en la Unión Europea (Irlanda).'),
      item('Cuánto tiempo', 'Mientras tengas cuenta. Al borrarla se eliminan tu perfil, historial, participación en ligas y eventos de uso.'),
      item('Edad mínima', '14 años (art. 7 LOPDGDD).')],
    terminos: [
      item('El servicio', '3678% es una app gratuita para seguir hábitos y competir con amigos. Se ofrece «tal cual», sin garantía de disponibilidad continua.'),
      item('Tu cuenta', 'Eres responsable de lo que registras. No subas datos de terceros ni contenido ilegal u ofensivo. Podemos suspender cuentas que abusen del servicio o de otros usuarios.'),
      item('La liga y la ruleta', 'Los castigos son un juego entre amigos y totalmente voluntarios. No propongas nada peligroso, ilegal, humillante ni que suponga un gasto que alguien no quiera asumir.'),
      item('La IA', 'Las puntuaciones de la IA son orientativas y pueden equivocarse. No son consejo médico, psicológico ni profesional.'),
      item('3678% Pro', `Cuando esté disponible: ${eur(PRO.month)}/mes o ${eur(PRO.year)}/año, IVA incluido, con ${PRO.trial} días de prueba gratis. Se renueva hasta que canceles. Como consumidor en la UE tienes 14 días de desistimiento desde la contratación.`),
      item('Cambios', 'Si cambian estos términos de forma relevante te avisaremos en la app.')],
    rgpd: [
      p('Puedes ejercer en cualquier momento tus derechos de acceso, rectificación, supresión, oposición, limitación y portabilidad.'),
      item('Desde la app, al momento', 'Exportar datos (Ajustes → Cuenta) te da una copia en JSON (portabilidad). Borrar cuenta elimina tus datos para siempre (supresión). El nombre y el color se cambian en Ajustes (rectificación).'),
      item('Por email', 'Para el resto de derechos escribe a ', contact, '. Respondemos en el plazo legal de un mes.'),
      item('Reclamar', 'Si crees que no hemos tratado bien tus datos, puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es).')],
    ia: [
      p('Para puntuar tus registros y misiones y sugerirte hábitos, el texto que escribes se envía a un proveedor de IA. Se usa el primero que responda de esta cadena:'),
      item('Proveedores', 'Groq, Google (Gemini) y OpenRouter. Pueden procesar los datos fuera de la UE, sobre todo en EE. UU.'),
      item('Transferencia internacional', 'Se ampara en las garantías que ofrece cada proveedor (Marco de Privacidad de Datos UE-EE. UU. o cláusulas contractuales tipo de la Comisión Europea).'),
      item('Planes gratuitos', 'En sus niveles gratuitos, algunos proveedores pueden usar lo que envías para mejorar sus modelos. Por eso: no escribas datos de salud, datos sensibles ni datos de otras personas.'),
      item('Qué se envía', 'El texto del registro o la misión y el contexto de tus habilidades (nombre, objetivo, notas y actividad reciente). Nunca tu email, tu nombre de usuario ni tu contraseña.')]
  };
  return [head('Privacidad y términos'),
    h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Sección legal' }, tabs.map(([k, l]) =>
      h('button', { type: 'button', role: 'tab', 'aria-selected': tab === k ? 'true' : 'false', 'aria-pressed': tab === k ? 'true' : 'false', onclick: () => { sh.tab = k; renderSheet(); } }, l))),
    h('div', { class: 'fields legal-body', role: 'tabpanel' }, body[tab]),
    h('p', { class: 'small faint' }, 'Última actualización: diciembre de 2026.'),
    btn('Entendido', closeSheet, { cls: 'block ghost' })];
}

// ─── Acceso: landing de producto ─────────────────────────────────────────────
// Lo primero que ve alguien que llega por un enlace: qué es, por qué funciona y un CTA claro.
// En móvil el formulario se despliega al pulsar «Empezar gratis»/«Ya tengo cuenta»; en escritorio va fijo a la derecha.
function openAuth(mode) {
  ui.authMode = mode; ui.authOpen = true; ui.authErr = ''; ui.authMsg = '';
  if (mode === 'up') track('landing_cta');
  render();
  requestAnimationFrame(() => {
    const panel = document.getElementById('acceso'), em = document.getElementById('au-email');
    if (panel && matchMedia('(max-width: 879px)').matches) panel.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
    if (em) em.focus({ preventScroll: true });
  });
}
// Mini maquetas de producto para los bloques de valor (decorativas: el texto de la tarjeta ya lo explica)
function lpDemoIa() {
  return h('div', { class: 'lp-demo lp-ia', 'aria-hidden': 'true' },
    h('div', { class: 'lp-ia-in' }, '«Corrí 5 km a ritmo suave y estiré 10 min»'),
    h('div', { class: 'lp-ia-out' },
      h('span', { class: 'lp-ia-tag' }, icon('carrera'), 'Cuerpo'),
      h('span', { class: 'lp-ia-xp num' }, '+24 XP')),
    h('div', { class: 'lp-ia-bar' }, h('i')));
}
function lpDemoLiga() {
  const rows = [['Lucía', 0, '+41%'], ['Tú', 2, '+38%'], ['Marcos', 1, '+12%']];
  return h('div', { class: 'lp-demo lp-liga', 'aria-hidden': 'true' },
    h('div', { class: 'lp-liga-rows' }, rows.map(([n, c, v], i) => h('div', { class: 'lp-liga-row' + (n === 'Tú' ? ' me' : '') },
      h('span', { class: 'num' }, i + 1), h('i', { vars: { '--c': PALETTE[c] } }), h('b', null, n), h('span', { class: 'num' }, v)))),
    s('svg', { class: 'lp-wheel', viewBox: '0 0 40 40' },
      [0, 1, 2, 3, 4, 5].map(i => s('path', { d: `M20 20L${20 + 18 * Math.cos(i * Math.PI / 3)} ${20 + 18 * Math.sin(i * Math.PI / 3)}A18 18 0 0 1 ${20 + 18 * Math.cos((i + 1) * Math.PI / 3)} ${20 + 18 * Math.sin((i + 1) * Math.PI / 3)}Z`, fill: PALETTE[i] })),
      s('circle', { cx: 20, cy: 20, r: 4, fill: '#fff' })));
}
function lpDemoMapa() {
  // Patrón fijo (no aleatorio) para que no cambie en cada repintado
  const st = i => i > 76 ? 'fut' : [9, 23, 41, 62].includes(i) ? 'miss' : [24, 63].includes(i) ? 'frozen' : 'met';
  return h('div', { class: 'lp-demo lp-mapa', 'aria-hidden': 'true' },
    Array.from({ length: 84 }, (_, i) => h('i', { class: st(i) })));
}
function viewAuth() {
  const mode = ui.authMode;
  const open = ui.authOpen || mode === 'reset' || !!ui.authErr || !!ui.authMsg;
  const email = h('input', { type: 'email', id: 'au-email', autocomplete: 'email', required: true, placeholder: 'tu@email.com', value: ui.authEmail, oninput: e => { ui.authEmail = e.target.value; } });
  const pass = h('input', { type: 'password', id: 'au-pass', autocomplete: mode === 'up' ? 'new-password' : 'current-password', required: mode !== 'reset', minlength: 6, placeholder: 'Mínimo 6 caracteres' });
  const showPw = h('button', { type: 'button', class: 'link', style: 'align-self:flex-end;margin-top:-6px', onclick: () => { pass.type = pass.type === 'password' ? 'text' : 'password'; showPw.textContent = pass.type === 'password' ? 'Mostrar contraseña' : 'Ocultar contraseña'; } }, 'Mostrar contraseña');
  const submit = async e => {
    e.preventDefault();
    ui.authErr = ''; ui.authMsg = '';
    const em = email.value.trim(), pw = pass.value;
    ui.busy.auth = true; render();
    try {
      if (mode === 'reset') { await api.recover(em); ui.authMsg = 'Si existe una cuenta con ese email, te hemos enviado un enlace para cambiar la contraseña.'; }
      else if (mode === 'up') {
        const r = await api.signUp(em, pw);
        if (r === 'confirm') ui.authMsg = 'Cuenta creada. Abre el enlace que te hemos enviado por email para activarla y vuelve aquí.';
        else { await boot(); return; }
      } else { await api.signIn(em, pw); await boot(); return; }
    } catch (err) { ui.authErr = err.message || 'No se ha podido completar.'; }
    finally { ui.busy.auth = false; }
    render();
  };
  const setMode = m => { ui.authMode = m; ui.authErr = ''; ui.authMsg = ''; render(); };
  const feat = (cls, ic, title, text, demo) => h('article', { class: 'lp-feat ' + cls },
    demo,
    h('div', { class: 'lp-feat-txt' },
      h('span', { class: 'lp-feat-ico' }, icon(ic)),
      h('h3', null, title),
      h('p', null, text)));
  const qDays = ui.lpDays || 7;
  const qFocus = ui.lpFocus != null ? ui.lpFocus : 0;
  const qWeeks = 52;
  const qUp = Math.round(qDays * qWeeks);
  const qDown = Math.round((7 - qDays) * qWeeks * 0.25);
  const qIdx = Math.pow(1.01, qUp) * Math.pow(0.99, qDown);
  const quiz = h('div', { class: 'lp-quiz' },
    h('div', { class: 'lp-quiz-top' },
      h('span', { class: 'mono-label' }, 'Calcula tu año en 10 s'),
      h('b', { class: 'num up' }, 'En 1 año: ' + pct(qIdx) + '%')),
    h('div', { class: 'lp-quiz-row' },
      h('span', { class: 'small faint' }, 'Días por semana:'),
      h('div', { class: 'seg', role: 'group', 'aria-label': 'Días por semana' },
        [3, 5, 7].map(d => h('button', { type: 'button', 'aria-pressed': qDays === d ? 'true' : 'false', onclick: () => { ui.lpDays = d; render(); } }, d + 'd')))),
    h('div', { class: 'tags', style: 'margin:0;padding:0' },
      [0, 1, 2, 6].map(i => h('button', { type: 'button', 'aria-pressed': qFocus === i ? 'true' : 'false', onclick: () => { ui.lpFocus = i; ui.obPick = [i]; render(); } }, aico(TEMPLATES[i]), TEMPLATES[i].name))));
  return [h('div', { class: 'lp' },
    h('header', { class: 'lp-hero lp-in' },
      h('div', { class: 'lp-brand' }, h('span', { class: 'auth-mark', 'aria-label': '3678 por ciento' }, '3678', h('span', null, '%'))),
      h('span', { class: 'lp-badge', 'aria-label': '1,01 elevado a 365 es igual a más 3678 por ciento' },
        h('span', { class: 'lp-badge-dot' }), h('span', null, '1,01', h('sup', null, '365'), ' = ', h('b', null, '+3.678%'))),
      h('h1', { class: 'lp-title' }, 'Mejora un 1% cada día.', h('br'), h('span', null, 'En un año, eres otro.')),
      h('p', { class: 'lp-lead' }, 'Retos diarios, misiones puntuadas con IA y una liga mensual con tus amigos. Cada día que cumples, tu índice sube un 1%. Cada día que fallas, baja.'),
      quiz,
      h('div', { class: 'lp-ctas' },
        btn('Guardar mi plan y empezar gratis', () => { if (!ui.obPick.length) ui.obPick = [qFocus]; openAuth('up'); }, { cls: 'lp-cta', ico: 'sube' }),
        h('button', { type: 'button', class: 'lp-login', onclick: () => openAuth('in') }, 'Ya tengo cuenta')),
      h('p', { class: 'trust lp-trust' }, 'Gratis · sin anuncios · datos en la UE')),
    h('section', { id: 'acceso', class: 'lp-panel' + (open ? ' open' : ''), 'aria-label': 'Acceso' },
      h('h2', { class: 'auth-title' }, mode === 'up' ? 'Empieza tu año' : mode === 'reset' ? 'Recupera tu cuenta' : 'Vuelve a tu curva'),
      h('form', { class: 'fields', onsubmit: submit },
        mode !== 'reset' ? h('div', { class: 'seg', role: 'group', 'aria-label': 'Modo' },
          h('button', { type: 'button', 'aria-pressed': mode === 'up' ? 'true' : 'false', onclick: () => setMode('up') }, 'Crear cuenta'),
          h('button', { type: 'button', 'aria-pressed': mode === 'in' ? 'true' : 'false', onclick: () => setMode('in') }, 'Entrar')) : h('div', { class: 'sec-title' }, 'Recuperar contraseña'),
        field('Email', email, 'au-email'),
        mode !== 'reset' ? [field('Contraseña', pass, 'au-pass'), showPw] : null,
        ui.authErr ? h('div', { class: 'err', role: 'alert' }, ui.authErr) : null,
        ui.authMsg ? h('div', { class: 'notice good', role: 'status' }, ui.authMsg) : null,
        btn(mode === 'in' ? 'Entrar' : mode === 'up' ? 'Crear cuenta gratis' : 'Enviar enlace', null, { type: 'submit', cls: 'block', busy: ui.busy.auth }),
        h('button', { type: 'button', class: 'link', onclick: () => setMode(mode === 'reset' ? 'in' : 'reset') }, mode === 'reset' ? 'Volver' : 'He olvidado la contraseña')),
      h('p', { class: 'trust legal-note' }, mode === 'up' ? 'Al crear la cuenta aceptas los ' : 'Consulta los ',
        h('button', { type: 'button', class: 'link', onclick: () => openSheet({ type: 'legal', tab: 'terminos' }) }, 'Términos'), ' y la ',
        h('button', { type: 'button', class: 'link', onclick: () => openSheet({ type: 'legal', tab: 'privacidad' }) }, 'Privacidad'), '.')),
    h('div', { class: 'lp-curve lp-in' }, yearCurves()),
    h('section', { class: 'lp-feats', 'aria-label': 'Qué incluye' },
      feat('lp-in', 'chispa', 'La IA puntúa tu esfuerzo', 'Cuenta lo que has hecho con tus palabras. La IA lo convierte en XP según el esfuerzo real, no por marcar casillas.', lpDemoIa()),
      feat('lp-in', 'trofeo', 'Liga con Ruleta de castigos', 'Compite cada mes con hasta 8 amigos. Quien quede último gira la ruleta y cumple el castigo que votasteis.', lpDemoLiga()),
      feat('lp-in', 'bandera', 'Tu año, día a día', 'Un mapa de 365 casillas: cumplido, fallado o salvado por un comodín. Ver la cadena crecer engancha.', lpDemoMapa())),
    h('section', { class: 'lp-final lp-in' },
      h('h2', null, 'Tu día 1 empieza hoy.'),
      h('p', { class: 'muted' }, 'Tarda menos de un minuto. Sin tarjeta.'),
      btn('Empezar gratis', () => openAuth('up'), { cls: 'lp-cta', ico: 'sube' })))];
}

// ─── Bienvenida en 3 pasos ───────────────────────────────────────────────────
// 1) habilidades → 2) retos iniciales sugeridos (para que el día 1 no esté vacío) → 3) proyección + Pro.
// Nada se guarda hasta el final: en cuanto existe una habilidad, la app sale de la bienvenida.
const obHabitKey = (i, j) => i + ':' + j;
const OB_MAX_RETOS = 8; // mismo tope que el servidor (demasiados_habitos)
function obSteps(n) {
  return h('div', { class: 'ob-steps', 'aria-label': 'Paso ' + n + ' de 3' },
    h('span', { class: 'mono-label' }, 'Paso ' + n + ' de 3'),
    h('div', { class: 'ob-dots' }, [1, 2, 3].map(k => h('i', { class: k <= n ? 'on' : '' }))));
}
function obGo(step) { ui.obStep = step; render(); window.scrollTo(0, 0); }
function finishOnboarding(withPro) {
  return act('ob2', async () => {
    if (!ui.obPick.length) throw new AppError('Elige al menos una habilidad.');
    await api.updateProfile(S.me.username, S.me.color, DAY_GOAL);
    let pos = 0, retos = 0;
    for (const i of [...ui.obPick].sort((a, b) => a - b)) {
      const t = TEMPLATES[i];
      const area = await api.saveArea({ name: t.name, icon: t.icon, color: t.color, goal: '', context: '', position: pos++ });
      // Un reto que falle no bloquea la entrada: la habilidad ya existe y se puede añadir después
      for (const [j, [title, xp, unit, target]] of t.habits.entries()) {
        if (!area || !area.id || retos >= OB_MAX_RETOS || !ui.obHabits.includes(obHabitKey(i, j))) continue;
        try { await api.saveHabit({ area_id: area.id, title, xp, days: 127, freq_unit: unit || null, freq_target: target || null }); retos++; } catch { /* sigue */ }
      }
    }
    return retos;
  }).then(retos => {
    track('onboarding_done', { areas: ui.obPick.length, retos, pro: !!withPro });
    ui.obStep = 1;
    // Día 1 con retos: se abre en Hoy, donde están listos para marcar
    pickStartTab(); render();
    openPendingJoin();
    if (withPro) openPro('onboarding');
  }).catch(() => {});
}
function viewOnboarding() {
  if (!S.me) {
    const nm = h('input', { type: 'text', id: 'ob-name', maxlength: 20, autocomplete: 'nickname', placeholder: 'Ej.: Pablo' });
    return [h('div', { class: 'auth' },
      h('div', null, h('div', { class: 'auth-mark', style: 'font-size:56px' }, '3678', h('span', null, '%')), h('p', { class: 'formula' }, 'Primero, ¿cómo te llaman tus amigos?')),
      h('form', { class: 'fields', onsubmit: e => { e.preventDefault(); const v = nm.value.trim(); if (v.length < 2) return toast('Al menos 2 letras'); act('ob', () => api.createProfile(v)).catch(() => {}); } },
        field('Nombre en la liga', nm, 'ob-name'),
        btn('Continuar', null, { type: 'submit', cls: 'block', busy: ui.busy.ob })),
      DEMO ? h('div', { class: 'notice info' }, 'Estás en modo demo: todo se guarda en este navegador. ', h('button', { type: 'button', class: 'link', onclick: async () => { api.seed('Alex'); await loadAll(); render(); window.scrollTo(0, 0); } }, 'Cargar un ejemplo con 4 semanas de datos')) : null)];
  }
  const step = ui.obStep || 1;
  const picked = [...ui.obPick].sort((a, b) => a - b);

  if (step === 1) return [h('div', { class: 'auth ob' },
    obSteps(1),
    h('div', null, h('h1', { class: 'page-title' }, 'Elige tus habilidades'), h('p', { class: 'page-sub' }, 'Las partes de tu vida en las que quieres mejorar. Podrás cambiarlas cuando quieras.')),
    h('div', { class: 'templates', role: 'group', 'aria-label': 'Habilidades' }, TEMPLATES.map((t, i) => h('button', { type: 'button', 'aria-pressed': ui.obPick.includes(i) ? 'true' : 'false', onclick: () => { ui.obPick = ui.obPick.includes(i) ? ui.obPick.filter(x => x !== i) : [...ui.obPick, i]; render(); } }, aico(t), t.name))),
    h('div', { class: 'notice info' }, h('b', null, 'Meta diaria: ' + DAY_GOAL + ' XP'), h('div', { class: 'small muted', style: 'margin-top:2px' }, 'Igual para todos: llega a ' + DAY_GOAL + ' XP al día (~1 h de esfuerzo real) y tu progreso sube +1%.')),
    btn('Siguiente', () => {
      // Al entrar al paso 2 por primera vez, viene marcado el reto principal de cada habilidad
      if (!ui.obHabitsInit) { ui.obHabitsInit = true; ui.obHabits = TEMPLATES.map((_, i) => obHabitKey(i, 0)); }
      obGo(2);
    }, { cls: 'block', disabled: !ui.obPick.length }))];

  if (step === 2) {
    const rows = picked.flatMap(i => TEMPLATES[i].habits.map(([title, xp, unit, target], j) => ({ i, j, title, xp, unit, target, t: TEMPLATES[i], key: obHabitKey(i, j) })));
    const selRows = rows.filter(r => ui.obHabits.includes(r.key));
    // XP de un día tipo: los retos semanales cuentan en proporción a los días que tocan
    const xpSel = Math.round(selRows.reduce((a, r) => a + (r.unit === 'week' ? r.xp * r.target / 7 : r.xp), 0));
    const full = selRows.length >= OB_MAX_RETOS;
    const fill = Math.min(100, Math.round(xpSel / DAY_GOAL * 100));
    return [h('div', { class: 'auth ob' },
      obSteps(2),
      h('div', null, h('h1', { class: 'page-title' }, 'Tus primeros retos'), h('p', { class: 'page-sub' }, 'Sugerencias para que tu día 1 no empiece vacío. Desmarca las que no te encajen.')),
      h('div', { class: 'ob-retos', role: 'group', 'aria-label': 'Retos sugeridos' }, rows.map(r => {
        const on = ui.obHabits.includes(r.key);
        return h('button', { type: 'button', class: 'ob-reto', 'aria-pressed': on ? 'true' : 'false', disabled: !on && full ? true : null, onclick: () => { ui.obHabits = on ? ui.obHabits.filter(k => k !== r.key) : [...ui.obHabits, r.key]; render(); } },
          aico(r.t),
          h('span', { class: 'ob-reto-txt' }, h('b', null, r.title), h('span', { class: 'small faint' }, r.t.name + ' · ' + (r.unit === 'week' ? r.target + '× por semana' : 'cada día'))),
          h('span', { class: 'ob-reto-xp num' }, '+' + r.xp + ' XP'),
          h('span', { class: 'ob-check', 'aria-hidden': 'true' }, on ? icon('check') : null));
      })),
      h('div', { class: 'ob-meter' },
        h('div', { class: 'ob-meter-top' }, h('span', { class: 'mono-label' }, 'Tu día tipo'), h('b', { class: 'num' }, xpSel + ' / ' + DAY_GOAL + ' XP')),
        h('div', { class: 'meter' }, h('i', { style: 'width:' + fill + '%' })),
        full ? h('span', { class: 'small faint' }, 'Máximo ' + OB_MAX_RETOS + ' retos activos: desmarca uno para cambiarlo.') : null,
        h('span', { class: 'small faint' }, xpSel >= DAY_GOAL ? 'Con estos retos cumples tu día. Registra algo más con la IA y sumas extra.' : 'El resto lo sumas registrando lo que hagas: la IA lo puntúa.')),
      h('div', { class: 'ob-nav' },
        btn('Atrás', () => obGo(1), { cls: 'ghost' }),
        btn(selRows.length ? 'Siguiente' : 'Seguir sin retos', () => obGo(3))))];
  }

  // Paso 3: proyección a un año + oferta Pro honesta (la prueba es del plan anual)
  const marks = [[30, '1 mes'], [90, '3 meses'], [180, '6 meses'], [365, '1 año']];
  const maxV = Math.pow(1.01, 365);
  return [h('div', { class: 'auth ob' },
    obSteps(3),
    h('div', null, h('h1', { class: 'page-title' }, 'Tu año si cumples'), h('p', { class: 'page-sub' }, 'Llega a ' + DAY_GOAL + ' XP cada día y tu índice crece un 1% compuesto.')),
    h('section', { class: 'hero ob-proj' },
      h('span', { class: 'mono-label' }, 'Proyección · 1% diario'),
      h('div', { class: 'hero-num num' }, pct(maxV), h('small', null, '%')),
      h('div', { class: 'ob-bars' }, marks.map(([d, lbl]) => {
        const v = Math.pow(1.01, d);
        return h('div', { class: 'ob-bar' },
          h('span', { class: 'num' }, pct(v) + '%'),
          h('i', { style: 'height:' + Math.max(6, Math.round(Math.sqrt(v / maxV) * 100)) + '%' }),
          h('span', { class: 'mono-label' }, lbl));
      })),
      h('p', { class: 'hero-sub' }, picked.length + (picked.length === 1 ? ' habilidad' : ' habilidades') + ' · ' + ui.obHabits.filter(k => picked.includes(Number(k.split(':')[0]))).length + ' retos listos para empezar hoy.')),
    isPro() || storeBuild() ? null : h('section', { class: 'card ob-pro' },
      h('div', { class: 'card-head' },
        h('span', { class: 'aico', vars: { '--c': 'var(--accent)' } }, icon('chispa')),
        h('div', { style: 'flex:1;min-width:0' },
          h('div', { class: 'card-name' }, PRO.trial + ' días gratis de 3678', h('span', { class: 'pro-pct' }, '%'), ' Pro'),
          h('div', { class: 'small faint' }, 'Luego ' + eur(PRO.year) + '/año (' + eur(PRO.year / 12) + '/mes). Cancela cuando quieras.'))),
      h('ul', { class: 'ob-pro-list' },
        h('li', null, PRO.aiPro + ' análisis IA al día + Informe semanal'),
        h('li', null, '+2 comodines para proteger tu racha'),
        h('li', null, 'Temas exclusivos e insignia PRO')),
      btn('Probar ' + PRO.trial + ' días gratis', () => finishOnboarding(true), { cls: 'block ghost', ico: 'chispa', busy: ui.busy.ob2 })),
    btn('Empezar gratis', () => finishOnboarding(false), { cls: 'block', busy: ui.busy.ob2 }),
    btn('Atrás', () => obGo(2), { cls: 'block ghost' }))];
}

// ─── Hojas ───────────────────────────────────────────────────────────────────
let lastFocus = null, closeT = 0, flingNext = false;
const SHEET_OUT_MS = 180;
function openSheet(sh) {
  if (!isPro()) {
    if (sh.type === 'area' && !sh.area && S.areas.length >= PRO.areasFree) { openPro('max_areas'); return; }
    if (sh.type === 'habit' && !sh.habit && S.habits.length >= PRO.habitsFree) { openPro('max_retos'); return; }
    if (sh.type === 'league-add' && S.leagues.length >= PRO.leaguesFree) { openPro('multi_liga'); return; }
  }
  if (!ui.sheet) { lastFocus = document.activeElement; navPush({ sheet: 1 }); }
  ui.sheet = sh; renderSheet();
}
// Cierre con salida animada: el estado se limpia ya; el DOM se retira al acabar la animación.
// Si la hoja tenía entrada propia en el historial, se consume para que Atrás no la «reabra».
function closeSheet(fromHistory = false) {
  if (!ui.sheet) return;
  ui.sheet = null;
  if (fromHistory !== true) navPop();
  document.body.classList.remove('sheet-open');
  const scrim = document.querySelector('#sheet > .scrim');
  if (scrim && !reduceMotion()) {
    scrim.classList.add('closing');
    scrim.classList.toggle('flung', flingNext);
    scrim.inert = true;
    clearTimeout(closeT);
    closeT = setTimeout(() => { if (!ui.sheet) document.getElementById('sheet').replaceChildren(); }, SHEET_OUT_MS);
  } else renderSheet();
  flingNext = false;
  if (lastFocus && lastFocus.focus && lastFocus.isConnected) lastFocus.focus();
}
// Arrastre 1:1 desde el tirador: si se suelta lejos o rápido, se cierra; si no, vuelve a su sitio
function dragToClose(handle, panel, scrim, canClose) {
  let y0 = 0, t0 = 0, dy = 0, id = null;
  handle.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !canClose()) return;
    id = e.pointerId; y0 = e.clientY; t0 = performance.now(); dy = 0;
    panel.classList.add('dragging');
    try { handle.setPointerCapture(id); } catch { /* sin captura: el arrastre sigue funcionando */ }
  });
  handle.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    const d = e.clientY - y0;
    dy = d > 0 ? d : Math.max(-14, d * 0.2); // hacia arriba, resistencia
    panel.style.setProperty('--drag', dy + 'px');
    scrim.style.setProperty('--fade', String(1 - clamp(dy / (panel.offsetHeight || 1), 0, 1) * 0.6));
  });
  const end = e => {
    if (e.pointerId !== id) return;
    id = null;
    panel.classList.remove('dragging');
    const v = dy / Math.max(1, performance.now() - t0);
    if (dy > Math.min(140, panel.offsetHeight * 0.3) || (dy > 24 && v > 0.5)) { haptic('tap'); flingNext = true; closeSheet(); return; }
    panel.style.setProperty('--drag', '0px');
    scrim.style.removeProperty('--fade');
  };
  handle.addEventListener('pointerup', end);
  handle.addEventListener('pointercancel', end);
}
function renderSheet() {
  const root = document.getElementById('sheet');
  const sh = ui.sheet;
  document.body.classList.toggle('sheet-open', !!sh);
  clearTimeout(closeT);
  if (!sh) { root.replaceChildren(); return; }
  const builders = { area: sheetArea, habit: sheetHabit, manual: sheetManual, mission: sheetMission, confirm: sheetConfirm, levelup: sheetLevel, 'league-add': sheetLeagueAdd, join: sheetJoin, password: sheetPassword, rival: sheetRival, how: sheetHow, suggest: sheetSuggest, year: sheetYear, progress: sheetProgress, notif: sheetNotif, legal: sheetLegal, pro: sheetPro, informe: sheetInforme };
  const content = builders[sh.type](sh);
  const handle = h('div', { class: 'handle', 'aria-hidden': 'true' });
  const panel = h('div', { class: 'panel' + (sh.type === 'levelup' ? ' celebrate' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sheet-title' }, handle, content);
  panel.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const focusables = [...panel.querySelectorAll('button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])')];
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  const scrim = h('div', { class: 'scrim', onclick: e => { if (e.target === e.currentTarget && sh.type !== 'password') closeSheet(); } }, panel);
  // Si el contenido de la hoja se repinta (misma hoja), no se repite la animación de entrada
  const prev = root.firstElementChild;
  if (prev && prev.classList.contains('scrim') && !prev.classList.contains('closing') && prev.dataset.type === sh.type) scrim.classList.add('stay');
  scrim.dataset.type = sh.type;
  dragToClose(handle, panel, scrim, () => ui.sheet === sh && sh.type !== 'password');
  root.replaceChildren(scrim);
  const f = panel.querySelector('input,textarea,select') || panel.querySelector('button');
  if (f) setTimeout(() => f.focus(), 30);
}
const head = title => h('div', { class: 'panel-head' }, h('h2', { class: 'panel-title', id: 'sheet-title' }, title), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Cerrar', onclick: closeSheet }, icon('cerrar')));
// Solo cierra si sigue abierta la misma hoja (act puede haber abierto la de subida de nivel)
async function sheetRun(key, fn, opts) { const sh = ui.sheet; try { await act(key, fn, opts); if (ui.sheet === sh) closeSheet(); } catch { if (ui.sheet === sh) renderSheet(); } }

function sheetArea(sh) {
  const a = sh.area || {};
  const st = sh.st || (sh.st = { name: a.name || '', icon: a.icon || 'diana', color: a.color != null ? a.color : S.areas.length % 8, goal: a.goal || '', context: a.context || '', categories: Array.isArray(a.categories) ? [...a.categories] : [], catInput: '', del: false });
  const nm = h('input', { type: 'text', id: 'ar-name', maxlength: 30, value: st.name, placeholder: 'Ej.: Estudios', oninput: e => { st.name = e.target.value; } });
  const goal = h('textarea', { id: 'ar-goal', rows: 2, maxlength: 300, placeholder: 'Ej.: aprobar las finales de junio con media de 7', oninput: e => { st.goal = e.target.value; } }); goal.value = st.goal;
  const ctx = h('textarea', { id: 'ar-ctx', rows: 2, maxlength: 400, placeholder: 'Opcional: tu situación, horarios, limitaciones…', oninput: e => { st.context = e.target.value; } }); ctx.value = st.context;
  const addCat = () => {
    const v = st.catInput.trim().slice(0, 30);
    if (!v) return;
    if (st.categories.length >= 8) return toast('Máximo 8 categorías por habilidad');
    if (st.categories.some(c => c.toLowerCase() === v.toLowerCase())) { st.catInput = ''; renderSheet(); return; }
    st.categories.push(v); st.catInput = ''; renderSheet();
  };
  const catInp = h('input', { type: 'text', id: 'ar-cat', maxlength: 30, value: st.catInput, placeholder: 'Ej.: Mates, Física, Inglés…', oninput: e => { st.catInput = e.target.value; }, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); addCat(); } } });
  const save = () => {
    if (!st.name.trim()) return toast('Ponle un nombre');
    if (st.catInput.trim() && st.categories.length < 8 && !st.categories.some(c => c.toLowerCase() === st.catInput.trim().toLowerCase())) st.categories.push(st.catInput.trim().slice(0, 30));
    sheetRun('area', () => api.saveArea({ id: a.id, name: st.name.trim(), icon: st.icon, color: st.color, goal: st.goal.trim(), context: st.context.trim(), categories: st.categories, position: a.id ? a.position : S.areas.length }));
  };
  return [head(a.id ? 'Editar habilidad' : 'Nueva habilidad'),
    h('div', { class: 'fields' },
      field('Nombre', nm, 'ar-name'),
      h('div', null, h('span', { class: 'label' }, 'Icono'), h('div', { class: 'pick', role: 'group', 'aria-label': 'Icono' }, AREA_ICONS.map(ic => h('button', { type: 'button', 'aria-label': ic, 'aria-pressed': st.icon === ic ? 'true' : 'false', onclick: () => { st.icon = ic; renderSheet(); } }, icon(ic))))),
      h('div', null, h('span', { class: 'label' }, 'Color'), h('div', { class: 'pick', role: 'group', 'aria-label': 'Color' }, PALETTE.map((c, i) => h('button', { type: 'button', class: 'sw', vars: { '--c': c }, 'aria-label': 'Color ' + (i + 1), 'aria-pressed': st.color === i ? 'true' : 'false', onclick: () => { st.color = i; renderSheet(); } })))),
      field('Objetivo a largo plazo', goal, 'ar-goal'),
      field('Contexto para la IA', ctx, 'ar-ctx'),
      h('div', { class: 'field' },
        h('label', { for: 'ar-cat' }, 'Categorías (opcional)'),
        h('div', { class: 'cat-add' }, catInp, btn('Añadir', addCat, { cls: 'sm ghost', disabled: st.categories.length >= 8 })),
        st.categories.length ? h('div', { class: 'cat-chips', style: 'margin-top:8px' }, st.categories.map((c, idx) =>
          h('span', { class: 'cat-chip edit' }, c, h('button', { type: 'button', 'aria-label': 'Quitar ' + c, onclick: () => { st.categories.splice(idx, 1); renderSheet(); } }, '×'))))
          : h('p', { class: 'small faint', style: 'margin-top:6px' }, 'Divide la habilidad si quieres crear y filtrar misiones por subtema.'))),
    st.del ? h('div', { class: 'fields' }, h('div', { class: 'notice bad' }, 'Se borran la habilidad, sus hábitos, sus misiones y toda su XP. Tu índice y tu posición en la liga pueden bajar. No se puede deshacer.'),
      h('div', { class: 'actions' }, btn('Sí, borrar', () => sheetRun('adel', () => api.deleteArea(a.id)), { cls: 'danger', busy: ui.busy.adel }), btn('Cancelar', () => { st.del = false; renderSheet(); }, { cls: 'ghost' })))
      : h('div', { class: 'actions' }, btn(a.id ? 'Guardar' : 'Crear habilidad', save, { busy: ui.busy.area }), a.id ? btn('Borrar', () => { st.del = true; renderSheet(); }, { cls: 'line' }) : null)];
}

function sheetHabit(sh) {
  const x = sh.habit || {};
  if (!S.areas.length) return [head('Nuevo reto'), emptyBox('Crea primero una habilidad', null, btn('Crear habilidad', () => openSheet({ type: 'area' }), { cls: 'sm' }))];
  const curUnit = retoUnit(x);
  const st = sh.st || (sh.st = {
    title: x.title || '', xp: x.xp || 15, area: x.area_id || sh.area || S.areas[0].id,
    days: x.days || 127, mode: curUnit ? 'freq' : 'fixed',
    unit: curUnit || 'week', target: curUnit ? retoTarget(x) : 3
  });
  const modeSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Tipo de frecuencia' },
    [['fixed', 'Días concretos'], ['freq', 'X veces por…']].map(([k, lbl]) =>
      h('button', { type: 'button', 'aria-pressed': st.mode === k ? 'true' : 'false', onclick: () => { st.mode = k; renderSheet(); } }, lbl)));
  const dayPick = h('div', { class: 'days', role: 'group', 'aria-label': 'Días de la semana' }, DOW.map((d, i) => h('button', { type: 'button', 'aria-label': DOW_LONG[i], 'aria-pressed': st.days & (1 << i) ? 'true' : 'false', onclick: () => { const nx = st.days ^ (1 << i); if (nx) { st.days = nx; renderSheet(); } } }, d)));
  const unitSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Periodo' },
    [['day', 'Día'], ['week', 'Semana'], ['month', 'Mes']].map(([k, lbl]) =>
      h('button', { type: 'button', 'aria-pressed': st.unit === k ? 'true' : 'false', onclick: () => { st.unit = k; if (k === 'day' && st.target > 10) st.target = 3; if (k === 'week' && st.target > 7) st.target = 3; renderSheet(); } }, lbl)));
  const maxN = st.unit === 'day' ? 10 : st.unit === 'week' ? 7 : 31;
  const presets = st.unit === 'month' ? [4, 8, 12, 15, 20, 30] : [1, 2, 3, 4, 5, 6, 7].filter(n => n <= maxN);
  const cntIn = h('input', { type: 'number', id: 'hb-cnt', min: 1, max: maxN, value: st.target, oninput: e => { const v = clamp(Math.round(Number(e.target.value) || 1), 1, maxN); st.target = v; } });
  const freqPick = h('div', { class: 'fields', style: 'gap:8px' },
    unitSeg,
    h('div', { class: 'days', role: 'group', 'aria-label': 'Veces' }, presets.map(n =>
      h('button', { type: 'button', 'aria-pressed': st.target === n ? 'true' : 'false', onclick: () => { st.target = n; renderSheet(); } }, n + '×'))),
    field('Cantidad exacta (1–' + maxN + ')', cntIn, 'hb-cnt'));
  const tt = h('input', { type: 'text', id: 'hb-title', maxlength: 60, value: st.title, placeholder: 'Ej.: Leer 20 páginas', oninput: e => { st.title = e.target.value; } });
  const sel = h('select', { id: 'hb-area', onchange: e => { st.area = e.target.value; } }, S.areas.map(a => h('option', { value: a.id, selected: a.id === st.area ? 'selected' : null }, a.name)));
  const submitHabit = () => {
    const clean = st.title.trim();
    if (clean.length < 2) return toast('Escribe el reto');
    sheetRun('hab', async () => {
      let xp = x.xp || 15;
      try {
        const res = await api.ia('habito', { area_id: st.area, title: clean });
        if (res && res.xp) xp = res.xp;
      } catch { /* si la IA falla o tarda, usa XP base sin bloquear la creación */ }
      const unit = st.mode === 'freq' ? st.unit : null;
      const target = unit ? clamp(Math.round(Number(st.target) || 1), 1, maxN) : null;
      await api.saveHabit({ id: x.id, area_id: st.area, title: clean, xp, days: st.days, freq_unit: unit, freq_target: target });
      return xp;
    }, { ok: xp => (x.id ? 'Reto guardado' : 'Reto creado') + ' · +' + xp + ' XP' });
  };
  const freqDesc = st.mode === 'freq' ? `${st.target}× por ${{ day: 'día', week: 'semana', month: 'mes' }[st.unit]}` : daysLabel(st.days);
  return [head(x.id ? 'Editar reto' : 'Nuevo reto'),
    h('div', { class: 'fields' }, field('Qué harás', tt, 'hb-title'), field('Habilidad', sel, 'hb-area'),
      h('div', null, h('span', { class: 'label' }, 'Cuándo · ' + freqDesc), modeSeg,
        h('div', { style: 'margin-top:8px' }, st.mode === 'freq' ? freqPick : dayPick)),
      h('p', { class: 'small faint' }, 'La IA asigna la XP justa de cada vez según el esfuerzo real (5–40 XP).')),
    h('div', { class: 'actions' },
      btn(x.id ? 'Guardar' : 'Crear reto', submitHabit, { busy: ui.busy.hab, ico: 'chispa' }),
      x.id ? btn('Archivar', () => sheetRun('harch', () => api.archiveHabit(x.id)), { cls: 'line', busy: ui.busy.harch }) : null)];
}

function sheetManual(sh) {
  if (!S.areas.length) return [head('Registrar sin IA'), emptyBox('Crea primero una habilidad')];
  const st = sh.st || (sh.st = { text: sh.text || '', area: S.areas[0].id, min: 30 });
  const tt = h('textarea', { id: 'mn-text', rows: 3, maxlength: 600, oninput: e => { st.text = e.target.value; } }); tt.value = st.text;
  const sel = h('select', { id: 'mn-area', onchange: e => { st.area = e.target.value; } }, S.areas.map(a => h('option', { value: a.id, selected: a.id === st.area ? 'selected' : null }, a.name)));
  const xpOf = m => Math.min(30, Math.max(5, Math.round(m / 4)));
  const mv = h('span', { class: 'num' }, st.min + ' min → ' + xpOf(st.min) + ' XP');
  const mr = h('input', { type: 'range', id: 'mn-min', min: 5, max: 180, step: 5, value: st.min, oninput: e => { st.min = Number(e.target.value); mv.textContent = st.min + ' min → ' + xpOf(st.min) + ' XP'; } });
  return [head('Registrar sin IA'),
    h('div', { class: 'fields' }, field('Qué has hecho', tt, 'mn-text'), field('Habilidad', sel, 'mn-area'),
      h('div', null, h('label', { for: 'mn-min' }, 'Tiempo dedicado: ', mv), mr, h('p', { class: 'small faint', style: 'margin-top:6px' }, 'Sin IA la XP sale solo del tiempo, con un máximo de 30 XP.'))),
    btn('Registrar', () => sheetRun('man', async () => { const e = await api.manualEntry(st.area, st.text.trim(), st.min); ui.draft = ''; store.del('p3678_draft'); ui.result = null; return e; }, { ok: e => '+' + e.xp + ' XP registrados', undo: e => ({ label: 'Deshacer', run: () => act('undo', () => api.deleteEntry(e.id), { ok: 'Registro deshecho' }).catch(() => {}) }) }), { cls: 'block', busy: ui.busy.man })];
}

function sheetMission(sh) {
  const st = sh.st || (sh.st = { title: '', kind: 'semanal', area: sh.area || (S.areas[0] && S.areas[0].id), category: sh.category || '', pledge: false });
  const curArea = areaById(st.area);
  const cats = curArea && Array.isArray(curArea.categories) ? curArea.categories : [];
  if (st.category && !cats.includes(st.category)) st.category = '';
  const tt = h('input', { type: 'text', id: 'ms-title', maxlength: 120, placeholder: 'Ej.: Terminar el tema 6', oninput: e => { st.title = e.target.value; } }); tt.value = st.title;
  const sel = h('select', { id: 'ms-area', onchange: e => { st.area = e.target.value; st.category = ''; renderSheet(); } }, S.areas.map(a => h('option', { value: a.id, selected: a.id === st.area ? 'selected' : null }, a.name)));
  const catSel = cats.length ? h('select', { id: 'ms-cat', onchange: e => { st.category = e.target.value; } },
    h('option', { value: '', selected: !st.category ? 'selected' : null }, 'General (sin categoría)'),
    cats.map(c => h('option', { value: c, selected: st.category === c ? 'selected' : null }, c))) : null;
  const pledgeToggle = h('button', { type: 'button', class: 'pledge-toggle' + (st.pledge ? ' on' : ''), 'aria-pressed': st.pledge ? 'true' : 'false', onclick: () => { st.pledge = !st.pledge; renderSheet(); } },
    h('div', { style: 'flex:1;min-width:0;text-align:left' },
      h('div', { style: 'font-weight:700;font-size:14px' }, 'Compromiso (innegociable)'),
      h('div', { class: 'small faint', style: 'margin-top:2px' }, st.pledge ? 'No se puede descartar. Si pasa un periodo sin cumplirlo, te baja −1% y vuelve al siguiente.' : 'Opcional: si lo activas y fallas un periodo, tu progreso baja −1%.')),
    h('span', { class: 'pledge-switch', 'aria-hidden': 'true' }));
  const submitMission = () => {
    const clean = st.title.trim();
    if (clean.length < 2) return toast('Escribe la misión');
    sheetRun('ms', async () => {
      try {
        return await api.ia('mision', { area_id: st.area, kind: st.kind, title: clean, category: st.category, pledge: st.pledge });
      } catch (e) {
        if (e instanceof AppError && /IA|límite|saturada|configurada/i.test(e.message)) {
          const m = await api.createMission(st.area, st.kind, clean, st.category, st.pledge);
          return { mission: m, xp: m.xp };
        }
        throw e;
      }
    }, { ok: r => (st.pledge ? 'Compromiso sellado' : 'Misión creada') + ' · +' + (r && r.xp ? r.xp : 0) + ' XP' });
  };
  return [head('Nueva misión'),
    h('div', { class: 'fields' }, field('Misión', tt, 'ms-title'), field('Habilidad', sel, 'ms-area'),
      catSel ? field('Categoría (opcional)', catSel, 'ms-cat') : null,
      h('div', null, h('span', { class: 'label' }, 'Plazo'), h('div', { class: 'seg', role: 'group', 'aria-label': 'Plazo' }, [['diaria', 'Diaria'], ['semanal', 'Semanal'], ['mensual', 'Mensual']].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': st.kind === k ? 'true' : 'false', onclick: () => { st.kind = k; renderSheet(); } }, l))),
        h('p', { class: 'small faint', style: 'margin-top:6px' }, 'Diarias cada día · Semanales cada lunes · Mensuales cada mes. La IA asigna la XP justa (diaria 5-20 · semanal 20-50 · mensual 50-100).')),
      pledgeToggle),
    btn(st.pledge ? 'Sellar compromiso' : 'Crear misión', submitMission, { cls: 'block' + (st.pledge ? ' danger-solid' : ''), busy: ui.busy.ms, ico: 'chispa' })];
}


// Ficha de un jugador de la liga, con cara a cara contra ti
function sheetRival(sh) {
  const rows = standings();
  const r = rows.find(x => x.user_id === sh.user);
  if (!r) return [head('Jugador'), emptyBox('Ya no está en la liga')];
  const me = rows.find(x => x.isMe);
  const m = monthOf(dk());
  const metIn = x => x.ser.list.filter(p => monthOf(p.k) === m && p.st === 'met').length;
  const pos = rows.indexOf(r) + 1;
  const vsRow = (label, a, b, fmt = v => v) => h('div', { class: 'vs-row' },
    h('b', { class: a > b ? 'win' : '' }, fmt(a)), h('span', null, label), h('b', { class: b > a ? 'win' : '' }, fmt(b)));
  return [head(r.isMe ? 'Tu ficha' : r.username),
    h('div', { class: 'card-head' }, avatar(r.username, r.color), h('div', { class: 'small muted', style: 'flex:1' }, pos + 'º en ' + monthName(m) + ' · ' + r.mxp + ' XP este mes · ' + r.ser.met + ' días cumplidos en total')),
    h('div', { class: 'hero', style: 'padding:14px 16px 10px' },
      h('div', { class: 'hero-top' }, h('span', { class: 'mono-label' }, 'Índice · día ' + r.ser.dayN), h('span', { class: 'mono-label' }, 'Racha ' + r.streak)),
      h('div', { class: 'hero-num num', style: 'font-size:clamp(44px,14vw,64px)' }, pct(r.idx), h('small', null, '%')),
      indexChart(r.ser)),
    me && !r.isMe ? h('div', { class: 'card vs' },
      h('div', { class: 'vs-row head' }, h('b', null, 'Tú'), h('span', { class: 'mono-label' }, 'Cara a cara'), h('b', null, r.username)),
      vsRow('XP de ' + monthName(m), me.mxp, r.mxp),
      vsRow('Días cumplidos este mes', metIn(me), metIn(r)),
      vsRow('Índice', me.idx, r.idx, v => pct(v) + '%'),
      vsRow('Racha', me.streak, r.streak),
      vsRow('Mejor racha', me.ser.best, r.ser.best)) : null];
}

function sheetHow() {
  const item = (t, d) => h('div', { class: 'fb' }, h('b', null, t), h('span', { class: 'muted' }, d));
  return [head('Cómo funciona'),
    h('p', { class: 'formula', style: 'margin:0' }, '1,01', h('sup', null, '365'), ' = 37,78  →  +3678%', h('br'), '0,99', h('sup', null, '365'), ' = 0,03  →  −97%'),
    item('Tu progreso', `Cada día que llegas al estándar fijo (${DAY_GOAL} XP) se multiplica por 1,01. Cada día que no, por 0,99. Un año entero al 1% son +3678%.`),
    item('El día', 'Se cierra a medianoche, hora de Madrid. Lo que marques después cuenta para el día siguiente.'),
    item('Comodines', 'Empiezas con uno y ganas otro cada 7 días seguidos (máximo 2). Si fallas un día y tienes comodín, se gasta solo: el progreso no baja y no pierdes la racha.'),
    item('Compromisos', 'Misiones innegociables que eliges sellar tú. No se pueden descartar y, si caducan sin cumplirse, bajan tu progreso −1% (ni los comodines las salvan).'),
    item('XP', 'Hábitos de 5 a 40. Registros con IA de 5 a 50 por habilidad; a mano, hasta 30 según el tiempo. La IA puntúa cada misión (5 a 100) según su dificultad real. Tope de 250 XP al día.'),
    item('Liga', `Gana quien más XP suma en el mes, contando como mucho ${2 * DAY_GOAL} XP por día: premia la constancia, no el atracón. Puedes dar un toque al día a cada rival que aún no haya cumplido. El día 1, quien quedó último gira la ruleta del castigo.`),
    btn('Entendido', closeSheet, { cls: 'block' })];
}

function sheetSuggest(sh) {
  const a = areaById(sh.area);
  return [head('Hábitos para ' + (a ? a.name : 'esta habilidad')),
    h('p', { class: 'small muted' }, 'Sugeridos a partir de tu objetivo y tus registros. Añade los que te encajen.'),
    h('div', { class: 'list' }, sh.list.map((x, i) => {
      const added = sh.added.includes(i);
      return h('div', { class: 'row', style: 'align-items:flex-start' },
        h('div', { class: 'row-body' }, h('div', { class: 'row-title' }, x.title),
          x.why ? h('div', { class: 'mission-detail' }, x.why) : null,
          h('div', { class: 'row-meta' }, h('span', { class: 'kind' }, '+' + x.xp + ' XP'), h('span', null, daysLabel(x.days)))),
        added ? h('span', { class: 'chip good' }, icon('check'), 'Añadido')
          : btn('Añadir', () => act('sga' + i, () => api.saveHabit({ area_id: sh.area, title: x.title, xp: x.xp, days: x.days }), { ok: 'Hábito añadido' }).then(() => { sh.added.push(i); renderSheet(); }).catch(() => renderSheet()), { cls: 'sm', busy: ui.busy['sga' + i] }));
    })),
    btn('Hecho', closeSheet, { cls: 'block ghost' })];
}

function periodGrowth(ser, fromDay) {
  const pt = ser.list.find(p => p.k >= fromDay);
  const base = pt ? (pt.prevIdx || 1) : ser.idx;
  const ratio = base ? ser.idx / base : 1;
  return { ratio, txt: pct(ratio) + '%' };
}

function sheetProgress() {
  const ser = mySeries();
  const t = dk();
  const gDay = periodGrowth(ser, t);
  const gWeek = periodGrowth(ser, weekStart(t));
  const gMonth = periodGrowth(ser, monthOf(t) + '-01');
  const gYear = periodGrowth(ser, t.slice(0, 4) + '-01-01');
  const rate = ser.met + ser.miss ? ser.met / (ser.met + ser.miss) : 1;
  const rem = Math.max(0, 365 - ser.dayN);
  const proj = ser.idx * Math.pow(1.01, rate * rem) * Math.pow(0.99, (1 - rate) * rem);
  const ratePct = Math.round(rate * 100);
  const ch = indexChart(ser);
  ch.classList.add('lg');
  const stat = (lbl, g) => h('div', { class: 'stat' },
    h('b', { class: g.ratio > 1.0005 ? 'up' : g.ratio < 0.9995 ? 'down' : '' }, g.txt),
    h('span', { class: 'mono-label' }, lbl));
  return [head('Tu evolución'),
    h('div', { class: 'hero', style: 'padding:16px 16px 12px' },
      h('div', { class: 'hero-top' }, h('span', { class: 'mono-label' }, 'Índice total · día ' + ser.dayN), h('span', { class: 'mono-label' }, ser.met + ' cumplidos')),
      h('div', { class: 'hero-num num', style: 'font-size:clamp(44px,13vw,64px)' }, pct(ser.idx), h('small', null, '%')),
      ch,
      h('div', { class: 'chart-legend' }, h('span', null, h('i'), 'Tú'), h('span', null, h('i', { class: 'd' }), '1% cada día'))),
    h('div', { class: 'stats stats-4' },
      stat('Hoy', gDay),
      stat('Esta semana', gWeek),
      stat('Este mes', gMonth),
      stat('Este año', gYear)),
    h('div', { class: 'stats', style: 'grid-template-columns:repeat(3,1fr)' },
      h('div', { class: 'stat' }, statNum(ratePct, '%', ratePct >= 75 ? 'up' : ''), h('span', { class: 'mono-label' }, 'Constancia')),
      h('div', { class: 'stat' }, statNum(ser.best, 'd'), h('span', { class: 'mono-label' }, 'Mejor racha')),
      h('div', { class: 'stat' }, statNum(pct(proj), '%', proj >= ser.idx ? 'up' : ''), h('span', { class: 'mono-label' }, 'Día 365'))),
    h('div', { class: 'actions' },
      btn('Compartir mes', () => shareCard('mes'), { cls: 'ghost', ico: 'compartir' }),
      btn('Compartir año', () => shareCard('progreso'), { ico: 'compartir' }))];
}

// Mapa del año: empieza el día que te creaste la cuenta y cubre los 365 días hacia delante
function buildYearGrid(ser, onSelect, { large = false, initialDay = null, openOnTap = false } = {}) {
  const t = dk();
  const byK = new Map(ser.list.map(p => [p.k, p]));
  const created = ser.list.length ? ser.list[0].k : t;
  const start = addDays(created, -(isoDow(created) - 1));
  const endGoal = addDays(created, 364);
  const endHorizon = endGoal > t ? endGoal : t;
  const endSun = addDays(endHorizon, 7 - isoDow(endHorizon));
  const cells = [], months = [];
  const readout = h('div', { class: 'day-readout', hidden: true, 'aria-live': 'polite' });
  const stepPx = large ? 19 : 13;
  let col = 0, todayCol = 0, lastM = '', lastPx = -99;
  const minGap = large ? 32 : 26;
  // Semanas que hacen falta entre etiquetas para que no se pisen
  const gapWeeks = Math.ceil(minGap / stepPx);
  for (let k = start; k <= endSun; k = addDays(k, 1)) {
    if (isoDow(k) === 1) {
      const mKey = monthOf(k);
      // La columna 0 solo lleva el mes de su lunes si a ese mes le quedan semanas
      // suficientes; si no (p. ej. lunes 30 nov), la etiqueta del mes siguiente le robaría el hueco
      const fits = col === 0 ? monthOf(addDays(k, 7 * gapWeeks)) === mKey : Number(k.slice(8)) <= 7;
      if (mKey !== lastM && fits) {
        const px = col * stepPx;
        if (px - lastPx >= minGap) {
          months.push(h('span', { style: `left:${px}px` }, MONTHS[Number(k.slice(5, 7)) - 1].slice(0, 3)));
          lastPx = px;
          lastM = mKey;
        }
      }
      col++;
    }
    if (k === t) todayCol = col;
    const p = byK.get(k);
    let cls = k < created ? 'pre' : k > t ? 'fut' : 'pre';
    if (k >= created && k <= t && p) cls = p.st === 'met' ? (p.xp >= p.goal * 2 ? 'met3' : p.xp >= p.goal * 1.5 ? 'met2' : 'met') : p.st;
    if (initialDay === k) cls += ' sel';
    const cell = h('i', { class: cls, title: dateLabel(k) + (p ? ` · ${p.xp} XP` : '') });
    if (!openOnTap) {
      cell.setAttribute('tabindex', '0');
      cell.setAttribute('role', 'button');
      cell.setAttribute('aria-label', dateLabel(k) + (p ? ` · ${p.xp} XP` : ''));
      const pick = () => {
        const was = cell.classList.contains('sel');
        cells.forEach(c => c.classList.remove('sel'));
        if (was) { readout.hidden = true; if (onSelect) onSelect(null, null); return; }
        cell.classList.add('sel');
        readout.replaceChildren(...dayReadoutText(k, p));
        readout.hidden = false;
        if (onSelect) onSelect(k, p);
      };
      cell.addEventListener('click', pick);
      cell.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    } else {
      cell.addEventListener('click', e => { e.stopPropagation(); openSheet({ type: 'year', day: k }); });
    }
    cells.push(cell);
  }
  const grid = h('div', { class: 'year-grid' + (large ? ' lg' : '') }, cells);
  const scroller = h('div', { class: 'year-scroll' }, h('div', { class: 'year-months' + (large ? ' lg' : ''), }, months), grid);
  requestAnimationFrame(() => { scroller.scrollLeft = Math.max(0, (todayCol - (large ? 9 : 12)) * stepPx); });
  return { scroller, readout, created };
}

function yearCard(ser) {
  const { scroller } = buildYearGrid(ser, null, { openOnTap: true });
  const best = Math.max(1, ...ser.list.map(p => p.idx));
  return h('section', {
    class: 'card year-card',
    tabindex: 0,
    role: 'button',
    'aria-label': 'Tu año: pulsa para abrir el calendario completo',
    onclick: () => openSheet({ type: 'year' }),
    onkeydown: e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openSheet({ type: 'year' }); } }
  },
    h('div', { class: 'card-head' },
      h('span', { class: 'card-name', style: 'flex:1' }, 'Tu año'),
      h('span', { class: 'mono-label' }, ser.met + ' / 365')),
    h('p', { class: 'small muted' }, `Índice máximo ${pct(best)}% · mejor racha ${ser.best} ${ser.best === 1 ? 'día' : 'días'} · ${ser.frozen} ${ser.frozen === 1 ? 'comodín usado' : 'comodines usados'}`),
    scroller,
    h('div', { class: 'strip-legend' }, h('span', { class: 'key' }, h('i', { class: 'y1' }), 'Cumplido', h('i', { class: 'y3' }), 'Doble', h('i', { class: 'frozen' }), 'Comodín', h('i', { class: 'miss' }), 'Fallado')));
}

function sheetYear(sh) {
  const ser = mySeries();
  const initDay = sh && sh.day ? sh.day : dk();
  const detail = h('div', { class: 'fields' });
  const renderDay = (k, p) => {
    if (!k) { detail.replaceChildren(h('p', { class: 'small faint' }, 'Toca cualquier día del calendario para ver qué porcentaje subiste y qué hiciste ese día.')); return; }
    const entries = S.entries.filter(e => e.day === k);
    const diff = p ? (p.idx - (p.prevIdx || 1)) * 100 : 0;
    const diffTxt = p ? ((diff >= 0 ? '+' : '−') + (Math.abs(diff) >= 100 ? nf0.format(Math.abs(diff)) : nf1.format(Math.abs(diff))) + '%') : '—';
    detail.replaceChildren(
      h('div', { class: 'stats stats-3' },
        h('div', { class: 'stat' }, h('b', { class: diff > 0.05 ? 'up' : diff < -0.05 ? 'down' : '' }, p ? diffTxt : '—'), h('span', { class: 'mono-label' }, 'Ese día')),
        h('div', { class: 'stat' }, p ? statNum(pct(p.idx), '%') : h('b', null, '—'), h('span', { class: 'mono-label' }, 'Progreso')),
        h('div', { class: 'stat' }, statNum(p ? p.xp : 0, 'XP'), h('span', { class: 'mono-label' }, 'Meta ' + (p ? p.goal : DAY_GOAL)))),
      entries.length
        ? h('div', { class: 'list' }, entries.map(e => {
            const a = areaById(e.area_id);
            return h('div', { class: 'row' }, aico(a),
              h('div', { class: 'row-body' }, h('div', { class: 'row-title', style: 'font-weight:500' }, e.text),
                h('div', { class: 'row-meta' }, h('span', { class: 'kind' }, KIND[e.kind]), a ? h('span', null, a.name) : null)),
              h('span', { class: 'row-xp up' }, '+' + e.xp));
          }))
        : h('p', { class: 'small faint' }, p ? 'No hay registros guardados este día.' : 'Todavía no habías empezado o es un día futuro.'));
  };
  const { scroller, readout, created } = buildYearGrid(ser, renderDay, { large: true, initialDay: initDay });
  renderDay(initDay, ser.list.find(x => x.k === initDay));
  const [cy, cm, cd] = created.split('-');
  return [head('Tu año · desde el ' + Number(cd) + ' ' + MONTHS[Number(cm) - 1].slice(0, 3) + (cy !== dk().slice(0, 4) ? ' ' + cy : '')),
    h('p', { class: 'small muted' }, `${ser.met} ${ser.met === 1 ? 'día cumplido' : 'días cumplidos'} · ${ser.miss} ${ser.miss === 1 ? 'fallado' : 'fallados'} · ${ser.frozen} ${ser.frozen === 1 ? 'comodín usado' : 'comodines usados'}`),
    scroller,
    readout,
    detail,
    btn('Cerrar', closeSheet, { cls: 'block ghost' })];
}

function sheetConfirm(sh) {
  const st = sh.st || (sh.st = { typed: '' });
  const inp = sh.require ? h('input', { type: 'text', id: 'cf-req', autocomplete: 'off', oninput: e => { st.typed = e.target.value; okB.disabled = st.typed.trim() !== sh.require; } }) : null;
  const okB = btn(sh.ok, () => sheetRun('cf', sh.run), { cls: sh.danger ? 'danger' : '', busy: ui.busy.cf, disabled: !!sh.require && st.typed.trim() !== sh.require });
  return [head(sh.title), h('p', { class: 'muted' }, sh.text), inp ? field('Escribe ' + sh.require, inp, 'cf-req') : null, h('div', { class: 'actions' }, btn('Cancelar', closeSheet, { cls: 'ghost' }), okB)];
}
function sheetNotif() {
  const hour = S.me.remind_hour || 21;
  const sel = h('select', { id: 'np-hour' },
    Array.from({ length: 18 }, (_, i) => i + 6).map(v => h('option', { value: v, selected: v === hour ? 'selected' : null }, String(v).padStart(2, '0') + ':00')));
  const dismiss = () => { store.set('p3678_notif_asked', '1'); closeSheet(); };
  return h('div', { class: 'fields' },
    h('div', { class: 'panel-head' },
      h('h2', { class: 'panel-title', id: 'sheet-title' }, 'Activar avisos'),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Cerrar', onclick: dismiss }, icon('cerrar'))),
    h('div', { style: 'display:flex;align-items:center;gap:12px' },
      h('span', { class: 'aico lg', vars: { '--c': 'var(--accent)' } }, icon('reloj')),
      h('div', { style: 'flex:1;min-width:0' },
        h('div', { class: 'card-name' }, 'No pierdas tu 1% diario'),
        h('p', { class: 'small muted', style: 'margin-top:3px' }, 'Te avisaremos una vez al día si aún no has llegado a tu mínimo, y cuando un amigo te dé un toque en la liga.'))),
    field('¿A qué hora te viene mejor?', sel, 'np-hour'),
    h('div', { class: 'fields', style: 'gap:8px' },
      btn('Permitir notificaciones', () => {
        store.set('p3678_notif_asked', '1');
        const chosen = Number(sel.value);
        closeSheet();
        enableReminder(chosen);
      }, { cls: 'block', ico: 'reloj' }),
      btn('Ahora no', dismiss, { cls: 'ghost block' })));
}
function maybeAskNotif() {
  if (DEMO || !S.me || !S.areas.length || S.me.remind || ui.sheet) return;
  if (store.get('p3678_notif_asked', '') === '1') return;
  const apk = nativeApp();
  if (!apk) {
    if (isIOS() && !isStandalone()) return;
    if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return;
    if (Notification.permission !== 'default') return;
  }
  setTimeout(() => {
    if (!ui.sheet && S.me && !S.me.remind && store.get('p3678_notif_asked', '') !== '1') {
      store.set('p3678_notif_asked', '1');
      openSheet({ type: 'notif' });
    }
  }, 950);
}
function sheetLevel(sh) {
  const num = h('div', { class: 'big num' });
  countUp(num, 'lvl' + sh.level, sh.level, v => Math.round(v), sh.level - 1);
  return [h('span', { class: 'mono-label', id: 'sheet-title' }, 'Subes de nivel'), num, h('div', { class: 'panel-title' }, rankOf(sh.level)),
    h('p', { class: 'muted' }, 'Cada nivel cuesta más que el anterior. Lo que cuenta es volver mañana.'), btn('Seguir', closeSheet, { cls: 'block' })];
}
function sheetLeagueAdd() {
  const name = h('input', { type: 'text', id: 'la-name', maxlength: 30, placeholder: 'Nombre de la nueva liga' });
  const code = h('input', { type: 'text', id: 'la-code', maxlength: 8, placeholder: 'Código', style: 'font-family:var(--f-mono);letter-spacing:.12em' });
  return [head('Otra liga'),
    h('form', { class: 'fields', onsubmit: e => { e.preventDefault(); const v = name.value.trim(); if (v.length < 2) return toast('Nombre de al menos 2 letras'); sheetRun('lg', async () => { const l = await api.createLeague(v); S.leagueId = l.id; store.set('p3678_league', l.id); S.league = null; }); } },
      field('Crear una liga', name, 'la-name'), btn('Crear', null, { type: 'submit', busy: ui.busy.lg })),
    h('form', { class: 'fields', onsubmit: e => { e.preventDefault(); closeSheet(); joinByCode(code.value); } },
      field('O unirme con un código', code, 'la-code'), btn('Unirme', null, { type: 'submit', cls: 'ghost' }))];
}
function sheetJoin(sh) {
  return [head('Invitación a una liga'), h('p', { class: 'muted' }, 'Te han invitado con el código ', h('b', { class: 'num' }, sh.code), '. Si te unes, el resto verá tu XP del mes, tu índice y tu racha.'),
    h('div', { class: 'actions' }, btn('Ahora no', closeSheet, { cls: 'ghost' }), btn('Unirme', () => { closeSheet(); joinByCode(sh.code); }))];
}
function sheetPassword() {
  const pw = h('input', { type: 'password', id: 'np-pass', minlength: 6, autocomplete: 'new-password', placeholder: 'Mínimo 6 caracteres' });
  return [head('Nueva contraseña'),
    h('form', { class: 'fields', onsubmit: e => { e.preventDefault(); if (pw.value.length < 6) return toast('Mínimo 6 caracteres'); sheetRun('np', async () => { await api.setPassword(pw.value); toast('Contraseña cambiada'); }); } },
      field('Contraseña', pw, 'np-pass'), btn('Guardar', null, { type: 'submit', cls: 'block', busy: ui.busy.np }))];
}

// ─── Acciones ────────────────────────────────────────────────────────────────
async function toggleHabit(hb, ev, delta = 1) {
  if (ui.busy['h' + hb.id]) return;
  const t = dk(), u = retoUnit(hb), target = retoTarget(hb);
  const cnt = u ? retoCount(hb, t) : (habitDone(hb.id, t) ? 1 : 0);
  const todayMarked = u ? ((u === 'week' || u === 'month') ? retoProgress(hb, t).includes(t) : cnt >= target) : habitDone(hb.id, t);
  const shouldRemove = delta < 0 || (u ? todayMarked : cnt >= target);
  const before = { level: levelInfo(totalXp(), 60).level, met: mySeries().todayMet };
  const snap = { entries: S.entries, day: S.days[t], areaXp: S.areaXp[hb.area_id], progress: Array.isArray(hb.progress) ? [...hb.progress] : [] };
  const bumpArea = n => { const a = { ...axp(hb.area_id), area_id: hb.area_id }; a.xp = Math.max(0, a.xp + n); a.xp7 = Math.max(0, a.xp7 + n); S.areaXp[hb.area_id] = a; };
  let add = 0;
  if (!shouldRemove) {
    const nextCnt = cnt + 1;
    const start = retoPeriodStart(hb, t);
    if (u) hb.progress = [...retoProgress(hb, t), t];
    if (nextCnt >= target && !S.entries.some(e => e.habit_id === hb.id && e.day >= start && e.day <= t)) {
      const rem = DAY_CAP - (S.days[t] || 0);
      if (rem <= 0) { hb.progress = snap.progress; return toast(ERR.tope_diario); }
      add = Math.min(hb.xp, rem);
      S.entries = [{ id: 'tmp', habit_id: hb.id, day: t, xp: add, kind: 'habito', area_id: hb.area_id, text: hb.title, created_at: new Date().toISOString() }, ...S.entries];
      S.days[t] = (S.days[t] || 0) + add;
      bumpArea(add);
      popXp(ev, add);
    }
  } else {
    if (cnt <= 0) return;
    const start = retoPeriodStart(hb, t);
    let nextCnt = 0;
    if (u) {
      let cur = retoProgress(hb, t);
      if (u === 'week' || u === 'month') cur = cur.filter(d => d !== t);
      else cur.pop();
      hb.progress = cur;
      nextCnt = cur.length;
    }
    if (!u || nextCnt < target) {
      const prev = S.entries.find(e => e.habit_id === hb.id && e.day >= start && e.day <= t);
      if (prev) {
        const sub = prev.xp;
        S.entries = S.entries.filter(e => e !== prev);
        S.days[prev.day] = Math.max(0, (S.days[prev.day] || 0) - sub);
        bumpArea(-sub);
      }
    }
  }
  haptic('tap');
  markJust('h' + hb.id);
  render();
  try {
    await act('h' + hb.id, async () => {
      const r = await api.toggleHabit(hb.id, shouldRemove ? -1 : 1);
      if (r && Array.isArray(r.progress)) hb.progress = r.progress;
      if (r && !shouldRemove && r.xp !== add) {
        if (r.xp > 0) {
          S.days[t] = Math.max(0, (S.days[t] || 0) + r.xp - add);
          S.entries = S.entries.map(e => e.id === 'tmp' && e.habit_id === hb.id ? { ...e, xp: r.xp } : e);
          bumpArea(r.xp - add);
        } else if (add > 0) {
          S.days[t] = Math.max(0, (S.days[t] || 0) - add);
          S.entries = S.entries.filter(e => !(e.id === 'tmp' && e.habit_id === hb.id));
          bumpArea(-add);
        }
      }
      return r;
    }, {
      reload: false,
      before,
      ok: r => {
        if (shouldRemove || !r) return null;
        if (r.xp > 0) return `+${r.xp} XP · ${hb.title}` + (u ? ` (${r.count}/${r.target})` : '');
        if (u) return r.done ? `${hb.title} · ${r.count}/${r.target} completado` : `${hb.title} · ${r.count}/${r.target} (suma al completar ${r.target})`;
        return null;
      },
      undo: r => (!shouldRemove && r) ? { label: 'Deshacer', run: () => toggleHabit(hb, null, -1) } : null
    });
    refreshSoon();
  } catch {
    hb.progress = snap.progress;
    S.entries = snap.entries;
    if (snap.day == null) delete S.days[t]; else S.days[t] = snap.day;
    if (snap.areaXp) S.areaXp[hb.area_id] = snap.areaXp; else delete S.areaXp[hb.area_id];
    render();
    refreshSoon(400);
  }
}
async function submitLog() {
  const text = ui.draft.trim();
  if (text.length < 3 || ui.busy.log) return;
  // Mismo texto tras un fallo (p. ej. tiempo agotado) → mismo req_id: el servidor no da la XP dos veces
  if (!ui.logReq || ui.logReq.text !== text) ui.logReq = { text, id: uid() };
  const req_id = ui.logReq.id;
  try {
    const r = await act('log', () => api.ia('registro', { text, req_id }), {
      ok: r => r.items.length ? '+' + r.items.reduce((a, x) => a + x.xp, 0) + ' XP registrados' : null,
      undo: r => r.items.length ? { label: 'Deshacer', run: () => act('undo', async () => { for (const x of r.items) await api.deleteEntry(x.id); ui.result = null; ui.draft = text; }, { ok: 'Registro deshecho' }).catch(() => {}) } : null
    });
    ui.result = r;
    ui.logReq = null;
    if (r.items.length) { ui.draft = ''; store.del('p3678_draft'); }
    render();
  } catch (e) {
    const manual = () => openSheet({ type: 'manual', text });
    if (e instanceof AppError && e.message === ERR.limite_diario_ia && offerPro('ia_limit', manual)) return;
    if (e instanceof AppError && /IA/.test(e.message)) manual();
  }
}
async function joinByCode(raw) {
  const code = String(raw || '').trim().toUpperCase();
  if (code.length < 4) return toast('Escribe el código completo');
  try {
    const l = await act('join', () => api.joinLeague(code));
    S.leagueId = l.id; store.set('p3678_league', l.id); S.league = null;
    await quiet(loadLeague()); goTab('liga'); toast('Te has unido a ' + l.name);
  } catch { /* ya avisado */ }
}
function openAreaMissions(areaId, sourceEl, cat = 'all') {
  ui.expandFrom = sourceEl ? sourceEl.getBoundingClientRect() : null;
  ui.misArea = areaId;
  ui.misCat = cat;
  goTab('misiones');
}
function goTab(t, fromHistory = false) {
  if (!fromHistory && t !== ui.tab) {
    // Subpantallas (misiones, perfil, ajustes) apilan una entrada; las pestañas del dock vuelven a la base
    if (SUB_TABS.includes(t)) navPush({ tab: t });
    else navUnwind(t);
  }
  if ((t === 'perfil' || t === 'ajustes') && ui.tab !== 'perfil' && ui.tab !== 'ajustes') ui.prevTab = ui.tab;
  ui.enter = ui.tab !== t && !ui.expandFrom; ui.tab = t;
  if (!SUB_TABS.includes(t)) store.set('p3678_tab', t);
  window.scrollTo(0, 0);
  render();
  if (t === 'liga' && S.leagueId) quiet(loadLeague().then(render));
}

// ─── Historial (botón Atrás de Android / navegador) ─────────────────────────
// Cada hoja y cada subpantalla tiene su entrada; history.state = { d: profundidad, tab, sheet }.
// Atrás cierra la hoja o vuelve a la pestaña anterior en vez de salir de la app.
const SUB_TABS = ['misiones', 'perfil', 'ajustes'];
let backPending = false, unwindTo = null;
const navDepth = () => (history.state && history.state.d) || 0;
function navPush(extra) {
  if (backPending) return; // se repone al llegar el popstate
  history.pushState({ d: navDepth() + 1, tab: ui.tab, ...extra }, '');
}
function navPop() {
  if (history.state && history.state.sheet && !backPending) { backPending = true; history.back(); }
}
// Vuelve a la entrada base (profundidad 0) y la reetiqueta con la pestaña elegida
function navUnwind(t) {
  unwindTo = t;
  if (backPending) return; // se completa en el popstate pendiente
  if (navDepth() === 0) { history.replaceState({ d: 0, tab: t }, ''); unwindTo = null; return; }
  backPending = true;
  history.go(-navDepth());
}
// Botones «←» de la app: si hay entrada que consumir, se usa el propio historial
function navBack(fallback) {
  if (navDepth() > 0 && !backPending && !(history.state && history.state.sheet)) history.back();
  else goTab(fallback);
}
window.addEventListener('popstate', e => {
  const st = e.state || { d: 0 };
  if (backPending) {
    // Retroceso provocado por la propia app: no cambia la vista, solo cuadra el historial
    backPending = false;
    if (unwindTo) {
      if (navDepth() > 0) { backPending = true; history.go(-navDepth()); return; }
      history.replaceState({ d: 0, tab: unwindTo }, ''); unwindTo = null;
    }
    if (SUB_TABS.includes(ui.tab) && (history.state || {}).tab !== ui.tab) navPush({ tab: ui.tab });
    if (ui.sheet && !(history.state && history.state.sheet)) navPush({ sheet: 1 });
    return;
  }
  if (ui.sheet) {
    // La contraseña nueva no se puede saltar: se repone la entrada
    if (ui.sheet.type === 'password') { navPush({ sheet: 1 }); return; }
    closeSheet(true);
    if (!st.sheet && st.tab === ui.tab) return;
  }
  if (st.sheet) { history.back(); return; } // entrada de una hoja ya cerrada: se salta
  const t = st.tab && (SUB_TABS.includes(st.tab) || TABS.some(x => x[0] === st.tab)) ? st.tab : 'progreso';
  if (t !== ui.tab && S.loaded && S.me) goTab(t, true);
});

// ─── Render ──────────────────────────────────────────────────────────────────
// El dock se construye una vez y luego solo se actualiza, para que el indicador pueda deslizarse
function paintNav() {
  const nav = document.getElementById('nav');
  let inner = nav.firstElementChild;
  if (!inner || !inner.classList.contains('nav-in')) {
    inner = h('div', { class: 'nav-in' }, h('span', { class: 'nav-pill off', 'aria-hidden': 'true' }),
      TABS.map(([id, label, ic]) => h('button', { type: 'button', 'data-tab': id, onclick: () => goTab(id) }, h('span', { class: 'ico' }, icon(ic)), label)));
    nav.replaceChildren(inner);
  }
  const cur = ui.tab === 'misiones' ? 'ambitos' : ui.tab;
  for (const b of inner.querySelectorAll('button')) {
    if (b.dataset.tab === cur) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  placePill(false);
}
function placePill(instant) {
  const inner = document.querySelector('#nav .nav-in');
  if (!inner) return;
  const pill = inner.querySelector('.nav-pill');
  const b = inner.querySelector('button[aria-current="page"]');
  if (!b || !b.offsetWidth) { pill.classList.add('off'); return; }
  // Centro del icono (no le afecta el scale de :active) relativo al dock, sin redondeos de offsetLeft
  const r = b.querySelector('.ico').getBoundingClientRect(), box = inner.getBoundingClientRect();
  const x = r.left + r.width / 2 - box.left - inner.clientLeft - pill.offsetWidth / 2;
  const y = r.top + r.height / 2 - box.top - inner.clientTop - pill.offsetHeight / 2;
  // Si venía oculto (Perfil/Ajustes o primer pintado) aparece en su sitio sin viajar
  const jump = instant || pill.classList.contains('off');
  pill.classList.toggle('instant', jump);
  pill.style.transform = `translate(${x}px, ${y}px)`;
  pill.classList.remove('off');
  if (jump) { void pill.offsetWidth; pill.classList.remove('instant'); }
}
// App de Android: le dice al recordatorio nativo si hoy ya está cumplido (solo cuando cambia)
function syncNativeMet() {
  const apk = nativeApp();
  if (!apk || typeof apk.setTodayMet !== 'function' || !S.loaded || !S.me) return;
  const met = mySeries().todayMet ? dk() : '';
  if (met === ui.nativeMet) return;
  ui.nativeMet = met;
  try { apk.setTodayMet(met); } catch { /* APK antigua */ }
}
function render() {
  syncNativeMet();
  const main = document.getElementById('main');
  const top = document.getElementById('top'), nav = document.getElementById('nav');
  const signedIn = api.hasSession();
  document.body.classList.toggle('signed-out', !signedIn);
  const ready = signedIn && S.loaded && S.me && S.areas.length;
  top.hidden = !ready; nav.hidden = !ready;
  document.getElementById('banner').replaceChildren(ready && DEMO ? h('div', { class: 'banner' }, h('b', null, 'Modo demo.'), ' Los datos se guardan solo en este navegador y la IA está simulada.') : '');
  let nodes;
  if (!signedIn) nodes = viewAuth();
  else if (!S.loaded) nodes = skeleton();
  else if (!S.me || !S.areas.length) nodes = viewOnboarding();
  else {
    const me = document.getElementById('go-me');
    const inPerfil = ui.tab === 'perfil' || ui.tab === 'ajustes';
    me.textContent = initial(S.me.username); me.style.setProperty('--pc', color(S.me.color));
    me.classList.toggle('on', inPerfil);
    me.setAttribute('aria-pressed', inPerfil ? 'true' : 'false');
    const pro = isPro(), pill = document.getElementById('go-pro');
    pill.hidden = noBuy() && !pro; pill.textContent = pro ? 'PRO' : 'Pro';
    pill.classList.toggle('is-pro', pro);
    pill.setAttribute('aria-label', pro ? 'Tu suscripción 3678% Pro' : 'Ver 3678% Pro');
    if (!pro && PRO_THEMES.some(t => t[0] === ui.theme)) applyTheme('auto');
    paintNav();
    // Paso de «pendiente» a «cumplido» hoy (con independencia de qué lo haya provocado): celebración visual
    const ser0 = mySeries(), met = ser0.todayMet;
    if (met && ui.lastMet === false) markJust('daymet');
    ui.lastMet = met;
    ui.lastRisk = streakRisk(ser0);
    nodes = ({ progreso: viewProgreso, ambitos: viewAmbitos, misiones: viewMisiones, hoy: viewHoy, liga: viewLiga, perfil: viewPerfil, ajustes: viewAjustes }[ui.tab] || viewProgreso)();
  }
  // Conserva el foco y el texto del campo activo entre renders
  const active = document.activeElement && document.activeElement.id;
  const sel = active && document.activeElement.selectionStart;
  // FLIP: posiciones de las filas marcadas con data-flip (clasificación de la liga) antes de repintar
  const flipTop = el => el.getBoundingClientRect().top - el.parentElement.getBoundingClientRect().top;
  const flip = new Map([...main.querySelectorAll('[data-flip]')].map(el => [el.dataset.flip, flipTop(el)]));
  main.replaceChildren(...[].concat(nodes).flat().filter(Boolean));
  ui.shownTab = ready ? ui.tab : null;
  if (flip.size && !reduceMotion()) {
    for (const el of main.querySelectorAll('[data-flip]')) {
      const was = flip.get(el.dataset.flip);
      const dy = was == null ? 0 : was - flipTop(el);
      if (Math.abs(dy) > 1 && el.animate) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
    }
  }
  if (ui.expandFrom) {
    const from = ui.expandFrom; ui.expandFrom = null;
    if (!reduceMotion()) {
      const hero = main.querySelector('.area-detail-hero');
      if (hero && hero.animate) {
        const to = hero.getBoundingClientRect();
        const dx = from.left - to.left, dy = from.top - to.top;
        const sx = clamp(from.width / (to.width || 1), 0.35, 1), sy = clamp(from.height / (to.height || 1), 0.35, 1);
        hero.animate([
          { transformOrigin: 'top left', transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 0.78 },
          { transformOrigin: 'top left', transform: 'none', opacity: 1 }
        ], { duration: 340, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
        const children = [...main.children];
        children.slice(children.indexOf(hero) + 1).forEach((el, idx) => {
          el.animate([
            { transform: 'translateY(14px) scale(0.985)', opacity: 0 },
            { transform: 'none', opacity: 1 }
          ], { duration: 260, delay: 60 + idx * 35, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'both' });
        });
      }
    }
  }
  if (ui.enter) { ui.enter = false; main.classList.remove('enter'); void main.offsetWidth; main.classList.add('enter'); setTimeout(() => main.classList.remove('enter'), 600); }
  if (active) { const el = document.getElementById(active); if (el && el !== document.activeElement && main.contains(el)) { el.focus(); try { if (sel != null) el.setSelectionRange(sel, sel); } catch { /* no aplica */ } } }
  paintSync();
}

// ─── Arranque ────────────────────────────────────────────────────────────────
function loadFonts() {
  if (document.getElementById('gf-css')) return;
  const l = document.createElement('link');
  l.id = 'gf-css'; l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=Martian+Mono:wght@400;500;600&display=swap';
  document.head.appendChild(l);
}
function hideSplash() {
  const sp = document.getElementById('splash');
  if (!sp || sp.dataset.out) return;
  sp.dataset.out = '1';
  if (reduceMotion()) { sp.remove(); return; }
  const wait = Math.max(0, 650 - (performance.now ? performance.now() : 650));
  setTimeout(() => {
    sp.classList.add('out');
    setTimeout(() => sp.remove(), 210);
  }, wait);
}
function onSessionLost() { dropCache(); S.loaded = false; S.me = null; render(); hideSplash(); }
// Al arrancar, si el día sigue pendiente se abre en Hoy (una sola vez: no pisa la navegación posterior)
let startTabDone = false;
function pickStartTab() {
  if (startTabDone || !S.me || !S.areas.length) return;
  startTabDone = true;
  if (ui.tab !== 'hoy' && !SUB_TABS.includes(ui.tab) && !mySeries().todayMet) {
    ui.tab = 'hoy';
    history.replaceState({ ...(history.state || {}), d: navDepth(), tab: 'hoy' }, '');
  }
}
async function boot() {
  loadFonts();
  if (!api.hasSession()) { render(); hideSplash(); return; }
  // Pinta al instante lo último guardado y refresca en segundo plano
  const cached = !S.loaded && readCache();
  if (cached) {
    applyData(cached.d);
    pickStartTab();
    render();
    hideSplash();
    if (S.leagueId) quiet(loadLeague().then(render));
  } else render();
  try { await loadAll(); }
  catch (e) {
    if (cached && api.hasSession()) { toast('Sin conexión: ves lo último guardado. ' + (e.message || ''), 'bad'); return; }
    document.getElementById('main').replaceChildren(h('div', { class: 'auth' }, emptyBox('No se ha podido cargar', e.message || ERR.red, btn('Reintentar', boot))));
    hideSplash();
    return;
  }
  pickStartTab();
  checkAchievements();
  if (S.leagueId && !cached) quiet(loadLeague().then(render));
  render();
  hideSplash();
  syncPushSub();
  appleBootSync();
  if (!opened) {
    opened = true;
    track('app_open', { standalone: isStandalone(), apk: !!nativeApp(), cached: !!cached });
    claimRef();
    if (proReturn === 'ok') confirmPro();
    else if (proReturn === 'cancel') toast('Pago cancelado. No se ha cobrado nada.');
  }
  if (!openPendingJoin()) maybeAskNotif();
}
let opened = false;
// Tras pagar, Stripe avisa al servidor por webhook en segundos. Se consulta hasta 10 veces (≈40 s).
async function confirmPro() {
  if (isPro()) { toast('¡Ya eres Pro!', 'good'); return; }
  toast('Pago recibido. Activando tu Pro…', 'good');
  for (let i = 0; i < 10; i++) {
    await new Promise(r => setTimeout(r, i < 3 ? 2500 : 5000));
    try { await loadAll(); } catch { continue; }
    if (isPro()) {
      render(); haptic('success');
      track('pro_active', { tries: i + 1 });
      openSheet({ type: 'pro' });
      toast('¡Ya eres Pro! Gracias por apoyar 3678%.', 'good');
      return;
    }
  }
  render();
  toast('Tu pago está confirmado. Pro se activará en cuanto Stripe nos avise; si en unos minutos no lo ves, cierra y abre la app.');
}
// Invitación de liga guardada (sobrevive a la confirmación por email: el enlace del correo pierde ?liga=)
const JOIN_TTL = 7 * 864e5;
function openPendingJoin() {
  const p = store.get('p3678_join', null);
  if (!p) return false;
  if (typeof p !== 'object' || !p.code || Date.now() - (p.at || 0) > JOIN_TTL) { store.del('p3678_join'); return false; }
  if (!S.me || !S.areas.length || ui.sheet) return false;
  store.del('p3678_join');
  openSheet({ type: 'join', code: p.code });
  return true;
}

document.getElementById('go-home').addEventListener('click', () => goTab('progreso'));
document.getElementById('go-pro').addEventListener('click', () => openPro('top'));
document.getElementById('go-me').addEventListener('click', () => ui.tab === 'ajustes' ? navBack('perfil') : goTab(ui.tab === 'perfil' ? (ui.prevTab || 'progreso') : 'perfil'));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ui.sheet && ui.sheet.type !== 'password') closeSheet(); });
window.addEventListener('resize', () => placePill(true));
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => placePill(true));
document.addEventListener('click', e => { if (e.target.closest('.seg button')) haptic('tap'); });
window.addEventListener('online', paintSync);
window.addEventListener('offline', paintSync);
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); ui.installEvt = e; });
// Cada 30 s: cuenta atrás hasta medianoche, aviso de racha en riesgo a las 20:00 y, si ha cambiado
// el día, recarga (racha e índice nuevos). Devuelve true si ya ha lanzado una recarga.
let lastDay = dk();
function tick() {
  const cd = document.getElementById('countdown');
  if (cd) cd.textContent = hm(minutesToMidnight());
  if (dk() !== lastDay && S.loaded) { lastDay = dk(); quiet(loadAll().then(render)); return true; }
  if (S.loaded && S.me && S.areas.length && streakRisk(mySeries()) !== ui.lastRisk) render();
  return false;
}
// Los temporizadores solo corren con la app a la vista (ahorra batería y datos en segundo plano)
let timers = [];
function stopTimers() { timers.forEach(clearInterval); timers = []; }
function startTimers() {
  stopTimers();
  timers = [
    setInterval(tick, 30000),
    setInterval(() => { if (ui.tab === 'liga' && S.leagueId) quiet(loadLeague().then(render)); }, 60000)
  ];
}
// Al volver a la app tras un rato, se refrescan los datos (otro móvil, cambio de día, la liga)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') { stopTimers(); return; }
  startTimers();
  if (!tick() && S.loaded && Date.now() - ui.lastLoad > 30000) quiet(loadAll().then(() => S.leagueId ? loadLeague() : null).then(render));
});
if (document.visibilityState === 'visible') startTimers();

// Invitación por enlace (?liga=CODIGO) y vuelta desde el email (#access_token=…)
const params = new URLSearchParams(location.search);
if (params.get('liga')) store.set('p3678_join', { code: params.get('liga').toUpperCase().slice(0, 8), at: Date.now() });
// Referido (?ref=usuario): se guarda hasta que el servidor lo premie o lo descarte (ver claimRef)
if (params.get('ref')) store.set('p3678_ref', params.get('ref').trim().slice(0, 20));
// Vuelta desde Stripe Checkout: el webhook puede tardar unos segundos en activar Pro
const proReturn = params.get('pro');
if (params.has('liga') || params.has('ref') || params.has('pro')) history.replaceState(null, '', location.pathname + (DEMO && params.has('demo') ? '?demo' : ''));
if (!DEMO && location.hash.includes('access_token')) {
  const type = api.adoptRecovery(location.hash);
  history.replaceState(null, '', location.pathname);
  if (type === 'recovery') setTimeout(() => openSheet({ type: 'password' }), 400);
}
if (!DEMO && location.hash.includes('error_description')) {
  const q = new URLSearchParams(location.hash.slice(1));
  ui.authErr = 'El enlace no es válido o ha caducado. ' + (q.get('error_description') || '');
  history.replaceState(null, '', location.pathname);
}
ui.tab = store.get('p3678_tab', 'progreso');
if (ui.tab === 'tu' || !TABS.some(t => t[0] === ui.tab)) ui.tab = 'progreso';
// Entrada base del historial: todo lo que se abra encima (hojas, subpantallas) se cierra con Atrás
history.replaceState({ d: 0, tab: ui.tab }, '');
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  const hadCtrl = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  // Nueva versión activa: se ofrece recargar en vez de hacerlo a mitad de lo que estés haciendo
  let updateShown = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadCtrl || updateShown) return;
    updateShown = true;
    toast('Nueva versión disponible', null, { label: 'Actualizar', ico: 'sube', ms: 12000, run: () => location.reload() });
  });
}
boot();
})();
