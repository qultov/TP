/**
 * Модуль управления справочниками (точки, маршруты, примечания, контакты, бэкап) Помощник ТП
 */

import { state, tempState, parseList, saveData, getSearchCode } from './state';
import { $, $$, vibrate, showCustomAlert, showCustomConfirm, closeSheet, showToast, formatAddressLandmark } from './ui';

export function updateBadgesFromInputs() {
    const uniquePoints = new Set<string>();
    tempState.tempPointsDB.forEach(p => {
        uniquePoints.add(p.name.toLowerCase());
        p.synonyms?.forEach(s => uniquePoints.add(s.name.toLowerCase()));
    });

    $('pointsCountBadge').textContent = String(uniquePoints.size);
    $('routesCountBadge').textContent = String(parseList($('settingRoutes').value).length);
    $('notesCountBadge').textContent = String(parseList($('settingNotes').value).length);
    $('contactsCountBadge').textContent = String((tempState.tempContacts.operator?.length || 0) + (tempState.tempContacts.expeditor?.length || 0));
}

export function renderManagerList(cid: string, list: any[], click: (item: any) => void, rend: (item: any) => string, empty?: string) {
    const c = $(cid);
    if (!c) return;
    c.innerHTML = '';
    if (!list?.length) {
        c.innerHTML = `<div class="empty-state"><div class="es-icon">📭</div>${empty || 'Список пуст'}</div>`;
        return;
    }
    list.forEach(i => {
        const d = document.createElement('div');
        d.className = 'manager-card';
        d.onclick = () => click(i);
        d.innerHTML = rend(i);
        c.appendChild(d);
    });
}

// Points Manager
export function openPointsManagerScreen() {
    vibrate();
    renderPointsManager();
    $('view-points-manager').classList.add('active');
}

export function renderPointsManager() {
    try {
        const txt = $('pointsManagerSearch').value.toLowerCase().trim();
        const code = getSearchCode(txt);
        const c = $('pointsManagerList');
        if (!c) return;
        c.innerHTML = '';

        const synMap = new Map<string, any>();
        let list: any[] = [];

        tempState.tempPointsDB.forEach(p => {
            list.push({ type: 'main', name: p.name, obj: p, s: getSearchCode(p.name), r: p.route, t: p.isTransit });
            p.synonyms?.forEach(s => {
                const key = s.name.toLowerCase();
                if (!synMap.has(key)) {
                    synMap.set(key, { name: s.name, parents: [p], r: s.route || p.route, t: s.isTransit ?? p.isTransit, s: getSearchCode(s.name), addr: s.address, lndm: s.landmark });
                } else {
                    synMap.get(key).parents.push(p);
                }
            });
        });

        synMap.forEach(v => {
            list.push({ type: 'child', name: v.name, parents: v.parents, r: v.r, t: v.t, s: v.s, addr: v.addr, lndm: v.lndm });
        });

        if (txt) {
            list = list.filter(i => i.s.includes(code));
        }

        list.sort((a, b) => (a.name || "").localeCompare((b.name || ""), undefined, { numeric: true }));

        if (!list.length) {
            c.innerHTML = `<div class="empty-state"><div class="es-icon">📭</div>Ничего не найдено</div>`;
            return;
        }

        list.forEach(i => {
            const d = document.createElement('div');
            d.className = 'pm-card';
            d.onclick = () => {
                vibrate(10);
                openPointEditor(i.type === 'main' ? i.obj : { isChild: true, name: i.name, parents: i.parents, route: i.r, isTransit: i.t, address: i.addr, landmark: i.lndm });
            };

            let b = '';
            if (i.r) b += `<span class="u-badge badge-route">🗺 ${i.r}</span>`;
            if (i.t) b += `<span class="u-badge badge-transit">⇄ Склад / Офис</span>`;

            let alStr = '';
            if (i.type === 'main') {
                alStr = formatAddressLandmark(i.obj.address, i.obj.landmark);
            } else {
                alStr = formatAddressLandmark(i.addr, i.lndm);
            }
            if (alStr) b += `<span class="u-badge badge-location">🎯 ${alStr}</span>`;

            if (i.type === 'main' && i.obj.synonyms?.length) {
                if (i.obj.synonyms.length > 1) {
                    b += `<span class="u-badge" style="border:1px solid rgba(255,255,255,0.1); color:#9ca3af; background:transparent;">📍 +${i.obj.synonyms.length}</span>`;
                } else {
                    b += `<span class="u-badge badge-syn">📍 ${i.obj.synonyms[0].name}</span>`;
                }
            }

            if (i.type === 'child') {
                if (i.parents.length > 1) {
                    b += `<span class="u-badge" style="border:1px solid rgba(255,255,255,0.1); color:#9ca3af; background:transparent;">📄 +${i.parents.length}</span>`;
                } else {
                    b += `<span class="u-badge badge-syn">📄 ${i.parents[0].name}</span>`;
                }
            }
            const icon = i.type === 'main' ? '📄 ' : '📍 ';
            d.innerHTML = `<div class="pm-info"><div class="pm-title">${icon}${i.name}</div><div class="pm-badges">${b || '<span style="font-size:11px;color:var(--text-muted)">Нет настроек</span>'}</div></div><div class="pm-arrow">✎</div>`;
            c.appendChild(d);
        });
    } catch (e) {
        console.error('Manager render err:', e);
    }
}

