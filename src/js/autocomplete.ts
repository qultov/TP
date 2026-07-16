/**
 * Модуль автоподстановки и автоматических правил для клиентов Помощник ТП
 */

import { state, getSearchCode, saveData, tempState, RU_MAP } from './state';
import { $, $$, vibrate, toggleAddressMode, toggleTransitMode, toggleLocationMode, closeSheet, formatAddressLandmark, showToast } from './ui';

export function setupAutocomplete(inputId: string, listId: string, _ignored: any) {
    const input = $(inputId);
    const list = $(listId);
    if (!input || !list) return;

    const doSearch = () => {
        const val = input.value.trim();
        const code = getSearchCode(val);
        list.innerHTML = '';

        if (!val) {
            if (inputId === 'factAddressInput') {
                const parentName = $('pointInput').value.trim();
                const parent = state.pointsDB.find(p => p.name.toLowerCase() === parentName.toLowerCase());
                if (parent && parent.synonyms && parent.synonyms.length > 0) {
                    renderSynonymQuickList(parent, list);
                    return;
                }
            }
            list.style.display = 'none';
            return;
        }

        const groups: { parent: any; parentMatches: boolean; matchingSyns: any[] }[] = [];

        state.pointsDB.forEach(p => {
            const parentMatches = getSearchCode(p.name).includes(code);
            const matchingSyns: any[] = [];

            p.synonyms?.forEach(s => {
                const sName = typeof s === 'object' ? s.name : s;
                if (getSearchCode(sName).includes(code)) {
                    matchingSyns.push(s);
                }
            });

            if (parentMatches || matchingSyns.length > 0) {
                groups.push({
                    parent: p,
                    parentMatches,
                    matchingSyns
                });
            }
        });

        // Сортируем так, чтобы прямые совпадения по родителю были выше
        groups.sort((a, b) => {
            if (a.parentMatches && !b.parentMatches) return -1;
            if (!a.parentMatches && b.parentMatches) return 1;
            return a.parent.name.localeCompare(b.parent.name, undefined, { numeric: true });
        });

        if (groups.length > 0) {
            list.style.display = 'block';
            vibrate();

            const slicedGroups = groups.slice(0, 8);
            slicedGroups.forEach(g => {
                const groupEl = document.createElement('div');
                groupEl.className = 'autocomplete-group';

                // Создаем строку родителя
                const parentRow = document.createElement('div');
                parentRow.className = 'autocomplete-parent-row clickable';
                
                const parentNameHtml = highlightMatch(g.parent.name, val);
                const routeBadge = g.parent.route ? `<span class="u-badge badge-route parent-route-badge" style="margin-left: auto;">${g.parent.route}</span>` : '';
                
                let parentExtra = '';
                if (g.parent.address || g.parent.landmark) {
                    parentExtra = `<span class="synonym-extra-info">${g.parent.address || ''}${g.parent.address && g.parent.landmark ? ' ' : ''}${g.parent.landmark ? `(${g.parent.landmark})` : ''}</span>`;
                }

                parentRow.innerHTML = `
                    <span class="parent-icon">📄</span>
                    <div class="parent-details" style="display: flex; flex-direction: column; min-width: 0; flex: 1;">
                        <span class="parent-name" style="font-size: 14.5px; font-weight: 600; color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${parentNameHtml}</span>
                        ${parentExtra}
                    </div>
                    ${routeBadge}
                `;
                
                parentRow.onclick = () => {
                    vibrate(15);
                    list.style.display = 'none';
                    (window as any).handlePointSelection(g.parent.name);
                };
                groupEl.appendChild(parentRow);

                // Создаем строки для синонимов
                if (g.matchingSyns.length > 0) {
                    const synsList = document.createElement('div');
                    synsList.className = 'autocomplete-synonyms-list';

                    g.matchingSyns.forEach(syn => {
                        const synRow = document.createElement('div');
                        synRow.className = 'autocomplete-synonym-row clickable';
                        
                        const isObj = typeof syn === 'object';
                        const synName = isObj ? syn.name : syn;
                        const synRoute = (isObj && syn.route) ? syn.route : g.parent.route;
                        const synRouteBadge = synRoute ? `<span class="u-badge badge-route parent-route-badge" style="margin-left: auto;">${synRoute}</span>` : '';
                        
                        const synNameHtml = highlightMatch(synName, val);
                        let synExtra = '';
                        if (isObj && (syn.address || syn.landmark)) {
                            synExtra = `<span class="synonym-extra-info">${syn.address || ''}${syn.address && syn.landmark ? ' ' : ''}${syn.landmark ? `(${syn.landmark})` : ''}</span>`;
                        }

                        synRow.innerHTML = `
                            <span class="synonym-indicator">
                                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="width: 100%; height: 100%;">
                                    <path d="M3 1v5c0 1.66 1.34 3 3 3h6" />
                                    <path d="M9 6l3 3-3 3" />
                                </svg>
                            </span>
                            <span class="synonym-icon">📍</span>
                            <div class="synonym-details">
                                <span class="synonym-name">${synNameHtml}</span>
                                ${synExtra}
                            </div>
                            ${synRouteBadge}
                        `;

                        synRow.onclick = (e) => {
                            e.stopPropagation();
                            vibrate(15);
                            list.style.display = 'none';
                            (window as any).handlePointSelection(synName, g.parent.id);
                        };

                        synsList.appendChild(synRow);
                    });

                    groupEl.appendChild(synsList);
                }

                list.appendChild(groupEl);
            });
        } else {
            list.style.display = 'none';
        }
    };

    input.addEventListener('input', doSearch);
    input.addEventListener('focus', doSearch);
    input.addEventListener('blur', () => {
        setTimeout(() => {
            list.style.display = 'none';
        }, 220);
    });
}

