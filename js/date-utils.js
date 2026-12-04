/**
 * Utilidades de fecha sin deriva de zona horaria.
 * Todas las fechas de día completo se manipulan como 'YYYY-MM-DD'.
 */

/**
 * Devuelve la fecha actual local en formato 'YYYY-MM-DD'.
 */
export function getTodayISO() {
  const now = new Date();
  return formatLocalDateISO(now);
}

export function formatLocalDateISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatLocalDateTimeISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

/**
 * Suma o resta días a una cadena 'YYYY-MM-DD' usando aritmética UTC pura.
 */
export function addDaysISO(dateStr, days) {
  const onlyDate = String(dateStr).slice(0, 10);
  const [y, m, d] = onlyDate.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  const yy = utc.getUTCFullYear();
  const mm = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(utc.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Convierte un rango inclusivo de nuestra tarea al formato que espera FullCalendar
 * (en FullCalendar, `end` para eventos allDay es exclusivo).
 */
export function inclusiveToFcRange(startDate, endDate, allDay) {
  if (allDay) {
    const start = String(startDate).slice(0, 10);
    const endInclusive = String(endDate || start).slice(0, 10);
    const safeEnd = endInclusive < start ? start : endInclusive;
    return {
      start,
      end: addDaysISO(safeEnd, 1),
      allDay: true,
    };
  }

  const start = normalizeDateTime(startDate, '09:00');
  let end = normalizeDateTime(endDate || startDate, '10:00');
  if (end <= start) {
    // Asegurar al menos 30 minutos visibles
    const parsed = new Date(start);
    parsed.setMinutes(parsed.getMinutes() + 30);
    end = formatLocalDateTimeISO(parsed);
  }
  return {
    start,
    end,
    allDay: false,
  };
}

/**
 * Convierte el rango devuelto por FullCalendar (select, eventDrop, eventResize)
 * a nuestro formato inclusivo.
 */
export function fcRangeToInclusive(start, end, allDay) {
  if (allDay) {
    const startISO = formatLocalDateISO(start);
    if (!end) {
      return { startDate: startISO, endDate: startISO };
    }
    // En FullCalendar allDay, `end` es exclusivo (medianoche del día siguiente)
    const endExclusiveISO = formatLocalDateISO(end);
    const endInclusive = addDaysISO(endExclusiveISO, -1);
    return {
      startDate: startISO,
      endDate: endInclusive < startISO ? startISO : endInclusive,
    };
  }

  const startISO = formatLocalDateTimeISO(start);
  let endISO;
  if (end) {
    endISO = formatLocalDateTimeISO(end);
  } else {
    const plusOneHour = new Date(start.getTime() + 60 * 60 * 1000);
    endISO = formatLocalDateTimeISO(plusOneHour);
  }
  return {
    startDate: startISO,
    endDate: endISO < startISO ? startISO : endISO,
  };
}

export function normalizeDateTime(val, defaultTime = '09:00') {
  if (!val) return `${getTodayISO()}T${defaultTime}`;
  const s = String(val);
  if (s.length === 10) return `${s}T${defaultTime}`;
  return s.slice(0, 16);
}

/**
 * Comprueba si una tarea cubre la fecha `dayISO` ('YYYY-MM-DD').
 */
export function taskCoversDay(task, dayISO) {
  const s = String(task.startDate).slice(0, 10);
  const e = String(task.endDate || task.startDate).slice(0, 10);
  return dayISO >= s && dayISO <= e;
}

/**
 * Comprueba si una tarea está atrasada respecto a hoy (no completada y fecha final < hoy).
 */
export function isTaskOverdue(task, todayISO = getTodayISO()) {
  if (task.status === 'completed') return false;
  const endDay = String(task.endDate || task.startDate).slice(0, 10);
  return endDay < todayISO;
}

/**
 * Formatea un rango de fechas para mostrarlo de forma legible en español.
 */
export function formatTaskDateRange(task) {
  const startDay = String(task.startDate).slice(0, 10);
  const endDay = String(task.endDate || task.startDate).slice(0, 10);

  const fmtShort = (iso) => {
    const [y, m, d] = iso.split('-');
    return `${d}/${m}`;
  };

  if (task.allDay) {
    return startDay === endDay ? fmtShort(startDay) : `${fmtShort(startDay)} → ${fmtShort(endDay)}`;
  }

  const startTime = String(task.startDate).slice(11, 16) || '09:00';
  const endTime = String(task.endDate).slice(11, 16) || '10:00';
  if (startDay === endDay) {
    return `${fmtShort(startDay)} ${startTime}-${endTime}`;
  }
  return `${fmtShort(startDay)} ${startTime} → ${fmtShort(endDay)} ${endTime}`;
}