export function openPointEditor(data: any = null) {
    vibrate();
    const s = $('pointEditorSheet');
    const n = $('editPointName');
    const r = $('editPointRouteBtn');
    const t = $('editPointTransitToggle');
    const addr = $('editPointAddress');
    const lndm = $('editPointLandmark');
    const del = $('btnDeletePoint');
    const tit = $('pointEditorTitle');

    tempState.editingPointId = null;
    tempState.editingChildState = null;
    tempState.tempSynonyms = [];
    tempState.tempUnlinked = [];

    const roleChildView = $('roleChildView');
    const roleParentView = $('roleParentView');
    const roleChooser = $('roleChooser');

    if (data && data.isChild) {
        tempState.editingChildState = { parents: data.parents.map((p: any) => p.id), oldName: data.name };
        tit.textContent = 'Редактирование точки выгрузки';
        n.value = data.name;
        r.dataset.value = data.route || "";
        r.textContent = data.route || "Выберите маршрут...";
        r.style.color = data.route ? "var(--text-main)" : "var(--text-sec)";
        t.checked = !!data.isTransit;
        addr.value = data.address || '';
        lndm.value = data.landmark || '';

        roleChildView.style.display = 'block';
        roleParentView.style.display = 'none';
        roleChooser.style.display = 'none';

        renderParentsList();
        del.style.display = 'flex';
    } else if (data && data.id) {
        tempState.editingPointId = data.id;
        tit.textContent = 'Редактирование точки';
        n.value = data.name;
        tempState.tempSynonyms = [...(data.synonyms || [])];
        r.dataset.value = data.route || "";
        r.textContent = data.route || "Выберите маршрут...";
        r.style.color = data.route ? "var(--text-main)" : "var(--text-sec)";
        t.checked = !!data.isTransit;
        addr.value = data.address || '';
        lndm.value = data.landmark || '';

        roleChildView.style.display = 'none';
        renderSynonymPreview();
        del.style.display = 'flex';
    } else {
        tit.textContent = 'Новая Точка';
        n.value = '';
        r.dataset.value = "";
        r.textContent = "Выберите маршрут...";
        r.style.color = "var(--text-sec)";
        t.checked = false;
        addr.value = '';
        lndm.value = '';

        roleChildView.style.display = 'none';
        renderSynonymPreview();
        del.style.display = 'none';
    }

    requestAnimationFrame(() => s.classList.add('active'));
}

export function renderParentsList() {
    const pt = $('parentsTags');
    if (!pt) return;
    pt.innerHTML = '';
    const length = tempState.editingChildState ? tempState.editingChildState.parents.length : 0;
    $('parentsCountTxt').textContent = String(length);

    const badge = $('roleBadge');
    if (length > 0) {
        badge.textContent = '📍 Точка выгрузки';
        badge.style.color = 'var(--warning)';
        badge.style.background = 'var(--warning-dim)';
    }

    tempState.editingChildState?.parents.forEach(pid => {
        const p = tempState.tempPointsDB.find(x => x.id === pid);
        if (!p) return;
        const tag = document.createElement('div');
        tag.className = 'u-badge badge-syn';
        tag.style.cssText = 'padding: 6px 10px; font-size:13px; height: auto; gap:8px; justify-content:space-between; width:fit-content; border: 1px solid var(--border-light);';
        tag.innerHTML = `📄 ${p.name} <div style="color:var(--danger); font-size: 16px; cursor:pointer; opacity: 0.8; display:flex; align-items:center; justify-content:center;" onclick="vibrate(10); window.detachSpecificParent('${p.id}', '${tempState.editingChildState?.oldName}')">✕</div>`;
        pt.appendChild(tag);
    });
}

