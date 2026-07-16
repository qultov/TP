/**
 * Главный entrypoint приложения "Помощник ТП" v28 (Unified UI)
 */

import '../css/styles.css';

import { state, tempState, loadData, saveData, DEFAULTS, DEFAULT_HINTS, parseList, getSearchCode, DB, ArchiveRecord } from './state';
import { 
    $, $$, vibrate, showToast, closeSheet, showCustomAlert, showCustomConfirm,
    toggleAddressMode, toggleTransitMode, toggleLocationMode, setupKeyboardBehavior, 
    setupBottomSheetSwipe, setupDragItem, initSmartScroll, installPWA,
    formatAddressLandmark, renderCardHtml, openGenericRouteSheet, formatAmount
} from './ui';
import { 
    setupAutocomplete, handlePointSelection, openSwitchParentSheet, 
    checkRouteBinding, resetPart, checkContextDifferences, resetToOriginalContext,
    applyRulesAndContext
} from './autocomplete';
import { 
    updateBadgesFromInputs, renderManagerList, openPointsManagerScreen, 
    renderPointsManager, openPointEditor, renderParentsList, renderSynonymPreview,
    detachSpecificParent, detachFromAllParents, attachChildToNewParent, convertToChild,
    openSynonymSelector, renderSynonymChips, handleSynonymClick, closeSynonymSelector,
    savePointUnified, deletePointFromEditor, openRoutesManagerScreen, renderRoutesManager,
    openRouteEditor, saveRouteFromEditor, deleteRouteFromEditor, openNotesManagerScreen,
    openNoteEditor, saveNoteFromEditor, deleteNoteFromEditor, openContactsManagerScreen,
    openContactEditor, saveContactFromEditor, deleteContactFromEditor, openDataManagerScreen,
    exportData, fullReset
} from './managers';
import { 
    generateOperatorText, copyReportText, renderReports, handleSendReport,
    processOperatorSend, executeSend, sendToWhatsapp, openOperatorSendSheet
} from './reports';
import { 
    initStats, switchStatsPeriod, renderAdvancedStats, updateStatsDropdown, 
    changeStatsCalendarMonth, selectCalendarArchive, renderCalendar, selectArchiveAllTime 
} from './stats';

// Выставляем функции в глобальную область видимости (window) для полной совместимости с inline-HTML
function switchReportTab(type: 'operator' | 'expeditor') {
    vibrate(15);
    const opBtn = $('btnReportOp');
    const exBtn = $('btnReportEx');
    const opView = $('viewReportOp');
    const exView = $('viewReportEx');
    if (type === 'operator') {
        if (opBtn) opBtn.classList.add('active-report');
        if (exBtn) exBtn.classList.remove('active-report');
        if (opView) opView.style.display = 'flex';
        if (exView) exView.style.display = 'none';
    } else {
        if (opBtn) opBtn.classList.remove('active-report');
        if (exBtn) exBtn.classList.add('active-report');
        if (opView) opView.style.display = 'none';
        if (exView) exView.style.display = 'flex';
    }
    // Update SmartScroll immediately
    const trigger = () => {
        if ($('reportOperator')) $('reportOperator').dispatchEvent(new Event('scroll'));
        if ($('reportExpeditor')) $('reportExpeditor').dispatchEvent(new Event('scroll'));
    };
    requestAnimationFrame(trigger);
    setTimeout(trigger, 50);
    setTimeout(trigger, 150);
}

// Вспомогательные функции ядра
function clearInput(id: string) {
    vibrate(10);
    const el = $(id);
    if (!el) return;
    el.value = '';
    el.dispatchEvent(new Event('input'));
    el.focus();
}

function resetForm() {
    $('pointInput').value = '';
    $('factAddressInput').value = '';
    $('noteInput').value = '';
    renderAmountInputs([]);
    $('routeSelect').value = '';
    $('btnToggleDiff').classList.remove('active-diff');
    $('diffAddressBlock').classList.remove('active');
    $('btnToggleTransit').classList.remove('active-transit');
    $('btnToggleLocation').classList.remove('active-location');
    $('locationBlock').classList.remove('active');
    $('exactAddressInput').value = '';
    $('landmarkInput').value = '';
    highlightActiveNotes('');
    state.editingId = null;
    $('mainActionBtn').textContent = 'Добавить в список';
    $('cancelEditBtn').style.display = 'none';
    $('editModeBanner').style.display = state.archiveEditId ? 'flex' : 'none';
    updateSelectButtons();

    $('mappingHintBlock').classList.remove('active', 'warning');
    const acts = $('hintActions');
    if (acts) acts.style.display = 'none';
    $('btnSwitchParent').style.display = 'none';

    state.originalContext = {
        hasRule: false, route: null, isTransit: null, isDiff: null, factAddr: null, address: '', landmark: ''
    };
    renderDraft();
}

function renderAmountInputs(v: string[]) {
    $('amountsContainer').innerHTML = '';
    v.forEach(addAmountInputToDom);
}

function addAmountField() {
    vibrate();
    const i = addAmountInputToDom('');
    if (i) i.focus();
}

function addAmountInputToDom(v: string) {
    const d = document.createElement('div');
    d.className = 'amount-row';
    const formattedVal = formatAmount(v);
    d.innerHTML = `<input type="text" inputmode="numeric" placeholder="Сумма" value="${formattedVal}"><button class="btn-remove" onclick="vibrate();this.parentElement.remove()">✕</button>`;
    
    const input = d.querySelector('input')!;
    input.addEventListener('input', (e: any) => {
        let val = e.target.value;
        let selectionStart = e.target.selectionStart;
        const digitsBeforeCursor = val.slice(0, selectionStart).replace(/\D/g, '').length;
        
        const clean = val.replace(/\D/g, '');
        const formatted = clean.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
        e.target.value = formatted;
        
        let targetPos = 0;
        let digitsCount = 0;
        while (targetPos < formatted.length && digitsCount < digitsBeforeCursor) {
            if (formatted[targetPos] !== ' ') {
                digitsCount++;
            }
            targetPos++;
        }
        e.target.setSelectionRange(targetPos, targetPos);
    });
    
    $('amountsContainer').appendChild(d);
    return input;
}

function updateSelectButtons() {
    const v = $('routeSelect').value;
    const b = $('routeSelectBtn');
    if (!b) return;

    if (v) {
        const hint = state.routeHints[v] || 'Нет подсказки';
        b.innerHTML = `
            <div style="display:flex; align-items:center; width:100%; padding: 10px 0;">
                <span style="font-size:16px; font-weight:bold; color:var(--text-main); flex-shrink:0;">${v}</span>
                <span style="color:var(--text-muted); opacity:0.5; margin:0 8px; flex-shrink:0;">|</span>
                <span style="font-size:12px; color:var(--text-sec); flex:1; text-align:left; line-height:1.4; white-space:normal; word-break:break-word;">${hint}</span>
            </div>
        `;
        b.style.opacity = '1';
        b.style.color = 'var(--text-main)';
        b.style.height = 'auto'; 
        b.style.minHeight = 'var(--control-height)'; 
    } else {
        b.innerHTML = 'Выберите маршрут...';
        b.style.color = 'var(--text-muted)';
        b.style.opacity = '0.7';
        b.style.height = 'var(--control-height)'; 
    }
}

function highlightActiveNotes(v: string) {
    const p = v.split(',').map(s => s.trim().toLowerCase());
    for (const c of $$('#sheetChipsWrapper .chip') as any) {
        c.classList.toggle('active', p.includes(c.textContent.toLowerCase()));
    }
}

// Рендеринг основного списка заявок
function renderTodayClosedBanner() {
    const banner = $('todayClosedBanner');
    if (!banner) return;

    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const todayDateStr = `${yyyy}-${mm}-${dd}`;

    const todayArchiveRecord = state.archive.find(r => r.rawDate === todayDateStr);

    if (todayArchiveRecord && !state.archiveEditId && state.draft.length === 0) {
        banner.innerHTML = `
            <div class="today-closed-banner-content">
                <span class="today-closed-banner-indicator"></span>
                <div class="today-closed-banner-text">
                    Смена за сегодня уже закрыта (в истории <strong>${todayArchiveRecord.items.length} шт.</strong>)
                </div>
            </div>
            <button class="today-closed-banner-btn" onclick="vibrate(15); resumeTodayDay(${todayArchiveRecord.id})">
                <span>⚡</span> Возобновить день
            </button>
        `;
        banner.style.display = 'flex';
    } else {
        banner.style.display = 'none';
        banner.innerHTML = '';
    }
}