function highlightMatch(text: string, query: string): string {
    if (!query) return text;
    try {
        const escaped = query.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
        const regex = new RegExp(`(${escaped})`, 'gi');
        return text.replace(regex, '<mark class="highlight">$1</mark>');
    } catch {
        return text;
    }
}

function renderSynonymQuickList(parent: any, list: HTMLElement) {
    list.innerHTML = '';
    list.style.display = 'block';
    
    const header = document.createElement('div');
    header.className = 'autocomplete-group-header';
    header.innerHTML = `🏁 Точки выгрузки для <b>${parent.name}</b>`;
    list.appendChild(header);
    
    parent.synonyms.forEach((syn: any) => {
        const d = document.createElement('div');
        d.className = 'autocomplete-synonym-row clickable';
        
        const isObj = typeof syn === 'object';
        const synName = isObj ? syn.name : syn;
        const synRoute = (isObj && syn.route) ? syn.route : parent.route;
        const synRouteBadge = synRoute ? `<span class="u-badge badge-route parent-route-badge" style="margin-left: auto;">${synRoute}</span>` : '';
        
        const extra = isObj && (syn.address || syn.landmark) ? ` <span class="synonym-extra-info">${syn.address || ''} ${syn.landmark ? `(${syn.landmark})` : ''}</span>` : '';
        d.innerHTML = `
            <span class="synonym-indicator">
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="width: 100%; height: 100%;">
                    <path d="M3 1v5c0 1.66 1.34 3 3 3h6" />
                    <path d="M9 6l3 3-3 3" />
                </svg>
            </span>
            <span class="synonym-icon">📍</span>
            <div class="synonym-details">
                <span class="synonym-name">${synName}</span>
                ${extra}
            </div>
            ${synRouteBadge}
        `;
        d.onclick = () => {
            vibrate(15);
            list.style.display = 'none';
            (window as any).handlePointSelection(synName, parent.id);
        };
        list.appendChild(d);
    });
}

export function handlePointSelection(val: string, parentIdOverride: string | null = null) {
    const v = val.toLowerCase();
    const matchingParents = state.pointsDB.filter(x => x.synonyms?.some(s => s.name.toLowerCase() === v));
    const p = parentIdOverride ? matchingParents.find(x => x.id === parentIdOverride) : matchingParents[0];
    const hint = $('mappingHintBlock');
    hint.classList.remove('warning');
    const acts = $('hintActions');
    if (acts) acts.style.display = 'flex';

    if (p) {
        const c = p.synonyms!.find(s => s.name.toLowerCase() === v)!;
        const cName = c.name;
        $('pointInput').value = p.name;
        $('factAddressInput').value = cName;
        toggleAddressMode(true);
        $('pointInput').classList.toggle('flash-field', true);
        $('factAddressInput').classList.toggle('flash-field', true);
        $('hintTitle').textContent = "Авто-замена";
        $('mappingHintText').innerHTML = `Накладная: <b>${p.name}</b><br>Точка выгрузки: <b>${cName}</b>`;

        applyRulesAndContext(p, true, cName);

        const swBtn = $('btnSwitchParent');
        if (swBtn) swBtn.style.display = 'inline-flex';
    } else {
        $('pointInput').value = val;
        $('factAddressInput').value = '';
        toggleAddressMode(false);
        hint.classList.remove('active');
        const swBtn = $('btnSwitchParent');
        if (swBtn) swBtn.style.display = 'none';
        applyRulesAndContext(state.pointsDB.find(x => x.name.toLowerCase() === v), false, val);
    }
}