export function renderSynonymPreview() {
    const ct = $('childrenTags');
    if (!ct) return;
    ct.innerHTML = '';
    $('childrenCountTxt').textContent = String(tempState.tempSynonyms.length);

    const rc = $('roleChooser');
    const rv = $('roleParentView');
    const badge = $('roleBadge');

    if (tempState.tempSynonyms.length > 0) {
        badge.textContent = '📄 Контрагент';
        badge.style.color = 'var(--primary-text)';
        badge.style.background = 'var(--primary-dim)';
        rc.style.display = 'none';
        rv.style.display = 'block';
    } else {
        badge.textContent = 'Свободная точка выгрузки';
        badge.style.color = 'var(--text-sec)';
        badge.style.background = 'rgba(255,255,255,0.05)';
        rc.style.display = 'flex';
        rv.style.display = 'none';
    }

    tempState.tempSynonyms.forEach(s => {
        const name = s.name;
        const tag = document.createElement('div');
        tag.className = 'u-badge badge-syn';
        tag.style.cssText = 'padding: 4px 10px; font-size:12px; height: auto; border: 1px solid var(--border-light);';
        tag.innerHTML = `📍 ${name}`;
        ct.appendChild(tag);
    });
}

export function detachSpecificParent(pid: string, childName: string) {
    showCustomConfirm('Отвязка', 'Отвязать от этого контрагента?', 'Отвязать', 'Отмена', () => {
        const p = tempState.tempPointsDB.find(x => x.id === pid);
        if (p && p.synonyms) {
            p.synonyms = p.synonyms.filter(s => s.name.toLowerCase() !== childName.toLowerCase());
        }
        if (tempState.editingChildState) {
            tempState.editingChildState.parents = tempState.editingChildState.parents.filter(id => id !== pid);
        }
        renderParentsList();
        (window as any).checkSettingsDirty();
        if (tempState.editingChildState?.parents.length === 0) {
            (window as any).detachFromAllParents(childName, true);
        }
    });
}

export function detachFromAllParents(childName: string, auto: boolean = false) {
    const act = () => {
        const route = $('editPointRouteBtn').dataset.value || "";
        const isTransit = $('editPointTransitToggle').checked;
        const address = $('editPointAddress').value.trim();
        const landmark = $('editPointLandmark').value.trim();

        tempState.editingChildState?.parents.forEach(pid => {
            const p = tempState.tempPointsDB.find(x => x.id === pid);
            if (p && p.synonyms) {
                p.synonyms = p.synonyms.filter(s => s.name.toLowerCase() !== childName.toLowerCase());
            }
        });

        if (!tempState.tempPointsDB.find(x => x.name.toLowerCase() === childName.toLowerCase())) {
            tempState.tempPointsDB.push({ id: Date.now().toString(), name: childName, route: route, isTransit: isTransit, address, landmark, synonyms: [] });
        }
        tempState.tempPointsDB.sort((a, b) => (a.name || "").localeCompare((b.name || ""), undefined, { numeric: true }));
        (window as any).checkSettingsDirty();
        renderPointsManager();
        $('pointEditorSheet').classList.remove('active');
        showToast('✅ Точка стала самостоятельной');
    };
    if (auto) act();
    else showCustomConfirm('Отвязка', 'Эта запись станет независимой (свободной) точкой.', 'Ок', 'Отмена', act);
}

export function attachChildToNewParent(childName: string) {
    const address = $('editPointAddress').value.trim();
    const landmark = $('editPointLandmark').value.trim();
    (window as any).openClientSelectorSheet(`Добавить привязку`, tempState.tempPointsDB, tempState.editingChildState?.parents || [], (p: any) => {
        if (!p.synonyms) p.synonyms = [];
        if (!p.synonyms.some((s: any) => s.name.toLowerCase() === childName.toLowerCase())) {
            p.synonyms.push({
                name: childName,
                route: $('editPointRouteBtn').dataset.value || "",
                isTransit: $('editPointTransitToggle').checked,
                address, landmark
            });
        }
        if (tempState.editingChildState && !tempState.editingChildState.parents.includes(p.id)) {
            tempState.editingChildState.parents.push(p.id);
        }
        renderParentsList();
        (window as any).checkSettingsDirty();
        renderPointsManager();
        showToast('✅ Привязано к ' + p.name);
    });
}