function renderDraft() {
    renderTodayClosedBanner();
    const list = $('draftList');
    if (!list) return;
    const count = state.draft.length;
    $('draftCount').textContent = String(count);
    const badge = $('navBadge');
    if (badge) {
        badge.textContent = String(count);
        badge.style.display = count > 0 ? 'flex' : 'none';
        if (count > 0) {
            badge.style.animation = 'none';
            badge.offsetHeight; // триггер рефлоу
            badge.style.animation = 'popIn 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
        }
    }
    $('archiveBtn').style.display = (count > 0 || state.archiveEditId) ? 'flex' : 'none';
    
    const sumBlock = $('draftTotalSumBlock');
    const sumValue = $('draftTotalSumValue');

    list.innerHTML = '';
    if (count === 0) {
        const now = new Date();
        const yyyy = now.getFullYear();
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const dd = String(now.getDate()).padStart(2, '0');
        const todayDateStr = `${yyyy}-${mm}-${dd}`;
        
        const todayArchiveRecord = state.archive.find(r => r.rawDate === todayDateStr);
        
        if (todayArchiveRecord && !state.archiveEditId) {
            list.innerHTML = `
                <div class="empty-state" style="padding: 32px 16px; min-height: 250px; display: flex; flex-direction: column; justify-content: center; align-items: center;">
                    <div class="es-icon" style="font-size: 42px; margin-bottom: 12px; filter: drop-shadow(0 4px 12px rgba(16, 185, 129, 0.15));">🏁</div>
                    <div style="font-weight: 700; font-size: 16px; color: #fff; margin-bottom: 6px;">День за сегодня завершен</div>
                    <div style="font-size: 12.5px; color: var(--text-sec); margin-bottom: 24px; max-width: 250px; margin-left: auto; margin-right: auto; line-height: 1.5; text-align: center;">
                        Вы уже закрыли эту смену (<strong style="color: #10b981;">${todayArchiveRecord.items.length} шт.</strong>). Хотите добавить новые заявки в этот же отчёт?
                    </div>
                    <button class="btn-common btn-main" style="width: auto; padding: 12px 24px; border-radius: var(--radius-md); font-weight: 600; display: flex; align-items: center; gap: 8px; box-shadow: 0 4px 14px rgba(16, 185, 129, 0.25);" onclick="vibrate(15);resumeTodayDay(${todayArchiveRecord.id})">
                        <span>⚡</span> Возобновить день
                    </button>
                </div>
            `;
        } else {
            list.innerHTML = `<div class="empty-state"><div class="es-icon">📭</div>${state.archiveEditId ? 'Архив очищен' : 'Список пуст<br><small style="opacity:0.6;margin-top:4px;display:block">Перейдите на вкладку "Новая"</small>'}</div>`;
        }
        if (sumBlock) sumBlock.style.display = 'none';
        return;
    }

    let total = 0;
    state.draft.forEach(item => {
        if (item.amounts) {
            item.amounts.split('/').forEach((part: string) => {
                const num = parseInt(part.replace(/\D/g, ''), 10);
                if (!isNaN(num)) {
                    total += num;
                }
            });
        }
    });

    if (sumValue) {
        sumValue.textContent = String(total).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    }
    if (sumBlock) {
        sumBlock.style.display = 'flex';
    }

    state.draft.forEach((item, index) => {
        const el = document.createElement('div');
        el.className = `card ${state.editingId === item.id ? 'editing-focus' : ''}`;
        el.dataset.id = String(item.id);
        el.innerHTML = renderCardHtml(item);
        setupDragItem(el, item, index, () => {
            saveData();
        }, openItemContextMenu);
        list.appendChild(el);
    });
    try {
        renderReports();
    } catch (e) {}
}

function resumeTodayDay(id: number) {
    const rec = state.archive.find(r => r.id === id);
    if (!rec) return;
    
    showCustomConfirm(
        'Возобновить день?',
        `<div style="font-size: 13.5px; color: var(--text-sec); text-align: center; line-height: 1.5;">
            Все заявки за сегодня (<strong style="color: #fff; font-weight: 600;">${rec.items.length} шт.</strong>) будут возвращены в активный список.<br><br>
            Запись в истории временно удалится до повторного завершения дня.
        </div>`,
        'Да, возобновить',
        'Отмена',
        () => {
            vibrate(50);
            state.draft = [...rec.items];
            state.archive = state.archive.filter(r => r.id !== id);
            saveData();
            renderDraft();
            renderArchive();
            showToast('⚡ Смена возобновлена! Заявки возвращены в список.');
        }
    );
}

function openItemContextMenu(id: number, idx: number, item: any) {
    openMenuSheet(item.name, [
        { txt: 'Редактировать', icon: '✏️', action: () => loadForEdit(id), w: 1 },
        { txt: 'Создать копию', icon: '📄', action: () => duplicateItem(idx) },
        { txt: 'Скопировать отчет', icon: '📋', action: () => copyReportText(`${item.name} | ${item.amounts ? item.amounts + ' | ' : ''}${item.route}`) },
        { txt: 'Удалить заявку', icon: '🗑', action: () => deleteItem(idx), d: 1 }
    ]);
}

function loadForEdit(id: number) {
    const item = state.draft.find(i => i.id === id);
    if (!item) return;
    state.editingId = id;
    $('pointInput').value = item.name;
    renderAmountInputs(item.amounts ? item.amounts.split(' / ') : []);
    $('routeSelect').value = item.route;
    toggleTransitMode(!!item.isTransit);
    if (item.isDiff) {
        toggleAddressMode(true);
        $('factAddressInput').value = item.factAddr;
    } else {
        toggleAddressMode(false);
    }
    if (item.address || item.landmark) {
        $('exactAddressInput').value = item.address || '';
        $('landmarkInput').value = item.landmark || '';
        toggleLocationMode(true);
    } else {
        $('exactAddressInput').value = '';
        $('landmarkInput').value = '';
        toggleLocationMode(false);
    }
    $('noteInput').value = item.note || '';
    highlightActiveNotes(item.note || '');
    updateSelectButtons();
    $('mainActionBtn').textContent = 'Сохранить изменения';
    $('cancelEditBtn').style.display = 'block';
    goToTab(0);
}

function duplicateItem(i: number) {
    vibrate(15);
    state.draft.splice(i + 1, 0, { ...state.draft[i], id: Date.now(), isSentOp: false });
    saveData();
    renderDraft();
}

function deleteItem(i: number) {
    showCustomConfirm('Удалить', 'Удалить эту заявку?', 'Да', 'Нет', () => {
        vibrate([30, 30]);
        state.draft.splice(i, 1);
        saveData();
        renderDraft();
    });
}

function openMenuSheet(title: string, items: any[]) {
    const ct = $('bsContent');
    ct.innerHTML = '';
    items.forEach(i => {
        const b = document.createElement('button');
        b.className = `bs-action-btn ${i.d ? 'danger' : ''}`;
        b.innerHTML = `<span ${i.w ? 'style="color:var(--warning)"' : ''}>${i.icon}</span> ${i.w ? '<b>' + i.txt + '</b>' : i.txt}`;
        b.onclick = () => {
            vibrate(10);
            i.action();
            closeSheet(null, 'bottomSheet');
        };
        ct.appendChild(b);
    });
    $('bsHeader').textContent = title;
    $('bottomSheet').classList.add('active');
    vibrate();
}

// Маршруты модальные окна
function openPointRouteSheet() {
    const btn = $('editPointRouteBtn');
    openGenericRouteSheet('Маршрут', btn.dataset.value || "", (r: string) => {
        btn.dataset.value = r;
        btn.textContent = r;
        btn.style.color = "var(--text-main)";
    });
}

function openModalParentRouteSheet() {
    const btn = $('modalParentRouteBtn');
    if (!btn) return;
    const sheet = openGenericRouteSheet('Маршрут контрагента', btn.dataset.value || "", (r: string) => {
        btn.dataset.value = r;
        btn.textContent = r;
        btn.style.color = "var(--text-main)";
        sheet.style.zIndex = '';
    });
    sheet.style.setProperty('z-index', '4500', 'important');
    const resetZ = (e: any) => {
        if (e.target.classList.contains('bs-overlay')) {
            sheet.style.zIndex = '';
            sheet.removeEventListener('click', resetZ);
        }
    };
    sheet.addEventListener('click', resetZ);
}

function openRouteSheet() {
    openGenericRouteSheet('Выберите маршрут', $('routeSelect').value, (r: string) => {
        $('routeSelect').value = r;
        updateSelectButtons();
        checkContextDifferences();
    });
}