export function openSwitchParentSheet() {
    const childName = state.originalContext.factAddr;
    if (!childName) return;
    const v = childName.toLowerCase();
    const parents = state.pointsDB.filter(x => x.synonyms?.some(s => s.name.toLowerCase() === v));
    $('bsHeader').textContent = `Контрагент для: ${childName}`;
    $('bsContent').innerHTML = '';

    parents.forEach(p => {
        const b = document.createElement('button');
        b.className = 'bs-item';
        if ($('pointInput').value.toLowerCase() === p.name.toLowerCase()) b.classList.add('selected');
        b.innerHTML = `📄 ${p.name}`;
        b.onclick = () => {
            vibrate(10);
            (window as any).handlePointSelection(childName, p.id);
            closeSheet(null, 'bottomSheet');
        };
        $('bsContent').appendChild(b);
    });

    const addBtn = document.createElement('button');
    addBtn.className = 'btn-dashed';
    addBtn.style.marginTop = '10px';
    addBtn.innerHTML = '➕ Привязать к другому контрагенту...';
    addBtn.onclick = () => {
        vibrate(10);
        (window as any).openClientSelectorSheet(`Выберите контрагента`, state.pointsDB, parents.map(p => p.id), (p: any) => {
            const curRoute = $('routeSelect').value;
            const curTransit = $('btnToggleTransit').classList.contains('active-transit');
            if (!p.synonyms) p.synonyms = [];
            const orig = state.originalContext;
            p.synonyms.push({ name: childName, route: curRoute, isTransit: curTransit, address: orig.address || '', landmark: orig.landmark || '' });

            state.pointsDB.sort((a, b) => (a.name || "").localeCompare((b.name || ""), undefined, { numeric: true }));
            saveData();
            tempState.tempPointsDB = JSON.parse(JSON.stringify(state.pointsDB));
            (window as any).updateBadgesFromInputs();
            showToast('✅ Привязано к ' + p.name);
            (window as any).handlePointSelection(childName, p.id);
        });
    };
    $('bsContent').appendChild(addBtn);
    $('bottomSheet').classList.add('active');
}

export function checkRouteBinding(val: string, expl?: any) {
    const v = val.trim().toLowerCase();
    const db = expl || state.pointsDB.find(x => x.name.toLowerCase() === v || x.synonyms?.some(s => s.name.toLowerCase() === v));
    const isPh = db && db.synonyms?.some((s: any) => s.name.toLowerCase() === v);
    applyRulesAndContext(db, isPh, v, true);
    if (db) {
        if (isPh) {
            if ($('factAddressInput').value.trim().toLowerCase() !== v) $('factAddressInput').value = val;
            toggleAddressMode(true);
        } else {
            toggleAddressMode(false);
            $('factAddressInput').value = '';
            $('mappingHintBlock').classList.remove('active');
            const acts = $('hintActions');
            if (acts) acts.style.display = 'none';
        }
    } else {
        toggleAddressMode(false);
        $('factAddressInput').value = '';
        $('mappingHintBlock').classList.remove('active');
        const acts = $('hintActions');
        if (acts) acts.style.display = 'none';
    }
    checkContextDifferences();
}