export function convertToChild() {
    const n = $('editPointName').value.trim();
    if (!n) return showCustomAlert('Ошибка', 'Введите название');
    const r = $('editPointRouteBtn').dataset.value || "";
    const t = $('editPointTransitToggle').checked;
    const address = $('editPointAddress').value.trim();
    const landmark = $('editPointLandmark').value.trim();

    if (tempState.tempPointsDB.some(x => x.name.toLowerCase() === n.toLowerCase() && x.id !== tempState.editingPointId)) {
        return showCustomAlert('Ошибка', 'Имя уже занято другим контрагентом');
    }

    (window as any).openClientSelectorSheet('Привязать к контрагенту', tempState.tempPointsDB, tempState.editingPointId ? [tempState.editingPointId] : [], (p: any) => {
        if (tempState.editingPointId) {
            tempState.tempPointsDB = tempState.tempPointsDB.filter(x => x.id !== tempState.editingPointId);
        }
        if (!p.synonyms) p.synonyms = [];
        if (!p.synonyms.some((s: any) => s.name.toLowerCase() === n.toLowerCase())) {
            p.synonyms.push({ name: n, route: r, isTransit: t, address, landmark });
        }

        tempState.tempPointsDB.sort((a, b) => (a.name || "").localeCompare((b.name || ""), undefined, { numeric: true }));
        (window as any).checkSettingsDirty();
        renderPointsManager();
        $('pointEditorSheet').classList.remove('active');
        showToast('✅ Сохранено как точка выгрузки для ' + p.name);
    });
}

export function openSynonymSelector() {
    vibrate();
    const p = $('editPointName').value.trim();
    if (!p) return showCustomAlert("Ошибка", "Введите название точки");
    $('bsContent').classList.add('no-scroll');
    $('bsHeader').textContent = `Точки выгрузки для: ${p}`;
    $('bsContent').innerHTML = `
        <div class="bs-flex-wrapper">
            <div class="bs-static-top">
                <div class="wrapper-relative" style="margin-bottom:0">
                    <input type="text" id="synSearchInput" placeholder="Введите точку выгрузки..." class="input-sm" style="margin-bottom:0;" autocomplete="off">
                </div>
            </div>
            <div id="synManagerList" class="chips-wrapper bs-scroll-part" style="max-height:none;justify-content:flex-start;padding-top:10px;"></div>
            <div class="bs-static-bottom">
                <button class="btn-common btn-main" onclick="window.closeSynonymSelector()">Готово</button>
            </div>
        </div>
    `;
    renderSynonymChips('');
    $('synSearchInput').focus();
    $('synSearchInput').addEventListener('input', (e: any) => renderSynonymChips(e.target.value.trim()));
    $('bottomSheet').classList.add('active');
}

export function renderSynonymChips(flt: string) {
    const w = $('synManagerList');
    if (!w) return;
    w.innerHTML = '';
    const code = getSearchCode(flt);
    const uniq = new Map<string, any>();

    tempState.tempSynonyms.forEach(s => uniq.set(s.name.toLowerCase(), { text: s.name, st: 'mine', icon: '📍' }));

    tempState.tempPointsDB.forEach(p => {
        if (p.id === tempState.editingPointId) return;
        const pk = p.name.toLowerCase();
        const isParentAbsorbed = tempState.tempSynonyms.some(ts => ts.name.toLowerCase() === pk);

        if (!uniq.has(pk)) {
            uniq.set(pk, { text: p.name, st: 'free', own: p.name, oid: p.id, icon: '📄', address: p.address, landmark: p.landmark });
        }

        p.synonyms?.forEach(s => {
            const sn = s.name;
            const sk = sn.toLowerCase();
            if (!uniq.has(sk)) {
                if (isParentAbsorbed) {
                    uniq.set(sk, { text: sn, st: 'free', own: 'Отвязан', oid: 'unlinked', r: s.route, t: s.isTransit, address: s.address, landmark: s.landmark, icon: '📍' });
                } else {
                    uniq.set(sk, { text: sn, st: 'free', own: p.name, oid: p.id, shared: true, r: s.route, t: s.isTransit, address: s.address, landmark: s.landmark, icon: '📍' });
                }
            } else {
                const existing = uniq.get(sk);
                if (existing.st === 'free' && existing.own) {
                    existing.own += ', ' + p.name;
                }
            }
        });
    });

    tempState.tempUnlinked.forEach(s => {
        const sn = s.name, sk = sn.toLowerCase();
        if (!uniq.has(sk)) {
            uniq.set(sk, { text: sn, st: 'free', own: 'Отвязан', oid: 'unlinked', r: s.route, t: s.isTransit, address: s.address, landmark: s.landmark, icon: '📍' });
        }
    });

    let list = Array.from(uniq.values());
    if (flt) {
        list = list.filter(i => getSearchCode(i.text).includes(code));
    } else {
        list = [...list.filter(x => x.st === 'mine'), ...list.filter(x => x.st !== 'mine').slice(0, 50)];
    }
    list.sort((a, b) => a.text.localeCompare(b.text, undefined, { numeric: true }));

    if (!list.length) {
        w.innerHTML = '<div class="empty-state" style="padding:20px 0;font-size:13px;"><div class="es-icon">📭</div>Ничего не найдено</div>';
        return;
    }

    list.forEach(i => {
        const b = document.createElement('div');
        b.className = `chip ${i.st === 'mine' ? 'active' : ''}`;
        b.innerHTML = `${i.icon} ${i.text}` + (i.st === 'free' && i.shared ? ` <small style="opacity:0.7;font-size:10px">(${i.own})</small>` : '');
        b.onclick = () => {
            vibrate(10);
            handleSynonymClick(i);
        };
        w.appendChild(b);
    });
}

