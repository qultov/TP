/**
 * Модуль продвинутой статистики и визуализации "Помощник ТП"
 */

import { state } from './state';
import { $, $$, vibrate } from './ui';

// Состояние вкладки статистики
export const statsState = {
    period: 'draft' as 'draft' | 'archive' | 'all',
    selectedArchiveId: null as number | null,
    calendarYear: undefined as number | undefined,
    calendarMonth: undefined as number | undefined
};

const RU_MONTHS = [
    'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
    'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
];

/**
 * Инициализация элементов статистики
 */
export function initStats() {
    updateStatsDropdown();
}

/**
 * Парсер даты архивной записи (возвращает объект Date)
 */
function getArchiveRecordDate(rec: { id: number; date: string }): Date {
    const d1 = new Date(rec.id);
    if (!isNaN(d1.getTime()) && d1.getFullYear() > 2000) {
        return d1;
    }
    try {
        const clean = rec.date.split(',')[0].trim();
        const parts = clean.split('.');
        if (parts.length === 3) {
            const day = parseInt(parts[0], 10);
            const month = parseInt(parts[1], 10) - 1;
            const year = parseInt(parts[2], 10);
            const d2 = new Date(year, month, day);
            if (!isNaN(d2.getTime())) return d2;
        }
    } catch (e) {}
    
    const d3 = new Date(rec.date);
    if (!isNaN(d3.getTime())) return d3;
    
    return new Date();
}

/**
 * Получение списка дней в архиве с метаданными
 */
function getArchiveDaysList() {
    if (!state.archive) return [];
    return state.archive.map(rec => {
        return {
            id: rec.id,
            itemsCount: rec.items ? rec.items.length : 0,
            dateObj: getArchiveRecordDate(rec)
        };
    });
}

/**
 * Смена месяца в календаре статистики
 */
export function changeStatsCalendarMonth(offset: number) {
    if (statsState.calendarYear === undefined || statsState.calendarMonth === undefined) {
        const now = new Date();
        statsState.calendarYear = now.getFullYear();
        statsState.calendarMonth = now.getMonth();
    }
    
    statsState.calendarMonth += offset;
    if (statsState.calendarMonth > 11) {
        statsState.calendarMonth = 0;
        statsState.calendarYear++;
    } else if (statsState.calendarMonth < 0) {
        statsState.calendarMonth = 11;
        statsState.calendarYear--;
    }
    renderCalendar();
}

/**
 * Выбор архивной записи из календаря
 */
export function selectCalendarArchive(id: number) {
    statsState.selectedArchiveId = id;
    statsState.period = 'archive'; // Switch to selected day's stats
    
    // Синхронизируем скрытый select для совместимости
    const select = $('statsArchiveDateSelect') as HTMLSelectElement;
    if (select) {
        select.value = String(id);
    }
    
    renderCalendar();
    renderAdvancedStats();
}

/**
 * Показ суммарной статистики за все время
 */
export function selectArchiveAllTime() {
    statsState.period = 'all';
    renderCalendar();
    renderAdvancedStats();
}

/**
 * Отрисовка интерактивного календаря-сетки
 */