// Примечания выборка
function openNoteSheet() {
    vibrate();
    $('bsHeader').textContent = 'Выберите примечания';
    $('bsContent').innerHTML = '<div id="sheetChipsWrapper" class="chips-wrapper" style="max-height:none;justify-content:flex-start;margin-bottom:20px;"></div>';
    const wr = $('sheetChipsWrapper');
    const cur = $('noteInput').value.split(',').map((s: string) => s.trim().toLowerCase());
    state.refNotes.forEach(n => {
        const c = document.createElement('div');
        c.className = 'chip';
        c.style.cssText = "padding:8px 16px;font-size:14px;";
        c.textContent = n;
        if (cur.includes(n.toLowerCase())) c.classList.add('active');
        c.onclick = () => {
            vibrate(10);
            toggleNoteValue(n);
        };
        wr.appendChild(c);
    });
    const b = document.createElement('button');
    b.className = 'btn-common btn-main';
    b.textContent = 'Готово / Закрыть';
    b.onclick = () => $('bottomSheet').classList.remove('active');
    $('bsContent').appendChild(b);
    $('bottomSheet').classList.add('active');
}

function toggleNoteValue(n: string) {
    vibrate(10);
    const i = $('noteInput');
    const p = parseList(i.value);
    const idx = p.findIndex(x => x.toLowerCase() === n.toLowerCase());
    if (idx >= 0) p.splice(idx, 1);
    else p.push(n);
    i.value = p.join(', ');
    i.dispatchEvent(new Event('input'));
}

// Главное действие добавления/изменения заявки
function handleMainAction() {
    vibrate(10);
    const cap = (s: string) => s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
    let pointName = cap($('pointInput').value.trim());
    let isDiff = $('btnToggleDiff').classList.contains('active-diff');
    let factAddr = isDiff ? cap($('factAddressInput').value.trim()) : '';
    const routeVal = $('routeSelect').value;
    const isTransit = $('btnToggleTransit').classList.contains('active-transit');

    const phantom = state.pointsDB.find(x => x.synonyms?.some(s => s.name.toLowerCase() === pointName.toLowerCase()));
    if (phantom) {
        factAddr = cap(pointName);
        pointName = phantom.name;
        isDiff = true;
        $('pointInput').value = pointName;
        toggleAddressMode(true);
        $('factAddressInput').value = factAddr;
    }

    if (!pointName) return showCustomAlert('Ошибка', 'Введите название контрагента');
    if (!routeVal) return showCustomAlert('Ошибка', 'Выберите маршрут!');

    const isLocActive = $('btnToggleLocation').classList.contains('active-location');
    let address = isLocActive ? $('exactAddressInput').value.trim() : '';
    let landmark = isLocActive ? $('landmarkInput').value.trim() : '';
    const dbPoint = state.pointsDB.find(x => x.name.toLowerCase() === pointName.toLowerCase());

    const proceed = () => {
        const existingDraft = state.editingId ? state.draft.find(i => i.id === state.editingId) : null;
        const entry = {
            id: state.editingId || (Date.now() + Math.floor(Math.random() * 1000)),
            name: pointName,
            route: routeVal,
            amounts: Array.from($$('.amount-row input') as any).map((i: any) => i.value.trim()).filter(Boolean).join(' / '),
            isTransit,
            isDiff,
            factAddr,
            note: $('noteInput').value.trim(),
            address,
            landmark,
            isSentOp: existingDraft ? existingDraft.isSentOp : false
        };
        if (state.editingId) {
            const idx = state.draft.findIndex(i => i.id === state.editingId);
            if (idx !== -1) state.draft[idx] = entry;
            vibrate(50);
            showCustomAlert('Готово', 'Заявка обновлена');
        } else {
            vibrate(50);
            state.draft.push(entry);
            animateFlyToList(entry);
        }
        saveData();
        resetForm();
    };

    let isExistingPointUpdated = false;
    let targetPoint: any = null;

    const isNewParent = !dbPoint;
    const isNewAddressForExisting = dbPoint && isDiff && factAddr && !dbPoint.synonyms?.some(s => s.name.toLowerCase() === factAddr.toLowerCase());

    if (!isNewParent && !isNewAddressForExisting && dbPoint) {
        if (isDiff && factAddr) {
            targetPoint = dbPoint.synonyms!.find(s => s.name.toLowerCase() === factAddr.toLowerCase());
        } else {
            targetPoint = dbPoint;
        }

        if (targetPoint) {
            const rChanged = targetPoint.route !== routeVal;
            const tChanged = !!targetPoint.isTransit !== isTransit;
            const aChanged = (targetPoint.address || "") !== address;
            const lChanged = (targetPoint.landmark || "") !== landmark;

            if (rChanged || tChanged || aChanged || lChanged) {
                isExistingPointUpdated = true;
            }
        }
    }

    if (isNewParent || isNewAddressForExisting || isExistingPointUpdated) {
        const title = isNewParent ? "Новый контрагент" : (isNewAddressForExisting ? "Новая точка выгрузки" : "Обновление данных");
        showCustomConfirm(title, generateSaveModalHtml(pointName, factAddr, routeVal, isTransit, isNewParent, dbPoint, address, landmark, isExistingPointUpdated, targetPoint), "Сохранить в базу", "Только заявка", () => {
            if (isNewParent && factAddr) {
                const btn = $('modalParentRouteBtn');
                if (btn && !btn.dataset.value) {
                    vibrate([50, 50, 50]);
                    showToast("⚠️ Выберите маршрут для контрагента!");
                    btn.classList.add('flash-field');
                    btn.style.borderColor = 'var(--danger)';
                    btn.style.color = 'var(--danger)';
                    setTimeout(() => {
                        btn.classList.remove('flash-field');
                        btn.style.borderColor = '';
                        btn.style.color = '';
                    }, 800);
                    return false;
                }
            }
            if (isNewParent) {
                const btn = $('modalParentRouteBtn');
                const parentRouteVal = (btn && factAddr) ? btn.dataset.value : routeVal;
                const newRecord: any = {
                    id: String(Date.now() + Math.random().toString(36).substr(2, 9)),
                    name: pointName,
                    route: parentRouteVal,
                    isTransit: !factAddr && isTransit,
                    address: factAddr ? '' : address,
                    landmark: factAddr ? '' : landmark,
                    synonyms: []
                };
                if (isDiff && factAddr) newRecord.synonyms.push({ name: factAddr, route: routeVal, isTransit: isTransit, address, landmark });
                state.pointsDB.push(newRecord);
            } else if (isNewAddressForExisting) {
                if (!dbPoint.synonyms) dbPoint.synonyms = [];
                dbPoint.synonyms.push({ name: factAddr, route: routeVal, isTransit: isTransit, address, landmark });
            } else if (isExistingPointUpdated) {
                targetPoint.route = routeVal;
                targetPoint.isTransit = isTransit;
                targetPoint.address = address;
                targetPoint.landmark = landmark;
            }
            state.pointsDB.sort((a, b) => (a.name || "").localeCompare((b.name || ""), undefined, { numeric: true }));
            saveData();
            tempState.tempPointsDB = JSON.parse(JSON.stringify(state.pointsDB));
            updateBadgesFromInputs();
            vibrate(50);
            showToast("✅ База обновлена");
            proceed();
        }, proceed);
    } else {
        proceed();
    }
}