export function handleSynonymClick(i: any) {
    if (i.st === 'mine') {
        const textLower = i.text.toLowerCase();
        const removed = tempState.tempSynonyms.find(s => s.name.toLowerCase() === textLower);
        tempState.tempSynonyms = tempState.tempSynonyms.filter(s => s.name.toLowerCase() !== textLower);
        if (removed) {
            const activeParents = tempState.tempPointsDB.filter(p => p.synonyms?.some(s => s.name.toLowerCase() === textLower));
            const isMainPoint = tempState.tempPointsDB.some(p => p.name.toLowerCase() === textLower);
            if (!isMainPoint && activeParents.length <= 1) {
                tempState.tempUnlinked.push(removed);
            }
        }
        renderSynonymChips($('synSearchInput').value.trim());
    } else if (i.st === 'free') {
        const existingPoint = tempState.tempPointsDB.find(x => x.name.toLowerCase() === i.text.toLowerCase());

        const doAdd = () => {
            let r = existingPoint ? existingPoint.route : (i.r || "");
            let t = existingPoint ? !!existingPoint.isTransit : (!!i.t);
            let address = existingPoint ? (existingPoint.address || "") : (i.address || "");
            let landmark = existingPoint ? (existingPoint.landmark || "") : (i.landmark || "");

            if (!existingPoint && !i.r) {
                const unl = tempState.tempUnlinked.find(u => u.name.toLowerCase() === i.text.toLowerCase());
                if (unl && typeof unl === 'object') {
                    r = unl.route || "";
                    t = !!unl.isTransit;
                    address = unl.address || "";
                    landmark = unl.landmark || "";
                }
            }

            tempState.tempSynonyms.push({ name: i.text, route: r, isTransit: t, address, landmark });
            tempState.tempUnlinked = tempState.tempUnlinked.filter(s => s.name.toLowerCase() !== i.text.toLowerCase());
            renderSynonymChips($('synSearchInput').value.trim());
        };

        if (existingPoint && existingPoint.synonyms && existingPoint.synonyms.length > 0) {
            showCustomConfirm(
                'Объединение контрагентов',
                `Точка <b>${existingPoint.name}</b> имеет свои точки выгрузки (${existingPoint.synonyms.length} шт.).<br><br>Она станет вашей точкой выгрузки, а её точки выгрузки перейдут сюда.<br>Продолжить?`,
                'Да, объединить',
                'Отмена',
                () => { doAdd(); }
            );
        } else {
            doAdd();
        }
    }
}

export function closeSynonymSelector() {
    $('bottomSheet').classList.remove('active');
    $('bsContent').classList.remove('no-scroll');
    renderSynonymPreview();
}