export function renderCalendar() {
    const container = $('statsCalendarContainer');
    if (!container) return;

    if (!state.archive || state.archive.length === 0) {
        container.innerHTML = `
            <div class="stats-calendar-card" style="display:flex; flex-direction:column; align-items:center; justify-content:center; padding: 24px; text-align:center; color: var(--text-sec);">
                <div style="font-size: 28px; margin-bottom: 8px;">📅</div>
                <div style="font-size: 13px; font-weight: 500;">В истории пока нет записей</div>
                <div style="font-size: 11px; margin-top: 4px; opacity:0.6;">Завершите день на вкладке «Список», чтобы данные попали в архив и аналитику.</div>
            </div>
        `;
        return;
    }

    const archiveDays = getArchiveDaysList();
    
    // Настраиваем выбранный месяц/год просмотра
    if (statsState.calendarYear === undefined || statsState.calendarMonth === undefined) {
        if (statsState.selectedArchiveId !== null) {
            const activeRec = state.archive.find(r => r.id === statsState.selectedArchiveId);
            if (activeRec) {
                const activeDate = getArchiveRecordDate(activeRec);
                statsState.calendarYear = activeDate.getFullYear();
                statsState.calendarMonth = activeDate.getMonth();
            }
        } else {
            const now = new Date();
            statsState.calendarYear = now.getFullYear();
            statsState.calendarMonth = now.getMonth();
        }
    }

    const today = new Date();
    
    const firstDayObj = new Date(statsState.calendarYear, statsState.calendarMonth, 1);
    let startDayOfWeek = firstDayObj.getDay(); 
    startDayOfWeek = startDayOfWeek === 0 ? 6 : startDayOfWeek - 1; // 0 - Пн, 6 - Вс
    
    const daysInMonth = new Date(statsState.calendarYear, statsState.calendarMonth + 1, 0).getDate();
    const prevMonthDays = new Date(statsState.calendarYear, statsState.calendarMonth, 0).getDate();

    const cells: any[] = [];
    
    // Заполняем дни из предыдущего месяца
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
        const d = prevMonthDays - i;
        const m = statsState.calendarMonth === 0 ? 11 : statsState.calendarMonth - 1;
        const y = statsState.calendarMonth === 0 ? statsState.calendarYear - 1 : statsState.calendarYear;
        cells.push({
            day: d,
            isOtherMonth: true,
            dateObj: new Date(y, m, d)
        });
    }

    // Заполняем дни текущего месяца
    for (let d = 1; d <= daysInMonth; d++) {
        const cellDateObj = new Date(statsState.calendarYear, statsState.calendarMonth, d);
        const record = archiveDays.find(ad => {
            return ad.dateObj.getDate() === d &&
                   ad.dateObj.getMonth() === statsState.calendarMonth &&
                   ad.dateObj.getFullYear() === statsState.calendarYear;
        });
        cells.push({
            day: d,
            isOtherMonth: false,
            dateObj: cellDateObj,
            record: record
        });
    }

    // Заполняем дни из следующего месяца
    const rem = cells.length % 7;
    if (rem > 0) {
        const nextDaysNeeded = 7 - rem;
        for (let d = 1; d <= nextDaysNeeded; d++) {
            const m = statsState.calendarMonth === 11 ? 0 : statsState.calendarMonth + 1;
            const y = statsState.calendarMonth === 11 ? statsState.calendarYear + 1 : statsState.calendarYear;
            cells.push({
                day: d,
                isOtherMonth: true,
                dateObj: new Date(y, m, d)
            });
        }
    }

    const weekdaysHtml = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(w => `
        <div class="calendar-weekday">${w}</div>
    `).join('');

    const daysHtml = cells.map(cell => {
        const isToday = cell.dateObj.getDate() === today.getDate() &&
                       cell.dateObj.getMonth() === today.getMonth() &&
                       cell.dateObj.getFullYear() === today.getFullYear();
        
        let classes = ['calendar-day-cell'];
        if (cell.isOtherMonth) classes.push('other-month');
        
        let clickAttr = '';
        let badgeHtml = '';
        
        if (cell.record) {
            classes.push('has-data');
            if (statsState.period === 'archive' && statsState.selectedArchiveId === cell.record.id) {
                classes.push('selected');
            }
            clickAttr = `onclick="vibrate(5);selectCalendarArchive(${cell.record.id})"`;
            badgeHtml = `<div class="day-badge">${cell.record.itemsCount}</div>`;
        }

        const todayIndicator = isToday ? `<div class="calendar-today-indicator" title="Сегодня"></div>` : '';

        return `
            <div class="${classes.join(' ')}" ${clickAttr}>
                <span style="font-weight:inherit;position:relative;z-index: 1;">${cell.day}</span>
                ${badgeHtml}
                ${todayIndicator}
            </div>
        `;
    }).join('');

    container.innerHTML = `
        <div class="stats-calendar-card">
            <div class="calendar-header">
                <div class="calendar-title">
                    📅 ${RU_MONTHS[statsState.calendarMonth]} ${statsState.calendarYear}
                </div>
                <div style="display: flex; gap: 6px;">
                    <button class="calendar-nav-btn" onclick="vibrate(5);changeStatsCalendarMonth(-1)" title="Предыдущий месяц">◀</button>
                    <button class="calendar-nav-btn" onclick="vibrate(5);changeStatsCalendarMonth(1)" title="Следующий месяц">▶</button>
                </div>
            </div>
            <div class="calendar-weekdays">
                ${weekdaysHtml}
            </div>
            <div class="calendar-grid">
                ${daysHtml}
            </div>
            <div style="border-top: 1px solid rgba(255, 255, 255, 0.05); margin-top: 12px; padding-top: 12px;">
                <button class="btn-all-time-toggle ${statsState.period === 'all' ? 'active' : ''}" onclick="vibrate(10);selectArchiveAllTime()">
                    ♾️ Показать суммарно за все время
                </button>
            </div>
        </div>
    `;
}