function generateSaveModalHtml(pName: string, fAddr: string, rVal: string, isTr: boolean, isNewP: boolean, pObj: any, address: string, landmark: string, isUpdate: boolean, tPoint: any) {
    const cS = `background:rgba(255,255,255,0.05);padding:16px;border-radius:16px;border:1px solid rgba(255,255,255,0.08);`;
    const lS = `font-size:11px;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:4px;`;
    const vS = `font-size:15px;font-weight:600;color:#fff;margin-bottom:12px;line-height:1.4;`;
    let html = `<div style="text-align:left;">`;
    const locStr = formatAddressLandmark(address, landmark);

    if (isUpdate) {
        html += `<div style="${cS}"><div style="${lS}">Обновление в базе</div><div style="${vS}">${fAddr ? fAddr : pName}</div>`;
        if (tPoint.route !== rVal) html += `<div style="font-size:12px;color:#ccc;margin-bottom:6px;">Маршрут: <span style="text-decoration:line-through;opacity:0.5">${tPoint.route || 'Нет'}</span> ➜ <span class="u-badge badge-route">${rVal}</span></div>`;
        if (!!tPoint.isTransit !== isTr) html += `<div style="font-size:12px;color:#ccc;margin-bottom:6px;">Склад/Офис: <span style="text-decoration:line-through;opacity:0.5">${tPoint.isTransit ? 'Да' : 'Нет'}</span> ➜ <span class="u-badge badge-transit">${isTr ? 'Да' : 'Нет'}</span></div>`;
        if ((tPoint.address || '') !== address) html += `<div style="font-size:12px;color:#ccc;margin-bottom:6px;">Адрес: <span style="text-decoration:line-through;opacity:0.5">${tPoint.address || 'Пусто'}</span> ➜ <span style="color:#10b981">${address || 'Пусто'}</span></div>`;
        if ((tPoint.landmark || '') !== landmark) html += `<div style="font-size:12px;color:#ccc;margin-bottom:6px;">Ориентир: <span style="text-decoration:line-through;opacity:0.5">${tPoint.landmark || 'Пусто'}</span> ➜ <span style="color:#10b981">${landmark || 'Пусто'}</span></div>`;
        html += `<div style="font-size:12px;color:#52525b;text-align:center;margin-top:12px;">Запомнить новые значения для этой точки?</div></div></div>`;
        return html;
    }

    if (fAddr) {
        html += `<div style="${cS} margin-bottom:12px;"><div style="${lS}">📍 Точка выгрузки</div><div style="${vS} color:#fbbf24;">${fAddr}</div>`;
        if (locStr) html += `<div style="margin-bottom:8px;"><span class="u-badge badge-location">🎯 ${locStr}</span></div>`;
        html += `<div style="display:flex;align-items:center;gap:8px;opacity:0.8;font-size:13px;"><span>Для нее будет:</span><span class="u-badge badge-route">${rVal}</span>${isTr ? '<span class="u-badge badge-transit">Склад/Офис</span>' : ''}</div></div><div style="text-align:center;opacity:0.5;font-size:18px;margin:-8px 0 4px 0;">⬇</div>`;
    }
    html += `<div style="${cS}">`;
    if (isNewP) {
        html += `<div style="${lS}">📄 Новый Контрагент</div><div style="${vS}">${pName}</div>`;
        if (!fAddr && locStr) html += `<div style="margin-bottom:8px;"><span class="u-badge badge-location">🎯 ${locStr}</span></div>`;
        if (!fAddr) html += `<div style="border-top:1px solid rgba(255,255,255,0.1);padding-top:10px;margin-top:5px;"><div style="${lS}">Будет сохранен в маршрут</div><span class="u-badge badge-route" style="font-size:13px;">${rVal}</span>${isTr ? '<span class="u-badge badge-transit">Склад/Офис</span>' : ''}</div>`;
        else html += `<div style="background:rgba(0,0,0,0.3);padding:10px;border-radius:10px;"><div style="${lS} color:#9ca3af;">Маршрут для Контрагента (Общий)</div><div class="wrapper-relative" style="margin-bottom:0;"><button id="modalParentRouteBtn" class="custom-select-btn" onclick="openModalParentRouteSheet()" data-value="" style="margin-bottom:0;height:40px;font-size:14px;">Выберите маршрут...</button></div><div style="font-size:10px;color:#52525b;margin-top:6px;line-height:1.2;">*Подставится при выборе "${pName}"</div></div>`;
    } else {
        html += `<div style="${lS}">🔗 Привязка к контрагенту</div><div style="${vS}">${pName}</div><div style="font-size:12px;color:#9ca3af;display:flex;align-items:center;gap:6px;background:rgba(255,255,255,0.05);padding:6px 10px;border-radius:8px;width:fit-content;"><span style="opacity:0.7">Маршрут контрагента:</span><span class="u-badge badge-route" style="font-size:11px;">${pObj.route || "Нет м-та"}</span></div>`;
    }
    return html + `</div><div style="font-size:12px;color:#52525b;text-align:center;margin-top:12px;">Нажмите «Сохранить в базу», чтобы запомнить эту связь.</div></div>`;
}

// Полет карточки в список
function animateFlyToList(entry: any) {
    const inputEl = $('pointInput');
    const targetBtn = $$('.nav-item')[1];
    if (!inputEl || !targetBtn) return;
    const startRect = inputEl.getBoundingClientRect();
    const fly = document.createElement('div');
    fly.className = 'card flying-clone';
    fly.innerHTML = renderCardHtml(entry);
    fly.style.width = startRect.width + 'px';
    fly.style.left = startRect.left + 'px';
    fly.style.top = startRect.top + 'px';
    document.body.appendChild(fly);

    const flyRect = fly.getBoundingClientRect();
    const targetRect = targetBtn.querySelector('.nav-icon').getBoundingClientRect();
    const deltaX = targetRect.left + targetRect.width / 2 - (flyRect.left + flyRect.width / 2);
    const deltaY = targetRect.top + targetRect.height / 2 - (flyRect.top + flyRect.height / 2);

    const animation = fly.animate([
        { transform: 'translate(0, 0) scale(1)' },
        { transform: `translate(${deltaX}px, ${deltaY}px) scale(0.05)` }
    ], { duration: 1200, easing: 'cubic-bezier(0.25, 1, 0.5, 1)', fill: 'forwards' });

    animation.onfinish = () => {
        fly.remove();
        const icon = targetBtn.querySelector('.nav-icon');
        if (icon) {
            icon.animate([
                { transform: 'scale(1)', color: 'inherit' },
                { transform: 'scale(1.5)', color: '#3b82f6', offset: 0.5 },
                { transform: 'scale(1)', color: 'inherit' }
            ], { duration: 300 });
        }
        const badge = $('navBadge');
        if (badge) {
            badge.style.display = 'flex';
            badge.animate([
                { transform: 'scale(1)' },
                { transform: 'scale(1.5)', offset: 0.5 },
                { transform: 'scale(1)' }
            ], { duration: 300 });
        }
        vibrate(20);
    };
}

// Архивные методы
function saveToArchive() {
    if (!state.draft.length) return;
    vibrate(40);
    if (state.archiveEditId) return handleUpdateArchive();

    // Получаем текущую местную дату в формате YYYY-MM-DD для значения по умолчанию
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const defaultDate = `${yyyy}-${mm}-${dd}`;

    const modalHtml = `
        <div style="font-size: 13.5px; color: var(--text-sec); margin-bottom: 16px; line-height: 1.5; text-align: center;">
            Перенести текущие заявки (<strong style="color: #fff; font-weight: 600;">${state.draft.length}</strong>) в архив? Текущий список на вкладке «Список» будет очищен.
        </div>
        <div class="archive-date-selector" style="margin-top: 14px; text-align: left;">
            <label style="display: block; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-sec); margin-bottom: 6px;">
                📅 Дата закрытия дня:
            </label>
            <input type="date" id="archiveDateInput" class="cm-input" value="${defaultDate}" style="display: block; margin-bottom: 0; box-sizing: border-box; width: 100%;">
        </div>
    `;

    showCustomConfirm('Завершение дня', modalHtml, 'Завершить день', 'Отмена', () => {
        const selectedDateVal = (document.getElementById('archiveDateInput') as HTMLInputElement)?.value || defaultDate;
        let formattedDate = '';
        
        try {
            const [year, month, day] = selectedDateVal.split('-').map(Number);
            const dateObj = new Date(year, month - 1, day);
            const timeStr = new Date().toLocaleTimeString().slice(0, 5);
            formattedDate = dateObj.toLocaleDateString() + ', ' + timeStr;
        } catch (e) {
            const timeStr = new Date().toLocaleTimeString().slice(0, 5);
            formattedDate = new Date().toLocaleDateString() + ', ' + timeStr;
        }

        const existingRecord = state.archive.find(r => r.rawDate === selectedDateVal);
        if (existingRecord) {
            // Option 2: Suggest merging them!
            showCustomConfirm(
                'День уже закрыт',
                `<div style="font-size: 13.5px; color: var(--text-sec); margin-bottom: 16px; line-height: 1.5; text-align: center;">
                    За выбранную дату (<strong style="color: #fff; font-weight: 600;">${selectedDateVal.split('-').reverse().join('.')}</strong>) уже есть сохраненный день в истории.<br><br>
                    Объединить новые заявки (<strong style="color: #10b981; font-weight: 600;">${state.draft.length} шт.</strong>) с существующими (<strong style="color: var(--text-sec); font-weight: 600;">${existingRecord.items.length} шт.</strong>) в один общий отчёт?
                </div>`,
                'Объединить',
                'Создать отдельно',
                () => {
                    // Merge!
                    existingRecord.items = [...existingRecord.items, ...state.draft];
                    const timeStr = new Date().toLocaleTimeString().slice(0, 5);
                    try {
                        const [year, month, day] = selectedDateVal.split('-').map(Number);
                        const dateObj = new Date(year, month - 1, day);
                        existingRecord.date = dateObj.toLocaleDateString() + ', ' + timeStr;
                    } catch (e) {
                        existingRecord.date = new Date().toLocaleDateString() + ', ' + timeStr;
                    }
                    state.draft = [];
                    saveData();
                    renderArchive();
                    resetForm();
                    goToTab(3);
                    showToast('🏁 Заявки объединены в существующий отчёт!');
                },
                () => {
                    // Create separately
                    state.archive.unshift({
                        id: Date.now(),
                        date: formattedDate,
                        items: [...state.draft],
                        rawDate: selectedDateVal
                    });
                    // Sort archive to keep it chronologically correct
                    state.archive.sort((a, b) => {
                        const pd = (s: string) => {
                            const [D, T] = s.split(', ');
                            const [dx, mx, yx] = D.split('.');
                            return new Date(`${yx}-${mx}-${dx}T${T}`).getTime();
                        };
                        return pd(b.date) - pd(a.date);
                    });
                    state.draft = [];
                    saveData();
                    renderArchive();
                    resetForm();
                    goToTab(3);
                    showToast('🏁 Создан отдельный отчёт за этот день!');
                }
            );
        } else {
            state.archive.unshift({
                id: Date.now(),
                date: formattedDate,
                items: [...state.draft],
                rawDate: selectedDateVal
            });
            state.draft = [];
            saveData();
            renderArchive();
            resetForm();
            goToTab(3);
            showToast('🏁 День успешно закрыт и добавлен в историю!');
        }
    });
}