export function savePointUnified() {
    try {
        const n = $('editPointName').value.trim();
        if (!n) return showCustomAlert('Ошибка', 'Название не может быть пустым');
        const r = $('editPointRouteBtn').dataset.value || "";
        const t = $('editPointTransitToggle').checked;
        const address = $('editPointAddress').value.trim();
        const landmark = $('editPointLandmark').value.trim();
        if (!r && !tempState.editingChildState) return showCustomAlert('Ошибка', 'Выберите маршрут!');

        if (tempState.editingChildState) {
            tempState.editingChildState.parents.forEach(pid => {
                const p = tempState.tempPointsDB.find(x => x.id === pid);
                if (p) {
                    if (!p.synonyms) p.synonyms = [];
                    const i = p.synonyms.findIndex(s => s.name.toLowerCase() === tempState.editingChildState!.oldName.toLowerCase());
                    if (i !== -1) p.synonyms[i] = { name: n, route: r, isTransit: t, address, landmark };
                    else p.synonyms.push({ name: n, route: r, isTransit: t, address, landmark });
                }
            });
            showToast(`✅ Точка выгрузки обновлена`);
        } else {
            const fs = [...tempState.tempSynonyms];
            fs.forEach(c => {
                const cNameLower = c.name.toLowerCase();
                const idx = tempState.tempPointsDB.findIndex(x => x.name.toLowerCase() === cNameLower && x.id !== tempState.editingPointId);
                if (idx !== -1) {
                    const absorbedPoint = tempState.tempPointsDB[idx];
                    absorbedPoint.synonyms?.forEach(absorbedSyn => {
                        const absNameLower = absorbedSyn.name.toLowerCase();
                        if (!fs.some(existing => existing.name.toLowerCase() === absNameLower)) {
                            const isExplicitlyUnlinked = tempState.tempUnlinked.some(u => u.name.toLowerCase() === absNameLower);
                            if (!isExplicitlyUnlinked) fs.push(absorbedSyn);
                        }
                    });
                    tempState.tempPointsDB.splice(idx, 1);
                }
            });

            tempState.tempUnlinked.forEach(u => {
                if (!tempState.tempPointsDB.some(p => p.name.toLowerCase() === u.name.toLowerCase())) {
                    tempState.tempPointsDB.push({
                        id: Date.now() + Math.random().toString(36).substr(2, 9),
                        name: u.name,
                        route: u.route || "",
                        isTransit: !!u.isTransit,
                        address: u.address || "",
                        landmark: u.landmark || "",
                        synonyms: []
                    });
                }
            });

            if (tempState.editingPointId) {
                const i = tempState.tempPointsDB.find(x => x.id === tempState.editingPointId);
                if (i) {
                    i.name = n;
                    i.route = r;
                    i.isTransit = t;
                    i.address = address;
                    i.landmark = landmark;
                    i.synonyms = fs;
                }
                showToast(`✅ Точка обновлена`);
            } else {
                if (tempState.tempPointsDB.some(x => x.name.toLowerCase() === n.toLowerCase())) {
                    return showCustomAlert('Ошибка', 'Имя занято');
                }
                tempState.tempPointsDB.push({
                    id: Date.now() + Math.random().toString(36).substr(2, 9),
                    name: n,
                    route: r,
                    isTransit: t,
                    address,
                    landmark,
                    synonyms: fs
                });
                showToast(`✅ Точка добавлена`);
            }
        }
        tempState.tempPointsDB.sort((a, b) => (a.name || "").localeCompare((b.name || ""), undefined, { numeric: true }));
        renderPointsManager();
        (window as any).checkSettingsDirty();
        vibrate(15);
        $('pointEditorSheet').classList.remove('active');
    } catch (e: any) {
        showCustomAlert('Ошибка сохранения', e.message);
        console.error(e);
    }
}

export function deletePointFromEditor() {
    if (!tempState.editingPointId) return;
    const p = tempState.tempPointsDB.find(x => x.id === tempState.editingPointId)!;
    showCustomConfirm('Удаление', `Удалить "${p.name}"?`, 'Удалить', 'Отмена', () => {
        if (p && p.synonyms?.length) {
            p.synonyms.forEach(c => {
                const hasOtherParents = tempState.tempPointsDB.some(other => other.id !== p.id && other.synonyms?.some(s => s.name.toLowerCase() === c.name.toLowerCase()));
                if (!hasOtherParents) {
                    tempState.tempPointsDB.push({
                        id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
                        name: c.name,
                        route: c.route || p.route || "",
                        isTransit: !!(c.isTransit ?? p.isTransit),
                        address: c.address || "",
                        landmark: c.landmark || "",
                        synonyms: []
                    });
                }
            });
        }
        tempState.tempPointsDB = tempState.tempPointsDB.filter(x => x.id !== tempState.editingPointId);
        renderPointsManager();
        (window as any).checkSettingsDirty();
        $('pointEditorSheet').classList.remove('active');
        showToast('✅ Точка удалена');
    });
}

// Routes Manager
export function openRoutesManagerScreen() {
    vibrate();
    renderRoutesManager();
    $('view-routes-manager').classList.add('active');
}