export const RULE_FIELDS: Record<string, any> = {
    route: {
        label: 'Маршрут',
        color: '#f87171',
        getCurrent: () => $('routeSelect').value,
        getOriginal: (orig: any) => orig.route || '',
        compare: (curr: any, orig: any) => curr !== orig,
        format: (val: any) => val || 'Нет',
        revert: (origVal: any) => {
            $('routeSelect').value = origVal.route || '';
            (window as any).updateSelectButtons();
        }
    },
    transit: {
        label: 'Склад/Офис',
        color: '#60a5fa',
        getCurrent: () => $('btnToggleTransit').classList.contains('active-transit'),
        getOriginal: (orig: any) => !!orig.isTransit,
        compare: (curr: any, orig: any) => curr !== orig,
        format: (val: any) => val ? 'Вкл' : 'Выкл',
        revert: (origVal: any) => {
            toggleTransitMode(!!origVal.isTransit);
        }
    },
    address: {
        label: 'Точка выгрузки',
        color: (val: any) => val.active ? (val.factAddr ? '#fff' : '#f59e0b') : '#9ca3af',
        getCurrent: () => ({
            active: $('btnToggleDiff').classList.contains('active-diff'),
            factAddr: $('factAddressInput').value.trim()
        }),
        getOriginal: (orig: any) => ({
            active: orig.isDiff,
            factAddr: orig.factAddr || ''
        }),
        compare: (curr: any, orig: any) => {
            if (curr.active !== orig.active) return true;
            if (curr.active && curr.factAddr.toLowerCase() !== orig.factAddr.toLowerCase()) return true;
            return false;
        },
        format: (val: any) => {
            if (!val.active) return 'Выкл';
            return val.factAddr || '<i style="opacity:0.6">Пусто</i>';
        },
        revert: (origVal: any) => {
            toggleAddressMode(origVal.isDiff);
            $('factAddressInput').value = origVal.factAddr || '';
        }
    },
    location: {
        label: 'Локация',
        color: (val: any) => (val.active && (val.address || val.landmark)) ? '#10b981' : (val.active ? '#f59e0b' : '#9ca3af'),
        getCurrent: () => ({
            active: $('btnToggleLocation').classList.contains('active-location'),
            address: $('exactAddressInput').value.trim(),
            landmark: $('landmarkInput').value.trim()
        }),
        getOriginal: (orig: any) => ({
            active: !!(orig.address || orig.landmark),
            address: orig.address || '',
            landmark: orig.landmark || ''
        }),
        compare: (curr: any, orig: any) => {
            if (curr.active !== orig.active) return true;
            if (curr.active) {
                if (curr.address.toLowerCase() !== orig.address.toLowerCase()) return true;
                if (curr.landmark.toLowerCase() !== orig.landmark.toLowerCase()) return true;
            }
            return false;
        },
        format: (val: any) => {
            if (!val.active) return 'Выкл';
            let res = [];
            if (val.address) res.push(val.address);
            if (val.landmark) res.push(`(${val.landmark})`);
            if (res.length === 0) return '<i style="opacity:0.6">Пусто</i>';
            return res.join(' ');
        },
        revert: (origVal: any) => {
            $('exactAddressInput').value = origVal.address || '';
            $('landmarkInput').value = origVal.landmark || '';
            toggleLocationMode(!!(origVal.address || origVal.landmark));
        }
    }
};

export function resetPart(fieldKey: string) {
    vibrate(20);
    const orig = state.originalContext;
    if (!orig || !RULE_FIELDS[fieldKey]) return;
    const blk = $('mappingHintBlock');
    blk.style.transition = 'background 0.1s';
    blk.style.background = 'rgba(255,255,255,0.1)';
    setTimeout(() => blk.style.background = '', 100);
    RULE_FIELDS[fieldKey].revert(orig);
    checkContextDifferences();
}