function parseLocalDate(dateStr: string, isEnd: boolean): Date {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (isEnd) {
        return new Date(y, m - 1, d, 23, 59, 59, 999);
    } else {
        return new Date(y, m - 1, d, 0, 0, 0, 0);
    }
}

function getArchiveRecordDate(rec: ArchiveRecord): Date {
    if (rec.rawDate) {
        const [y, m, d] = rec.rawDate.split('-').map(Number);
        return new Date(y, m - 1, d, 12, 0, 0, 0);
    }
    const datePart = rec.date.split(',')[0].trim();
    if (/^\d{1,2}\.\d{1,2}\.\d{4}$/.test(datePart)) {
        const [d, m, y] = datePart.split('.').map(Number);
        return new Date(y, m - 1, d, 12, 0, 0, 0);
    }
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(datePart)) {
        const [a, b, y] = datePart.split('/').map(Number);
        const day = a > 12 ? a : (b > 12 ? b : a);
        const month = a > 12 ? b : (b > 12 ? a : b);
        return new Date(y, month - 1, day, 12, 0, 0, 0);
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
        const [y, m, d] = datePart.split('-').map(Number);
        return new Date(y, m - 1, d, 12, 0, 0, 0);
    }
    return new Date(rec.id);
}

function toggleArchiveFilter() {
    const el = $('archiveFilterCard');
    const btn = $('btnToggleArchiveFilter');
    if (!el) return;
    if (el.style.display === 'none') {
        el.style.display = 'flex';
        btn?.classList.add('active');
    } else {
        el.style.display = 'none';
        btn?.classList.remove('active');
    }
}

function applyArchiveDateFilter() {
    const fromInput = $('archiveFilterFrom') as HTMLInputElement | null;
    const toInput = $('archiveFilterTo') as HTMLInputElement | null;
    let fromVal = fromInput ? fromInput.value : '';
    let toVal = toInput ? toInput.value : '';

    if (fromVal && !toVal) {
        const today = new Date();
        const yyyy = today.getFullYear();
        const mm = String(today.getMonth() + 1).padStart(2, '0');
        const dd = String(today.getDate()).padStart(2, '0');
        const todayStr = `${yyyy}-${mm}-${dd}`;
        if (toInput) {
            toInput.value = todayStr;
            toVal = todayStr;
        }
    }

    // Set interactive min/max attributes to aid native date picker constraint
    if (fromInput && toInput) {
        toInput.min = fromVal;
        fromInput.max = toVal;
    }

    // Validation check: Date To cannot be earlier than Date From
    if (fromVal && toVal && toVal < fromVal) {
        showToast('⚠️ Дата "По" не может быть раньше даты "С"');
        vibrate();
        if (toInput && fromInput) {
            toInput.value = fromInput.value;
            toVal = fromInput.value;
            fromInput.max = toVal;
        }
    }

    const resetBtn = $('btnResetArchiveFilter');
    if (resetBtn) {
        resetBtn.style.display = (fromVal || toVal) ? 'block' : 'none';
    }
    renderArchive();
}

function resetArchiveDateFilter() {
    const fromInput = $('archiveFilterFrom') as HTMLInputElement | null;
    const toInput = $('archiveFilterTo') as HTMLInputElement | null;
    if (fromInput) {
        fromInput.value = '';
        fromInput.removeAttribute('max');
    }
    if (toInput) {
        toInput.value = '';
        toInput.removeAttribute('min');
    }
    const resetBtn = $('btnResetArchiveFilter');
    if (resetBtn) {
        resetBtn.style.display = 'none';
    }
    renderArchive();
}

function renderArchive() {
    const c = $('archiveContainer');
    if (!c) return;
    c.innerHTML = '';
    if (state.archive.length === 0) {
        c.innerHTML = '<div class="empty-state"><div class="es-icon">📭</div>История пуста</div>';
        return;
    }

    let filtered = state.archive;
    const fromInput = $('archiveFilterFrom') as HTMLInputElement | null;
    const toInput = $('archiveFilterTo') as HTMLInputElement | null;
    const fromVal = fromInput ? fromInput.value : '';
    const toVal = toInput ? toInput.value : '';

    if (fromInput) {
        if (fromVal) {
            fromInput.classList.add('active-filter');
        } else {
            fromInput.classList.remove('active-filter');
        }
    }
    if (toInput) {
        if (toVal) {
            toInput.classList.add('active-filter');
        } else {
            toInput.classList.remove('active-filter');
        }
    }

    if (fromVal) {
        const fromDate = parseLocalDate(fromVal, false);
        filtered = filtered.filter(rec => getArchiveRecordDate(rec) >= fromDate);
    }
    if (toVal) {
        const toDate = parseLocalDate(toVal, true);
        filtered = filtered.filter(rec => getArchiveRecordDate(rec) <= toDate);
    }

    // Update reset button visibility dynamically
    const resetBtn = $('btnResetArchiveFilter');
    if (resetBtn) {
        resetBtn.style.display = (fromVal || toVal) ? 'block' : 'none';
    }

    if (filtered.length === 0) {
        c.innerHTML = '<div class="empty-state"><div class="es-icon">🔍</div>Нет записей за выбранный период</div>';
        return;
    }

    filtered.forEach(rec => {
        const div = document.createElement('div');
        div.className = 'ac-card';
        if (state.archiveEditId === rec.id) div.classList.add('editing-focus');
        const groups: Record<string, any[]> = {};
        rec.items.forEach(i => {
            if (!groups[i.route]) groups[i.route] = [];
            groups[i.route].push(i);
        });
        let contentHtml = '';
        Object.keys(groups).sort().forEach(r => {
            contentHtml += `<div class="settings-header" style="margin:20px 16px 8px 16px; color:#6b7280; font-size:10px;">${r}</div>`;
            groups[r].forEach(item => {
                contentHtml += `<div class="card">${renderCardHtml(item)}</div>`;
            });
        });
        div.innerHTML = `
            <div class="ac-header" 
                 ontouchstart="window.startPress(event, ${rec.id})" 
                 ontouchmove="window.movePress(event)" 
                 ontouchend="window.endPress()" 
                 onmousedown="window.startPress(event, ${rec.id})" 
                 onmousemove="window.movePress(event)" 
                 onmouseup="window.endPress()" 
                 onmouseleave="window.endPress()" 
                 onclick="window.handleArchiveHeaderClick(this)">
                <div class="ac-date">📅 ${rec.date}</div>
                <div class="badge-counter" style="background:#333">${rec.items.length}</div>
            </div>
            <div class="ac-body">${contentHtml}<div style="height:12px;"></div></div>`;
        c.appendChild(div);
    });
}

function editArchiveRecord(id: number) {
    const rec = state.archive.find(r => r.id === id);
    if (!rec) return;
    if (state.draft.length > 0) state.stash = [...state.draft];
    state.archiveEditId = id;
    state.draft = [...rec.items];
    $('editModeBanner').style.display = 'flex';
    $('archiveBtn').innerHTML = '<span>💾</span> ОБНОВИТЬ АРХИВ';
    $('archiveBtn').title = 'Сохранить изменения в архиве';
    $('cancelArchiveEditBtn').style.display = 'block';
    saveData();
    renderDraft();
    goToTab(1);
}

function handleUpdateArchive() {
    showCustomConfirm('Обновление', 'Сохранить изменения в архиве?', 'Сохранить', 'Отмена', () => {
        const idx = state.archive.findIndex(r => r.id === state.archiveEditId);
        if (idx !== -1) {
            state.archive[idx].items = [...state.draft];
        }
        exitArchiveEditMode();
    });
}