/**
 * Обновление списка архивных дат в выпадающем меню и перерисовка календаря
 */
export function updateStatsDropdown() {
    const select = $('statsArchiveDateSelect') as HTMLSelectElement;
    if (!select) return;

    select.innerHTML = '';
    
    if (!state.archive || state.archive.length === 0) {
        const opt = new Option('Архив пуст', '');
        opt.disabled = true;
        opt.selected = true;
        select.add(opt);
        statsState.selectedArchiveId = null;
        
        renderCalendar();
        return;
    }

    // Загружаем уникальные архивные записи
    state.archive.forEach((rec) => {
        let label = rec.date;
        try {
            const dateObj = getArchiveRecordDate(rec);
            if (!isNaN(dateObj.getTime())) {
                label = dateObj.toLocaleDateString('ru-RU', { 
                    day: 'numeric', 
                    month: 'long', 
                    year: 'numeric' 
                });
            }
        } catch (e) {}
        
        const count = rec.items ? rec.items.length : 0;
        const opt = new Option(`${label} (${count} заяв.)`, String(rec.id));
        select.add(opt);
    });

    // Настраиваем выбранный архивный ID по умолчанию (последний сохраненный день)
    if (statsState.selectedArchiveId === null || !state.archive.some(r => r.id === statsState.selectedArchiveId)) {
        statsState.selectedArchiveId = state.archive[state.archive.length - 1].id;
    }
    
    select.value = String(statsState.selectedArchiveId);

    // Автоматическая подстройка под выбранный архивный день
    const activeRec = state.archive.find(r => r.id === statsState.selectedArchiveId);
    if (activeRec) {
        const activeDate = getArchiveRecordDate(activeRec);
        statsState.calendarYear = activeDate.getFullYear();
        statsState.calendarMonth = activeDate.getMonth();
    }

    renderCalendar();
}

/**
 * Переключение активного периода статистики
 */
export function switchStatsPeriod(p: 'draft' | 'archive' | 'all') {
    statsState.period = p;

    // Снимаем класс со всех кнопок переключателя
    const btnDraft = $('btnStatsDraft');
    const btnAll = $('btnStatsAll');

    if (btnDraft) btnDraft.classList.remove('active-report');
    if (btnAll) btnAll.classList.remove('active-report');

    // Навешиваем активный класс
    if (p === 'draft') {
        if (btnDraft) btnDraft.classList.add('active-report');
    } else {
        if (btnAll) btnAll.classList.add('active-report');
    }

    // Показываем/скрываем селектор архивного дня
    const selectorBlock = $('statsArchiveDaySelectorBlock');
    if (selectorBlock) {
        selectorBlock.style.display = (p === 'archive' || p === 'all') ? 'block' : 'none';
    }

    if (p === 'all') {
        renderCalendar();
    } else if (p === 'archive') {
        const select = $('statsArchiveDateSelect') as HTMLSelectElement;
        if (select && select.value) {
            statsState.selectedArchiveId = parseInt(select.value, 10);
        }
        updateStatsDropdown();
    }

    renderAdvancedStats();
}

/**
 * Извлечение списка заявок по выбранному периоду
 */
function getSelectedPeriodItems(): any[] {
    if (statsState.period === 'draft') {
        return state.draft || [];
    }
    
    if (statsState.period === 'archive') {
        const select = $('statsArchiveDateSelect') as HTMLSelectElement;
        if (select && select.value) {
            statsState.selectedArchiveId = parseInt(select.value, 10);
        }
        const record = state.archive.find(r => r.id === statsState.selectedArchiveId);
        return record ? (record.items || []) : [];
    }
    
    if (statsState.period === 'all') {
        let all: any[] = [];
        state.archive.forEach(rec => {
            if (rec.items) all = all.concat(rec.items);
        });
        if (state.draft) {
            all = all.concat(state.draft);
        }
        return all;
    }

    return [];
}

/**
 * Парсер сумм как в отчётах
 */
function parsePrice(amountsStr: string): number {
    if (!amountsStr) return 0;
    let total = 0;
    amountsStr.split('/').forEach((part: string) => {
        const num = parseInt(part.replace(/\D/g, ''), 10);
        if (!isNaN(num)) {
            total += num;
        }
    });
    return total;
}