export function checkContextDifferences() {
    const orig = state.originalContext;
    const blk = $('mappingHintBlock');
    const tit = $('hintTitle');
    const txt = $('mappingHintText');
    const acts = $('hintActions');

    if (!orig || !orig.hasRule) {
        blk.classList.remove('active', 'warning');
        if (acts) acts.style.display = 'none';
        return;
    }

    let hasDifferences = false;
    let html = `<div style="display:flex;flex-direction:column;">`;

    for (const key in RULE_FIELDS) {
        const rule = RULE_FIELDS[key];
        const curr = rule.getCurrent();
        const origVal = rule.getOriginal(orig);

        if (rule.compare(curr, origVal)) {
            hasDifferences = true;
            const oldStr = rule.format(origVal);
            const newStr = rule.format(curr);
            const color = typeof rule.color === 'function' ? rule.color(curr) : rule.color;

            html += `
            <div style="display:flex; align-items:flex-start; gap:10px; font-size:12px; padding:10px 0; border-bottom:1px solid rgba(255,255,255,0.05); cursor:pointer; transition:background 0.2s" onclick="resetPart('${key}')">
                <div style="width:65px; flex-shrink:0; font-weight:700; color:#fbbf24; font-size:10px; text-transform:uppercase; letter-spacing:0.5px; padding-top:2px;">
                    ${rule.label}
                </div>
                <div style="flex:1; display:flex; flex-direction:column; min-width:0; gap:4px;">
                    <div style="color:#9ca3af; text-decoration:line-through; font-size:11px; overflow-wrap:break-word; word-wrap:break-word;">
                        ${oldStr}
                    </div>
                    <div style="color:${color}; font-weight:600; font-size:12px; overflow-wrap:break-word; word-wrap:break-word;">
                        <span style="color:#52525b; font-size:10px; margin-right:4px;">➜</span>${newStr}
                    </div>
                </div>
                <div style="width:24px; flex-shrink:0; color:#6b7280; font-size:14px; text-align:right; font-weight:bold; opacity:0.7; padding-top:2px;">
                    ✕
                </div>
            </div>`;
        }
    }
    html += `</div>`;

    html = html.replace(/border-bottom:1px solid rgba\(255,255,255,0\.05\)(?!.*border-bottom:1px solid rgba\(255,255,255,0\.05\))/, 'border-bottom:none');

    if (hasDifferences) {
        blk.classList.add('active', 'warning');
        tit.innerHTML = "⚠️ ИЗМЕНЕНИЕ ПРАВИЛ";
        blk.querySelector('.hint-icon').textContent = "⚠️";
        if (acts) acts.style.display = 'flex';
        if ($('btnResetContext')) $('btnResetContext').style.display = 'inline-flex';
        txt.innerHTML = html;
    } else {
        blk.classList.remove('warning');
        blk.classList.add('active');
        tit.textContent = "📋 ПРАВИЛА (ПО УМОЛЧАНИЮ)";
        blk.querySelector('.hint-icon').textContent = "ℹ️";
        if (acts) acts.style.display = 'flex';
        if ($('btnResetContext')) $('btnResetContext').style.display = 'none';
        const alStr = formatAddressLandmark(orig.address, orig.landmark);
        txt.innerHTML = `<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;"><span class="u-badge badge-route" style="margin:0;font-size:11px;">${orig.route || 'Нет м-та'}</span>${orig.isTransit ? '<span class="u-badge badge-transit" style="margin:0;font-size:11px;">Склад/Офис</span>' : ''}</div>${orig.isDiff ? `<div style="margin-top:2px;"><span class="u-badge badge-address" style="margin:0;font-size:11px;">📍 ${orig.factAddr}</span></div>` : ''}${alStr ? `<div style="margin-top:6px;"><span class="u-badge badge-location" style="margin:0;font-size:11px;">🎯 ${alStr}</span></div>` : ''}`;
    }
    const swBtn = $('btnSwitchParent');
    if (swBtn) swBtn.style.display = orig.isDiff ? 'inline-flex' : 'none';
}

export function resetToOriginalContext() {
    vibrate(20);
    const o = state.originalContext;
    if (o.route) {
        $('routeSelect').value = o.route;
        (window as any).updateSelectButtons();
    }
    toggleTransitMode(!!o.isTransit);
    toggleAddressMode(o.isDiff);
    if (o.isDiff) $('factAddressInput').value = o.factAddr || '';
    $('exactAddressInput').value = o.address || '';
    $('landmarkInput').value = o.landmark || '';
    toggleLocationMode(!!(o.address || o.landmark));
    checkContextDifferences();
}

export function applyRulesAndContext(db: any, isPh: boolean, addr: string, skip?: boolean) {
    let r = db?.route || "", t = !!db?.isTransit;
    let pointAddr = '', pointLndm = '';
    if (db) {
        if (isPh) {
            const syn = db.synonyms?.find((s: any) => s.name.toLowerCase() === addr.toLowerCase());
            if (syn) {
                if (syn.route) r = syn.route;
                t = syn.isTransit ?? db.isTransit;
                pointAddr = syn.address || '';
                pointLndm = syn.landmark || '';
            }
        } else {
            pointAddr = db.address || '';
            pointLndm = db.landmark || '';
        }
    }
    $('routeSelect').value = r;
    toggleTransitMode(t);
    $('exactAddressInput').value = pointAddr;
    $('landmarkInput').value = pointLndm;
    toggleLocationMode(!!(pointAddr || pointLndm));
    state.originalContext = { hasRule: !!db, route: r, isTransit: t, isDiff: isPh, factAddr: isPh ? addr : "", address: pointAddr, landmark: pointLndm };
    (window as any).updateSelectButtons();
    if (!skip) checkContextDifferences();
}