function exitArchiveEditMode() {
    state.archiveEditId = null;
    state.draft = state.stash.length ? [...state.stash] : [];
    state.stash = [];
    $('editModeBanner').style.display = 'none';
    $('archiveBtn').innerHTML = '<span>🏁</span> Завершить день';
    $('archiveBtn').title = 'Завершить день';
    $('cancelArchiveEditBtn').style.display = 'none';
    saveData();
    renderDraft();
    renderArchive();
    goToTab(3);
}

function cancelArchiveEdit() {
    showCustomConfirm('Выход', 'Выйти из режима правки без сохранения?', 'Выйти', 'Отмена', () => exitArchiveEditMode());
}

function deleteArchiveRecord(id: number) {
    showCustomConfirm('Удаление', 'Удалить эту запись из истории?', 'Удалить', 'Отмена', () => {
        state.archive = state.archive.filter(r => r.id !== id);
        saveData();
        renderArchive();
    });
}

function clearAllArchive() {
    vibrate(50);
    showCustomConfirm('Очистка', 'Удалить ВСЮ историю?', 'Да, удалить всё', 'Отмена', () => {
        state.archive = [];
        saveData();
        renderArchive();
    });
}

// Переопределение даты-времени в архиве
function changeArchiveTime(id: number) {
    const p = $('archiveDatePicker');
    const rec = state.archive.find(r => r.id === id);
    if (!rec || !p) return;
    try {
        const [d, t] = rec.date.split(', ');
        const [dd, mm, yy] = d.split('.');
        p.value = `${yy}-${mm}-${dd}T${t}`;
    } catch {}
    p.onchange = function () {
        if (p.value) {
            const d = new Date(p.value);
            rec.date = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}, ${d.toLocaleTimeString().slice(0, 5)}`;
            const yearStr = d.getFullYear();
            const monthStr = String(d.getMonth() + 1).padStart(2, '0');
            const dayStr = String(d.getDate()).padStart(2, '0');
            rec.rawDate = `${yearStr}-${monthStr}-${dayStr}`;
            state.archive.sort((a, b) => {
                const pd = (s: string) => {
                    const [D, T] = s.split(', ');
                    const [dx, mx, yx] = D.split('.');
                    return new Date(`${yx}-${mx}-${dx}T${T}`).getTime();
                };
                return pd(b.date) - pd(a.date);
            });
            saveData();
            renderArchive();
            showCustomAlert('Готово', 'Дата изменена.');
        }
    };
    try {
        p.showPicker();
    } catch {
        p.click();
    }
}

// Зажатие и клики в архиве
function startPress(e: any, id: number) {
    tempState.isLongPress = false;
    const t = e.touches ? e.touches[0] : e;
    tempState.pressStartX = t.clientX;
    tempState.pressStartY = t.clientY;
    tempState.pressTimer = setTimeout(() => {
        tempState.isLongPress = true;
        openArchiveContextMenu(id);
    }, 600);
}

function movePress(e: any) {
    if (!tempState.pressTimer) return;
    const t = e.touches ? e.touches[0] : e;
    if (Math.abs(t.clientX - tempState.pressStartX) > 10 || Math.abs(t.clientY - tempState.pressStartY) > 10) {
        clearTimeout(tempState.pressTimer);
        tempState.pressTimer = null;
    }
}

function endPress() {
    clearTimeout(tempState.pressTimer);
    tempState.pressTimer = null;
    const pressed = document.querySelector('.ac-card.pressed');
    if (pressed) pressed.classList.remove('pressed');
}

function handleArchiveHeaderClick(el: any) {
    if (!tempState.isLongPress) {
        vibrate(10);
        el.nextElementSibling.classList.toggle('open');
    }
}

function openArchiveContextMenu(id: number) {
    const r = state.archive.find(x => x.id === id);
    if (!r) return;
    openMenuSheet(`Архив: ${r.date}`, [
        { txt: 'Изменить дату/время', icon: '🕒', action: () => changeArchiveTime(id) },
        { txt: 'Редактировать режим', icon: '✏️', action: () => editArchiveRecord(id), w: 1 },
        { txt: 'Удалить запись', icon: '🗑', action: () => deleteArchiveRecord(id), d: 1 }
    ]);
}

// Импорт/Экспорт
function importDb(inp: any) {
    const f = inp.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = (e: any) => {
        try {
            const d = JSON.parse(e.target.result);
            if (!d.settings || !d.archive) throw new Error();
            showCustomConfirm('Восстановление', 'Заменить текущую базу?', 'Заменить', 'Отмена', () => {
                DB.set('tp_currentDraft', d.draft || []);
                DB.set('tp_tradeArchive', d.archive || []);
                DB.set('tp_pointsDB', d.settings.pointsDB || []);
                DB.set('tp_myRoutes', d.settings.refRoutes);
                DB.set('tp_myNotes', d.settings.refNotes);
                DB.set('tp_routeHints', d.settings.routeHints);
                DB.set('tp_contacts', d.settings.contacts || { operator: [], expeditor: [] });
                location.reload();
            });
        } catch {
            showCustomAlert('Ошибка', 'Некорректный файл');
        }
    };
    r.readAsText(f);
    inp.value = '';
}

// Навигация по табам с помощью свайпов/кликов
let track: HTMLElement | null = null;
const TABS = ['tab-input', 'tab-list', 'tab-reports', 'tab-stats', 'tab-archive', 'tab-settings'];
let NAV_ITEMS: NodeListOf<Element> | null = null;
let navPill: HTMLElement | null = null;

function initNavigation() {
    track = $('swipeTrack');
    NAV_ITEMS = $$('.nav-item');
    navPill = document.querySelector('.nav-pill') || document.querySelector('.bottom-nav')?.appendChild(document.createElement('div')) || null;

    if (track) {
        track.addEventListener('scroll', () => {
            if (!tempState.isTicking) {
                window.requestAnimationFrame(updateNavOnScroll);
                tempState.isTicking = true;
            }
        }, { passive: true });
    }
}

function updateNavOnScroll() {
    if (tempState.isRestoring || !track || !navPill || !NAV_ITEMS) {
        tempState.isTicking = false;
        return;
    }
    const w = track.offsetWidth;
    const sl = track.scrollLeft;
    const p = sl / w;
    if (!w) {
        tempState.isTicking = false;
        return;
    }
    (navPill as any).className = 'nav-pill';
    (navPill as any).style.transform = `translate3d(${p * 100}%,0,0)`;
    NAV_ITEMS.forEach((b: any, i: number) => {
        const ico = b.querySelector('.nav-icon');
        const dist = Math.abs(p - i);
        const str = Math.max(0, 1 - dist);
        if (ico) {
            ico.style.transform = `translateY(${-4 * str}px) scale(${1 + str * 0.15})`;
        }
        b.style.color = `rgb(${Math.round(156 + (59 - 156) * str)},${Math.round(163 + (130 - 163) * str)},${Math.round(175 + (246 - 175) * str)})`;
    });
    const settingsIndex = TABS.indexOf('tab-settings');
    const ni = Math.round(p);
    if (ni !== tempState.currentIndex) {
        if (tempState.currentIndex === settingsIndex && ni !== settingsIndex && $('saveSettingsBtn')?.classList.contains('dirty')) {
            if (document.querySelector('.custom-modal.active')) {
                track.scrollTo({ left: settingsIndex * w, behavior: 'auto' });
                tempState.isTicking = false;
                return;
            }
            tempState.isRestoring = true;
            track.scrollTo({ left: settingsIndex * w, behavior: 'auto' });
            showCustomConfirm('Не сохранено!', 'Изменения пропадут.', 'Сбросить и уйти', 'Остаться', () => {
                revertSettings();
                tempState.isRestoring = false;
                goToTab(ni, true);
            }, () => {
                tempState.isRestoring = false;
            });
            tempState.isTicking = false;
            return;
        }
        tempState.currentIndex = ni;
        NAV_ITEMS.forEach((b: any) => b.classList.remove('active'));
        if (NAV_ITEMS[tempState.currentIndex]) {
            NAV_ITEMS[tempState.currentIndex].classList.add('active');
        }
        document.querySelectorAll('.tab-pane').forEach((p, idx) => {
            if (idx === tempState.currentIndex) {
                p.classList.add('active');
            } else {
                p.classList.remove('active');
            }
        });
        if (document.activeElement?.tagName === 'INPUT') {
            (document.activeElement as any).blur();
        }
        try {
            if (TABS[tempState.currentIndex] === 'tab-reports') renderReports();
            if (TABS[tempState.currentIndex] === 'tab-stats') {
                updateStatsDropdown();
                renderAdvancedStats();
            }
            if (TABS[tempState.currentIndex] === 'tab-settings') prepareSettingsTab();
        } catch {}
        vibrate(5);
    }
    tempState.isTicking = false;
}

function goToTab(i: number, f?: boolean) {
    if (!track) return;
    const settingsIndex = TABS.indexOf('tab-settings');
    if (!f && tempState.currentIndex === settingsIndex && i !== settingsIndex && $('saveSettingsBtn')?.classList.contains('dirty')) {
        showCustomConfirm('Не сохранено!', 'Изменения пропадут.', 'Сбросить и уйти', 'Остаться', () => {
            revertSettings();
            tempState.isRestoring = false;
            goToTab(i, true);
        });
        return;
    }
    track.scrollTo({ left: i * track.offsetWidth, behavior: 'smooth' });
}

function switchTab(id: string) {
    goToTab(TABS.indexOf(id));
}

// Настройки Реверт/Проверка на грязные элементы
function prepareSettingsTab() {
    $('settingRoutes').value = state.refRoutes.join(', ');
    $('settingNotes').value = state.refNotes.join(', ');
    tempState.tempHints = { ...state.routeHints };
    tempState.tempContacts = JSON.parse(JSON.stringify(state.contacts || { operator: [], expeditor: [] }));
    tempState.tempPointsDB = JSON.parse(JSON.stringify(state.pointsDB));
    updateBadgesFromInputs();
    updateSelectButtons();
    checkSettingsDirty();
}

function revertSettings() {
    prepareSettingsTab();
    tempState.tempHints = { ...state.routeHints };
    tempState.tempContacts = JSON.parse(JSON.stringify(state.contacts || { operator: [], expeditor: [] }));
    tempState.tempPointsDB = JSON.parse(JSON.stringify(state.pointsDB));
    updateBadgesFromInputs();
    showCustomAlert('Сброшено', 'Настройки возвращены.');
    checkSettingsDirty();
}

function saveSettings() {
    state.refRoutes = parseList($('settingRoutes').value);
    state.refNotes = parseList($('settingNotes').value);
    state.routeHints = { ...tempState.tempHints };
    state.contacts = JSON.parse(JSON.stringify(tempState.tempContacts || { operator: [], expeditor: [] }));
    state.pointsDB = JSON.parse(JSON.stringify(tempState.tempPointsDB));
    
    saveData();
    renderRefLists();
    prepareSettingsTab();
    
    vibrate(50);
    showCustomAlert('Сохранено', 'Настройки успешно сохранены.');
}

function checkSettingsDirty() {
    try {
        const btnSave = $('saveSettingsBtn');
        const btnCancel = $('cancelSettingsBtn');
        if (!btnSave || !btnCancel) return;

        const sortStr = (a: any[]) => [...a].sort((x, y) => (x || "").localeCompare((y || ""), undefined, { numeric: true }));
        const listDirty = (a: any[], b: any[]) => JSON.stringify(sortStr(a)) !== JSON.stringify(sortStr(b));
        const sortDb = (d: any[]) => [...d].sort((x, y) => (x.name || "").localeCompare((y.name || ""), undefined, { numeric: true }));

        const hasChanges =
            listDirty(parseList($('settingRoutes').value), state.refRoutes) ||
            listDirty(parseList($('settingNotes').value), state.refNotes) ||
            JSON.stringify(state.routeHints) !== JSON.stringify(tempState.tempHints) ||
            JSON.stringify(state.contacts) !== JSON.stringify(tempState.tempContacts) ||
            JSON.stringify(sortDb(state.pointsDB)) !== JSON.stringify(sortDb(tempState.tempPointsDB));

        btnSave.disabled = !hasChanges;
        btnSave.classList.toggle('dirty', hasChanges);
        btnSave.textContent = hasChanges ? 'Сохранить настройки' : btnSave.textContent;
        btnCancel.style.display = hasChanges ? 'block' : 'none';
    } catch (e) {
        console.error('Dirty check err:', e);
    }
}

// Справочники рендеринг списков справочников
function renderRefLists() {
    const s = $('routeSelect');
    if (!s) return;
    const o = s.value;
    s.innerHTML = '<option value="" disabled selected>Не выбрано</option>';
    state.refRoutes.forEach((i: string) => s.add(new Option(i, i)));
    if (o && state.refRoutes.includes(o)) s.value = o;
    else s.value = '';
    updateSelectButtons();
}

// Сокращение длинной ссылки через API clck.ru с использованием серверного прокси и резервного CORS-прокси
async function shortenUrlWithClck(longUrl: string): Promise<string> {
    try {
        const res = await fetch('/api/shorten', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ url: longUrl }),
        });
        if (res.ok) {
            const data = await res.json();
            if (data && data.shortUrl) {
                return data.shortUrl;
            }
        }
        throw new Error('API response not ok');
    } catch (e: any) {
        console.warn('Backend shortening failed, falling back to direct browser fetch through corsproxy...', e);
        // Резервный вариант на случай непредвиденных обстоятельств
        const targetUrl = `https://clck.ru/--?url=${encodeURIComponent(longUrl)}`;
        try {
            const res = await fetch(`https://corsproxy.io/?${targetUrl}`);
            if (res.ok) {
                const text = await res.text();
                if (text && text.includes('clck.ru')) {
                    return text.trim();
                }
            }
        } catch (err) {
            console.warn('Fallback shortening failed too', err);
        }
        throw e;
    }
}