/**
 * Красивый форматировщик чисел (разделение тысяч пробелами)
 */
function formatNumberWithSpaces(num: number): string {
    return String(num).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/**
 * Пересчет и рендеринг продвинутой статистики
 */
export function renderAdvancedStats() {
    const items = getSelectedPeriodItems();

    // Update active period description text in subtitle
    const descEl = $('statsPeriodDescription');
    if (descEl) {
        if (statsState.period === 'draft') {
            descEl.textContent = 'Показатели за текущий день';
        } else if (statsState.period === 'all') {
            descEl.textContent = 'Суммарные показатели за все время';
        } else if (statsState.period === 'archive') {
            const activeRec = state.archive.find(r => r.id === statsState.selectedArchiveId);
            if (activeRec) {
                let label = activeRec.date;
                try {
                    const dateObj = getArchiveRecordDate(activeRec);
                    if (!isNaN(dateObj.getTime())) {
                        label = dateObj.toLocaleDateString('ru-RU', { 
                            day: 'numeric', 
                            month: 'long', 
                            year: 'numeric' 
                        });
                    }
                } catch(e){}
                descEl.textContent = `Архив за ${label}`;
            } else {
                descEl.textContent = 'Архивный день';
            }
        }
    }

    // 1. Считаем базовые метрики
    let totalSum = 0;
    const totalOrders = items.length;
    const uniqueClientsSet = new Set<string>();

    // Метрики по доставкам
    let directCount = 0;
    let directSum = 0;
    let transitCount = 0;
    let transitSum = 0;

    // Группировки
    const routeGroupsSum: Record<string, number> = {};
    const routeGroupsCount: Record<string, number> = {};
    const clientGroupsSum: Record<string, number> = {};

    items.forEach((item) => {
        const val = parsePrice(item.amounts);
        totalSum += val;

        if (item.name) {
            uniqueClientsSet.add(item.name.trim().toLowerCase());
        }

        // Тип доставки
        if (item.isTransit) {
            transitCount++;
            transitSum += val;
        } else {
            directCount++;
            directSum += val;
        }

        // По маршрутам
        const rName = item.route || 'Без маршрута';
        routeGroupsSum[rName] = (routeGroupsSum[rName] || 0) + val;
        routeGroupsCount[rName] = (routeGroupsCount[rName] || 0) + 1;

        // По клиентам
        if (item.name) {
            const clName = item.name.trim();
            clientGroupsSum[clName] = (clientGroupsSum[clName] || 0) + val;
        }
    });

    const avgCheck = totalOrders > 0 ? Math.round(totalSum / totalOrders) : 0;
    const uniqueClientsCount = uniqueClientsSet.size;

    // Заполняем текстовые KPI карточки в DOM
    const elAmount = $('statTotalAmount');
    const elOrders = $('statTotalOrders');
    const elAvg = $('statAvgCheck');
    const elClients = $('statUniqueClients');

    if (elAmount) elAmount.textContent = `${formatNumberWithSpaces(totalSum)} ₸`;
    if (elOrders) elOrders.textContent = String(totalOrders);
    if (elAvg) elAvg.textContent = `${formatNumberWithSpaces(avgCheck)} ₸`;
    if (elClients) elClients.textContent = String(uniqueClientsCount);

    // 2. Отрисовка интерактивной Donut-диаграммы
    const donutPercent = $('statDonutPercent');
    const circleDirect = $('statDonutDirect');
    const circleTransit = $('statDonutTransit');
    const textDirect = $('statTextDirect');
    const textTransit = $('statTextTransit');

    const totalRadiusPercent = 251.3; // 2 * Math.PI * 40 (circumference)

    if (totalOrders === 0) {
        if (donutPercent) donutPercent.textContent = '0%';
        if (circleDirect) circleDirect.setAttribute('stroke-dashoffset', String(totalRadiusPercent));
        if (circleTransit) circleTransit.setAttribute('stroke-dashoffset', String(totalRadiusPercent));
        if (textDirect) textDirect.textContent = '0 (0%)';
        if (textTransit) textTransit.textContent = '0 (0%)';
    } else {
        const directPercent = Math.round((directCount / totalOrders) * 100);
        const transitPercent = 100 - directPercent;

        if (donutPercent) {
            donutPercent.textContent = `${directPercent}%`;
        }

        // Пересчёт длин дуг на круге
        if (circleDirect) {
            // Direct занимает полный круг, из которого вычитается Transit
            circleDirect.setAttribute('stroke-dashoffset', '0');
        }
        if (circleTransit) {
            // Transit накладывается сверху. Его длина пропорциональна его проценту.
            // Смещение dashoffset: 251.3 - (251.3 * transitPercent / 100)
            const transitOffset = totalRadiusPercent - (totalRadiusPercent * transitPercent) / 100;
            circleTransit.setAttribute('stroke-dashoffset', String(transitOffset));
        }

        if (textDirect) {
            textDirect.textContent = `${directCount} (${formatNumberWithSpaces(directSum)} ₸)`;
        }
        if (textTransit) {
            textTransit.textContent = `${transitCount} (${formatNumberWithSpaces(transitSum)} ₸)`;
        }
    }

    // 3. Диаграмма распределения по маршрутам (прогресс-бары)
    const routesList = $('statRoutesBarChartList');
    if (routesList) {
        const sortedRoutes = Object.keys(routeGroupsSum).sort((a, b) => routeGroupsSum[b] - routeGroupsSum[a]);
        
        if (sortedRoutes.length === 0) {
            routesList.innerHTML = '<div class="empty-state" style="padding: 10px 0;"><small style="opacity:0.6">Нет активных заявок</small></div>';
        } else {
            // Ищем макс. сумму для шкалирования
            const maxVal = Math.max(...Object.values(routeGroupsSum));
            
            routesList.innerHTML = sortedRoutes.map(route => {
                const sum = routeGroupsSum[route];
                const count = routeGroupsCount[route];
                const barWidth = maxVal > 0 ? (sum / maxVal) * 100 : 0;
                
                return `
                <div style="display: flex; flex-direction: column; gap: 4px; animation: fadeIn var(--anim-fast) forwards;">
                    <div style="display: flex; justify-content: space-between; font-size: 13px;">
                        <span style="color: var(--text-main); font-weight: 600;">🗺  Маршрут ${route}</span>
                        <span style="font-family: var(--font-mono); color: var(--text-sec); font-size: 12px;">
                            ${count} заяв. • <span style="color: var(--primary-text); font-weight: 500;">${formatNumberWithSpaces(sum)} ₸</span>
                        </span>
                    </div>
                    <div style="height: 10px; background: rgba(255, 255, 255, 0.04); border-radius: 6px; overflow: hidden; width: 100%;">
                        <div style="height: 100%; width: ${barWidth}%; background: var(--primary-gradient); border-radius: 6px; transition: width 0.6s cubic-bezier(0.16, 1, 0.3, 1);"></div>
                    </div>
                </div>
                `;
            }).join('');
        }
    }

    // 4. Топ контрагентов
    const topClientsList = $('statTopClientsList');
    if (topClientsList) {
        const sortedClients = Object.keys(clientGroupsSum)
            .sort((a, b) => clientGroupsSum[b] - clientGroupsSum[a])
            .slice(0, 5); // Только ТОП-5
            
        if (sortedClients.length === 0) {
            topClientsList.innerHTML = '<div class="empty-state" style="padding: 10px 0;"><small style="opacity:0.6">Список пуст</small></div>';
        } else {
            topClientsList.innerHTML = sortedClients.map((client, idx) => {
                const sum = clientGroupsSum[client];
                const share = totalSum > 0 ? Math.round((sum / totalSum) * 100) : 0;
                
                return `
                <div style="display: flex; flex-direction: column; gap: 4px; animation: fadeIn var(--anim-fast) forwards;">
                    <div style="display: flex; justify-content: space-between; font-size: 12px; align-items: center;">
                        <span style="color: var(--text-main); font-weight: 500; text-overflow: ellipsis; overflow: hidden; white-space: nowrap; max-width: 60%;">${idx + 1}. ${client}</span>
                        <span style="font-family: var(--font-mono); color: var(--accent); font-weight: 600;">
                            ${formatNumberWithSpaces(sum)} ₸ <span style="font-size: 10px; color: var(--text-sec); font-weight: 400; margin-left: 2px;">(${share}%)</span>
                        </span>
                    </div>
                    <div style="height: 6px; background: rgba(255, 255, 255, 0.03); border-radius: 3px; overflow: hidden; width: 100%;">
                        <div style="height: 100%; width: ${share}%; background: linear-gradient(90deg, var(--accent) 0%, #047857 100%); border-radius: 3px; transition: width 0.6s ease;"></div>
                    </div>
                </div>
                `;
            }).join('');
        }
    }
}