export function renderRoutesManager() {
    renderManagerList(
        'routesManagerList',
        parseList($('settingRoutes').value),
        openRouteEditor,
        r => `<div class="rm-info"><div class="rm-title">${r}<span class="u-badge badge-primary">МАРШРУТ</span></div><div class="rm-hint">${tempState.tempHints[r] || state.routeHints[r] || '(Нет подсказки)'}</div></div><div class="rm-icon">✎</div>`,
        'Нет маршрутов'
    );
}

export function openRouteEditor(n: string | null = null) {
    vibrate();
    tempState.editingRouteOldName = n;
    $('editRouteName').value = n || '';
    $('editRouteHint').value = n ? (tempState.tempHints[n] || state.routeHints[n] || '') : '';
    $('btnDeleteRoute').style.display = n ? 'flex' : 'none';
    $('routeEditorTitle').textContent = n ? 'Редактировать маршрут' : 'Новый маршрут';
    $('routeEditorSheet').classList.add('active');
}

export function saveRouteFromEditor() {
    const n = $('editRouteName').value.trim();
    const h = $('editRouteHint').value.trim();
    if (!n) return showCustomAlert('Ошибка', 'Укажите название');
    let l = parseList($('settingRoutes').value);
    if (tempState.editingRouteOldName && tempState.editingRouteOldName !== n) {
        l = l.filter(r => r !== tempState.editingRouteOldName);
        delete tempState.tempHints[tempState.editingRouteOldName!];
    }
    if (!tempState.editingRouteOldName && l.includes(n)) {
        return showCustomAlert('Ошибка', 'Дубликат');
    }
    if (!l.includes(n)) {
        l.push(n);
        l.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    }
    tempState.tempHints[n] = h;
    $('settingRoutes').value = l.join(', ');
    renderRoutesManager();
    (window as any).checkSettingsDirty();
    vibrate(15);
    $('routeEditorSheet').classList.remove('active');
}

export function deleteRouteFromEditor() {
    if (!tempState.editingRouteOldName) return;
    showCustomConfirm('Удаление', `Удалить "${tempState.editingRouteOldName}"?`, 'Удалить', 'Отмена', () => {
        let l = parseList($('settingRoutes').value).filter(r => r !== tempState.editingRouteOldName);
        delete tempState.tempHints[tempState.editingRouteOldName!];
        $('settingRoutes').value = l.join(', ');
        renderRoutesManager();
        (window as any).checkSettingsDirty();
        $('routeEditorSheet').classList.remove('active');
    });
}

// Notes Manager
export function openNotesManagerScreen() {
    vibrate();
    renderManagerList(
        'notesManagerList',
        parseList($('settingNotes').value),
        openNoteEditor,
        n => `<div class="rm-info"><div class="rm-title">${n}</div></div><div class="rm-icon" style="font-size:16px;">✎</div>`
    );
    $('view-notes-manager').classList.add('active');
}

export function openNoteEditor(n: string | null = null) {
    vibrate();
    tempState.editingNoteOldName = n;
    $('editNoteName').value = n || '';
    $('btnDeleteNote').style.display = n ? 'flex' : 'none';
    $('noteEditorTitle').textContent = n ? 'Редактировать кнопку' : 'Новая кнопка';
    $('noteEditorSheet').classList.add('active');
}

export function saveNoteFromEditor() {
    const n = $('editNoteName').value.trim();
    if (!n) return showCustomAlert('Ошибка', 'Введите текст');
    let l = parseList($('settingNotes').value);
    if (tempState.editingNoteOldName && tempState.editingNoteOldName !== n) {
        const i = l.indexOf(tempState.editingNoteOldName);
        if (i !== -1) l.splice(i, 1);
    }
    if (l.map(x => x.toLowerCase()).includes(n.toLowerCase())) {
        return showCustomAlert('Ошибка', 'Дубликат');
    }
    l.push(n);
    l.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    $('settingNotes').value = l.join(', ');
    renderManagerList(
        'notesManagerList',
        parseList($('settingNotes').value),
        openNoteEditor,
        x => `<div class="rm-info"><div class="rm-title">${x}</div></div><div class="rm-icon" style="font-size:16px;">✎</div>`
    );
    (window as any).checkSettingsDirty();
    vibrate(15);
    $('noteEditorSheet').classList.remove('active');
}