// Автоматическое сокращение при вставке ссылки в поле "Точный адрес"
function setupMagicPaste() {
    const inputs = [
        $('exactAddressInput') as HTMLInputElement | null,
        $('editPointAddress') as HTMLInputElement | null
    ];

    inputs.forEach(input => {
        if (!input) return;

        let isShortening = false;

        const handleUrlShortening = async (text: string) => {
            if (isShortening) return;
            const urlRegex = /(https?:\/\/[^\s]+)/ig;
            const matches = [...text.matchAll(urlRegex)];
            if (matches.length === 0) return;

            isShortening = true;
            vibrate(15);
            
            // Визуальное состояние загрузки
            input.value = 'Сокращение ссылки... ⏳';
            input.disabled = true;
            input.classList.add('loading-shrt');
            
            try {
                let processedText = text;
                for (const match of matches) {
                    const longUrl = match[0];
                    if (longUrl.includes('clck.ru')) continue;
                    const shortUrl = await shortenUrlWithClck(longUrl);
                    processedText = processedText.replace(longUrl, shortUrl);
                }
                input.value = processedText;
                vibrate(30);
                showToast('✨ Ссылка сокращена через clck.ru!');
            } catch (err) {
                console.error('Shortening error:', err);
                // В случае ошибки возвращаем исходный текст
                input.value = text;
                showToast('⚠️ Не удалось сократить, вставлен оригинал');
            } finally {
                input.disabled = false;
                input.classList.remove('loading-shrt');
                isShortening = false;
                input.focus();
                // Обновляем контекст/разницу
                checkContextDifferences();
            }
        };

        // 1. Стандартное событие paste (с извлечением ссылки из любого текста)
        input.addEventListener('paste', (e: ClipboardEvent) => {
            const text = e.clipboardData?.getData('text') || '';
            const urlRegex = /(https?:\/\/[^\s]+)/i;
            if (urlRegex.test(text)) {
                e.preventDefault();
                handleUrlShortening(text);
            }
        });

        // 2. Drag & Drop
        input.addEventListener('drop', (e: DragEvent) => {
            const text = e.dataTransfer?.getData('text') || '';
            const urlRegex = /(https?:\/\/[^\s]+)/i;
            if (urlRegex.test(text)) {
                e.preventDefault();
                handleUrlShortening(text);
            }
        });

        // 3. Резервный триггер при вводе/автозаполнении
        input.addEventListener('input', () => {
            if (isShortening) return;
            const val = input.value.trim();
            // Если все введенное значение является длинной ссылкой
            if (/^https?:\/\/[^\s]+$/i.test(val) && !val.includes('clck.ru') && val.length > 20) {
                handleUrlShortening(val);
            }
        });
    });
}

// Запуск инициализации приложения
export function init() {
    try {
        loadData();
        if (!Array.isArray(state.refRoutes)) {
            state.refRoutes = DEFAULTS.routes;
        }
        renderRefLists();

        // Настройка автокомплита
        setupAutocomplete('pointInput', 'pointAutocompleteList', null);
        setupAutocomplete('factAddressInput', 'factAddressList', null);

        // Умный скроллинг
        initSmartScroll('reportOperator');
        initSmartScroll('reportExpeditor');

        // Обработчики ввода & Различные привязанности
        $('pointInput').addEventListener('blur', (e: any) => {
            const val = e.target.value.trim();
            const parent = state.pointsDB.find(x => x.synonyms?.some(s => s.name.toLowerCase() === val.toLowerCase()));
            if (parent) {
                handlePointSelection(val);
            }
        });
        $('routeSelect').addEventListener('change', checkContextDifferences);
        $('exactAddressInput').addEventListener('input', checkContextDifferences);
        $('landmarkInput').addEventListener('input', checkContextDifferences);
        setupMagicPaste();
        $('pointInput').addEventListener('input', (e: any) => checkRouteBinding(e.target.value));

        $('factAddressInput').addEventListener('input', (e: any) => {
            const val = e.target.value;
            if (val.length === 0 && $('btnToggleDiff').classList.contains('active-diff')) {
                toggleAddressMode(false);
            } else if (val.length > 0 && !$('btnToggleDiff').classList.contains('active-diff')) {
                toggleAddressMode(true);
            }
            checkContextDifferences();
        });

        $('noteInput').addEventListener('input', (e: any) => highlightActiveNotes(e.target.value));

        ['settingRoutes', 'settingNotes'].forEach(id => {
            const el = $(id);
            if (el) el.addEventListener('input', checkSettingsDirty);
        });

        $('pointsManagerSearch').addEventListener('input', renderPointsManager);

        setupKeyboardBehavior();
        setupBottomSheetSwipe();
        resetForm();
        renderDraft();
        renderArchive();
        prepareSettingsTab();
        initStats();
        initNavigation();
        updateNavOnScroll();

        // Начальный таб
        goToTab(0);

        // Селекторы клиента под вкладкой модалки
        (window as any).openClientSelectorSheet = function(title: string, dbArray: any[], excludeIds: string[], onSelect: (p: any) => void) {
            $('bsHeader').textContent = title;
            $('bsContent').innerHTML = `
                <div class="bs-flex-wrapper">
                    <div class="bs-static-top">
                        <div class="wrapper-relative" style="margin-bottom:0">
                            <input type="text" id="clientSearchInput" placeholder="Поиск контрагента..." class="input-sm" style="margin-bottom:0;" autocomplete="off">
                        </div>
                    </div>
                    <div id="clientSelectorList" class="bs-scroll-part" style="padding-top:10px;"></div>
                </div>`;
            
            const renderList = (flt: string) => {
                const w = $('clientSelectorList');
                if (!w) return;
                w.innerHTML = '';
                const code = getSearchCode(flt);
                let list = dbArray.filter(p => !excludeIds.includes(p.id));
                if (flt) list = list.filter(p => getSearchCode(p.name).includes(code));
                list.sort((a, b) => (a.name || "").localeCompare((b.name || ""), undefined, { numeric: true }));
                
                if (!list.length) {
                    w.innerHTML = '<div class="empty-state" style="padding:20px 0;font-size:13px;"><div class="es-icon">📭</div>Ничего не найдено</div>';
                    return;
                }
                
                list.forEach(p => {
                    const b = document.createElement('button');
                    b.className = 'bs-item';
                    b.style.display = 'flex';
                    b.style.flexDirection = 'column';
                    b.style.alignItems = 'flex-start';
                    b.style.gap = '2px';
                    b.style.padding = '12px 16px';
                    
                    let extraLabel = '';
                    if (p.address || p.landmark) {
                        extraLabel = `<span style="font-size: 11px; color: var(--text-sec); font-weight: normal; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%;">${p.address || ''}${p.address && p.landmark ? ' ' : ''}${p.landmark ? `(${p.landmark})` : ''}</span>`;
                    }

                    b.innerHTML = `
                        <div style="display: flex; align-items: center; gap: 8px; font-weight: 600; width: 100%;">
                            <span>📄</span>
                            <span style="flex: 1; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${p.name}</span>
                            ${p.route ? `<span class="u-badge badge-route parent-route-badge" style="margin-left: auto;">${p.route}</span>` : ''}
                        </div>
                        ${extraLabel}
                    `;
                    b.onclick = () => {
                        vibrate(10);
                        closeSheet(null, 'bottomSheet');
                        onSelect(p);
                    };
                    w.appendChild(b);
                });
            };
            
            $('clientSearchInput').addEventListener('input', (e: any) => renderList(e.target.value.trim()));
            renderList('');
            $('bottomSheet').classList.add('active');
            $('bsContent').classList.add('no-scroll');
            setTimeout(() => $('clientSearchInput').focus(), 100);
        };

    } catch (e) {
        console.error(e);
        fullReset();
    }
}

async function forceAppUpdateAndReload() {
    vibrate(50);
    showToast('Сброс кэша и обновление...');
    
    // 1. Попытка разрегистрировать все Service Workers
    if ('serviceWorker' in navigator) {
        try {
            const regs = await navigator.serviceWorker.getRegistrations();
            for (const reg of regs) {
                await reg.unregister();
            }
        } catch (e) {
            console.error('Service Worker unregistration failed:', e);
        }
    }
    
    // 2. Очистить все кэши браузера (CacheStorage API)
    if ('caches' in window) {
        try {
            const cacheNames = await caches.keys();
            for (const cacheName of cacheNames) {
                await caches.delete(cacheName);
            }
        } catch (e) {
            console.error('Caches deletion failed:', e);
        }
    }
    
    // 3. Очистить sessionStorage (оставляем localStorage, чтобы не удалить данные пользователя)
    sessionStorage.clear();
    
    // 4. Полная перезагрузка страницы с уникальным cache-busting параметром
    const base = window.location.origin + window.location.pathname;
    const nc = 'nc=' + Date.now();
    const hash = window.location.hash || '';
    window.location.href = base + '?' + nc + hash;
}

const globalBindings: Record<string, any> = {
    $, $$, vibrate, showToast, closeSheet, showCustomAlert, showCustomConfirm,
    toggleAddressMode, toggleTransitMode, toggleLocationMode, installPWA,
    handlePointSelection, openSwitchParentSheet, checkRouteBinding, resetPart, 
    checkContextDifferences, resetToOriginalContext, updateBadgesFromInputs,
    openPointsManagerScreen, renderPointsManager, openPointEditor, renderParentsList,
    renderSynonymPreview, detachSpecificParent, detachFromAllParents, 
    attachChildToNewParent, convertToChild, openSynonymSelector, renderSynonymChips,
    handleSynonymClick, closeSynonymSelector, savePointUnified, deletePointFromEditor,
    openRoutesManagerScreen, renderRoutesManager, openRouteEditor, saveRouteFromEditor,
    deleteRouteFromEditor, openNotesManagerScreen, openNoteEditor, saveNoteFromEditor,
    deleteNoteFromEditor, openContactsManagerScreen, openContactEditor, saveContactFromEditor,
    deleteContactFromEditor, openDataManagerScreen, exportData, fullReset,
    copyReportText, handleSendReport, openOperatorSendSheet,
    // Доп. функции из ядра
    forceAppUpdateAndReload,
    clearInput, resetToOriginalContextHelper: resetToOriginalContext,
    resetForm, handleMainAction, addAmountField, openRouteSheet, openPointRouteSheet,
    openModalParentRouteSheet, openNoteSheet, toggleNoteValue, saveToArchive, 
    cancelArchiveEdit, clearAllArchive, switchTab, goToTab, updateNavOnScroll,
    startPress, movePress, endPress, handleArchiveHeaderClick,
    changeArchiveTime, importDb, updateSelectButtons, switchReportTab, checkSettingsDirty, saveSettings, revertSettings,
    applyArchiveDateFilter, resetArchiveDateFilter, toggleArchiveFilter,
    renderDraft, switchStatsPeriod, renderAdvancedStats,
    changeStatsCalendarMonth, selectCalendarArchive, renderCalendar, selectArchiveAllTime, resumeTodayDay
};

Object.entries(globalBindings).forEach(([key, val]) => {
    (window as any)[key] = val;
});
(window as any)._loaded = true;

// Запуск приложения при готовности DOM
document.addEventListener('DOMContentLoaded', init);
// Если скрипт загружен асинхронно или после DOMContentLoaded
if (document.readyState === 'interactive' || document.readyState === 'complete') {
    init();
}

// Регистрация Service Worker для PWA
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').then(r => {
            if (r.waiting) invokeUpdate(r.waiting);
            r.addEventListener('updatefound', () => {
                const newWorker = r.installing;
                if (!newWorker) return;
                newWorker.addEventListener('statechange', () => {
                    if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                        invokeUpdate(newWorker);
                    }
                });
            });
        }).catch(console.error);
    });

    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!refreshing) {
            refreshing = true;
            window.location.reload();
        }
    });
}

function invokeUpdate(worker: ServiceWorker) {
    showCustomConfirm('Доступно обновление', 'Новая версия загружена. Обновить сейчас?', 'Обновить', 'Позже', () => {
        worker.postMessage({ type: 'SKIP_WAITING' });
    });
}