export function deleteNoteFromEditor() {
    if (!tempState.editingNoteOldName) return;
    showCustomConfirm('Удаление', `Удалить?`, 'Удалить', 'Отмена', () => {
        let l = parseList($('settingNotes').value);
        const i = l.indexOf(tempState.editingNoteOldName!);
        if (i !== -1) {
            l.splice(i, 1);
            $('settingNotes').value = l.join(', ');
            renderManagerList(
                'notesManagerList',
                l,
                openNoteEditor,
                x => `<div class="rm-info"><div class="rm-title">${x}</div></div><div class="rm-icon" style="font-size:16px;">✎</div>`
            );
            (window as any).checkSettingsDirty();
        }
        $('noteEditorSheet').classList.remove('active');
    });
}

// Contacts Editor
export function openContactsManagerScreen() {
    vibrate();
    if (!tempState.tempContacts.operator) {
        tempState.tempContacts = JSON.parse(JSON.stringify(state.contacts || { operator: [], expeditor: [] }));
    }
    const r = (t: 'operator' | 'expeditor', c: string) => renderManagerList(
        c,
        tempState.tempContacts[t] || [],
        x => openContactEditor(x, t),
        x => `<div class="rm-info"><div class="rm-title" style="font-weight:700;">${x.name}</div><div style="font-size:12px;color:var(--text-sec);font-family:monospace;margin-top:2px;">${x.phone}</div></div><div class="rm-icon" style="font-size:16px;">✎</div>`
    );
    r('operator', 'contactsOperatorList');
    r('expeditor', 'contactsExpeditorList');
    $('view-contacts-manager').classList.add('active');
}

export function openContactEditor(c: any = null, t: 'operator' | 'expeditor' = 'operator') {
    vibrate();
    tempState.editingContactType = t;
    const lbl = t === 'operator' ? 'Оператор' : 'Экспедитор';
    tempState.editingContactId = c ? c.id : null;
    $('contactNameInput').value = c ? c.name : '';
    $('contactPhoneInput').value = c ? c.phone : '';
    $('btnDeleteContact').style.display = c ? 'flex' : 'none';
    $('contactEditorTitle').textContent = c ? `Редактировать (${lbl})` : `Новый ${lbl}`;
    $('contactEditorSheet').classList.add('active');
}

export function saveContactFromEditor() {
    const n = $('contactNameInput').value.trim();
    const p = $('contactPhoneInput').value.trim();
    if (!n || !p) return showCustomAlert('Ошибка', 'Заполните поля');
    if (!tempState.tempContacts[tempState.editingContactType]) {
        tempState.tempContacts[tempState.editingContactType] = [];
    }
    if (tempState.editingContactId) {
        const i = tempState.tempContacts[tempState.editingContactType].findIndex((x: any) => x.id === tempState.editingContactId);
        if (i !== -1) {
            tempState.tempContacts[tempState.editingContactType][i] = { id: tempState.editingContactId, name: n, phone: p };
        }
    } else {
        tempState.tempContacts[tempState.editingContactType].push({ id: Date.now(), name: n, phone: p });
    }
    openContactsManagerScreen();
    (window as any).checkSettingsDirty();
    vibrate(15);
    $('contactEditorSheet').classList.remove('active');
}

export function deleteContactFromEditor() {
    if (!tempState.editingContactId) return;
    showCustomConfirm('Удаление', 'Удалить?', 'Удалить', 'Отмена', () => {
        if (tempState.tempContacts[tempState.editingContactType]) {
            tempState.tempContacts[tempState.editingContactType] = tempState.tempContacts[tempState.editingContactType].filter((x: any) => x.id !== tempState.editingContactId);
        }
        openContactsManagerScreen();
        (window as any).checkSettingsDirty();
        $('contactEditorSheet').classList.remove('active');
    });
}

// Database Export/Backup Manager
export function openDataManagerScreen() {
    vibrate();
    const el = $('view-data-manager');
    if (el) el.classList.add('active');
}

export function exportData() {
    vibrate();
    const data = {
        draft: state.draft,
        archive: state.archive,
        settings: {
            pointsDB: state.pointsDB,
            refRoutes: state.refRoutes,
            refNotes: state.refNotes,
            routeHints: state.routeHints,
            contacts: state.contacts
        }
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TP_Backup_${new Date().toLocaleDateString()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

export function fullReset() {
    vibrate([50, 100, 50]);
    showCustomConfirm('Сброс', 'Сбросить приложение?', 'СБРОСИТЬ', 'Отмена', () => {
        localStorage.clear();
        location.reload();
    });
}
