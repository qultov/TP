/**
 * Модуль генерации отчетов и отправки в WhatsApp Помощник ТП
 */

import { state, saveData } from './state';
import { $, $$, vibrate, showCustomAlert, showCustomConfirm, formatAddressLandmark } from './ui';

export function generateOperatorText(items: any[]): string {
    const formatAmount = (s: string) => s ? s.split('/').map(v => v.trim().replace(/\s+/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, ' ')).filter(Boolean).join(' / ') : '';
    return items.map(i => `${i.name} | ${i.amounts ? `${formatAmount(i.amounts)} | ` : ''}${i.route}`).join('\n\n');
}

export function copyReportText(text: string) {
    if (!text) return;
    const s = () => {
        vibrate([30, 50, 30]);
        showCustomAlert('Готово', 'Скопировано в буфер!');
    };
    if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(text).then(s).catch(console.error);
    } else {
        const t = document.createElement("textarea");
        t.value = text;
        document.body.appendChild(t);
        t.select();
        document.execCommand('copy');
        document.body.removeChild(t);
        s();
    }
}

export function renderReports() {
    const triggerScrollbars = () => {
        const fire = () => {
            if ($('reportOperator')) $('reportOperator').dispatchEvent(new Event('scroll'));
            if ($('reportExpeditor')) $('reportExpeditor').dispatchEvent(new Event('scroll'));
        };
        requestAnimationFrame(fire);
        setTimeout(fire, 50);
        setTimeout(fire, 200);
    };
    if (!state.draft || !state.draft.length) {
        $('reportOperator').textContent = '(Пусто)';
        $('reportExpeditor').textContent = '(Пусто)';
        triggerScrollbars();
        return;
    }
    try {
        $('reportOperator').textContent = generateOperatorText(state.draft);

        const formatAmount = (s: string) => s ? s.split('/').map(v => v.trim().replace(/\s+/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, ' ')).filter(Boolean).join(' / ') : '';
        const groups: Record<string, any[]> = {};
        const unk = "Неизвестный маршрут";
        for (let i = 0; i < state.draft.length; i++) {
            const item = state.draft[i];
            const r = item.route || unk;
            if (!groups[r]) groups[r] = [];
            groups[r].push(item);
        }
        const routeOrder = new Map(state.refRoutes.map((r, idx) => [r, idx]));
        const sortedKeys = Object.keys(groups).sort((a, b) => {
            if (a === unk) return 1;
            if (b === unk) return -1;
            const iA = routeOrder.has(a) ? routeOrder.get(a) : -1;
            const iB = routeOrder.has(b) ? routeOrder.get(b) : -1;
            if (iA === -1 && iB === -1) return a.localeCompare(b);
            if (iA === -1) return 1;
            if (iB === -1) return -1;
            return iA - iB;
        });
        const expeditorBlocks = sortedKeys.map(r => {
            const header = `=== ${r} ===`;
            const itemsInGroup = groups[r].map(i => {
                let block = `📄 ${i.name}${(i.isDiff && i.factAddr) ? ` ➜ 📍 ${i.factAddr}` : ''}`;
                const lines = [`🗺 ${i.route || '?'}${i.isTransit ? ' [Склад/Офис]' : ''}`];
                if (i.amounts) lines.push(`💰 ${formatAmount(i.amounts)}`);
                const alStr = formatAddressLandmark(i.address, i.landmark);
                if (alStr) lines.push(`🎯 ${alStr}`);
                if (i.note) lines.push(`ℹ️ ${i.note}`);

                return block + lines.map((txt, idx) => `\n ${idx === lines.length - 1 ? '╚═' : '╠═'}${txt}`).join('');
            });
            return `${header}\n\n${itemsInGroup.join('\n\n')}`;
        });
        $('reportExpeditor').textContent = expeditorBlocks.join('\n\n\n');
        triggerScrollbars();
    } catch (e: any) {
        $('reportExpeditor').textContent = "Ошибка: " + e.message;
        triggerScrollbars();
    }
}

export function handleSendReport(t: 'operator' | 'expeditor') {
    const c = state.contacts[t] || [];
    if (!c.length) return showCustomAlert('Нет контактов', `Добавьте номера в настройках.`);

    if (t === 'expeditor') {
        const txt = $('reportExpeditor').textContent;
        if (!txt || txt === '(Пусто)') return showCustomAlert('Пусто', 'Нет данных');
        executeSend(txt, c);
    } else if (t === 'operator') {
        if (!state.draft || !state.draft.length) return showCustomAlert('Пусто', 'Нет заявок');

        const hasSent = state.draft.some(i => i.isSentOp);
        if (!hasSent) {
            processOperatorSend(state.draft, c);
        } else {
            openOperatorSendSheet(c);
        }
    }
}

export function processOperatorSend(itemsToSend: any[], contacts: any[]) {
    if (!itemsToSend.length) return showCustomAlert('Пусто', 'Не выбрано ни одной заявки');
    const txt = generateOperatorText(itemsToSend);

    let changed = false;
    itemsToSend.forEach(item => {
        const draftItem = state.draft.find(d => d.id === item.id);
        if (draftItem && !draftItem.isSentOp) {
            draftItem.isSentOp = true;
            changed = true;
        }
    });

    if (changed) {
        saveData();
        (window as any).renderDraft();
    }

    executeSend(txt, contacts);
}

export function executeSend(txt: string, contacts: any[]) {
    if (contacts.length === 1) {
        sendToWhatsapp(contacts[0].phone, txt);
    } else {
        const ct = $('bsContent');
        $('bsHeader').textContent = 'Выберите получателя';
        ct.innerHTML = '';
        contacts.forEach(i => {
            const b = document.createElement('button');
            b.className = 'bs-item';
            b.innerHTML = `<span>${i.name}</span> <span style="font-size:12px;color:#888;">${i.phone}</span>`;
            b.onclick = () => {
                vibrate(15);
                sendToWhatsapp(i.phone, txt);
                $('bottomSheet').classList.remove('active');
                $('bsContent').classList.remove('no-scroll');
            };
            ct.appendChild(b);
        });
        $('bottomSheet').classList.add('active');
        vibrate();
    }
}

export function sendToWhatsapp(p: string, t: string) {
    let n = p.replace(/\D/g, '');
    if (n.length === 11 && n.startsWith('8')) n = '7' + n.slice(1);
    if (n.length === 10) n = '7' + n;
    window.open(`https://wa.me/${n}?text=${encodeURIComponent(t)}`, '_blank');
}

export function openOperatorSendSheet(contacts: any[]) {
    vibrate();
    const sheet = $('bottomSheet');
    $('bsHeader').textContent = 'Отправка оператору';

    const html = `
        <div class="bs-flex-wrapper" style="height: 75vh;">
            <div class="bs-static-top" style="display:flex; justify-content:space-between; align-items:center; padding-bottom:10px;">
                <span style="font-size:14px; color:var(--text-sec); font-weight:600;">Выберите заявки:</span>
                <button class="btn-copy" id="btnToggleAllOp" style="background:var(--bg-surface-2); color:#fff; padding:8px 12px; font-size:12px;">Снять все</button>
            </div>
            <div class="bs-scroll-part" id="opSendList" style="padding-top: 8px;"></div>
            <div class="bs-static-bottom">
                <button class="btn-common btn-whatsapp" id="btnConfirmOpSend" style="margin-bottom:0;">Сформировать и отправить</button>
            </div>
        </div>
    `;
    $('bsContent').innerHTML = html;
    $('bsContent').classList.add('no-scroll');

    const listContainer = $('opSendList');

    state.draft.forEach(item => {
        const isChecked = !item.isSentOp;

        // Создаем кликабельный label
        const label = document.createElement('label');
        label.className = 'checkbox-label';

        // Сам чекбокс (скрытый)
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.className = 'op-send-cb';
        cb.dataset.id = String(item.id);
        cb.checked = isChecked;

        // Квадрат, который будет стилизован
        const squareBox = document.createElement('div');
        squareBox.className = 'square-box';

        cb.addEventListener('change', () => {
            vibrate(5);
            updateToggleBtnText();
        });

        const formatAmount = (s: string) => s ? s.split('/').map(v => v.trim().replace(/\s+/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, ' ')).filter(Boolean).join(' / ') : '';
        const amnt = formatAmount(item.amounts);

        const textDiv = document.createElement('div');
        textDiv.style.cssText = "flex:1; min-width:0; display:flex; flex-direction:column; gap:4px; text-align:left;";
        textDiv.innerHTML = `
            <div style="font-size:15px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:#fff; font-weight: 600;">${item.name}</div>
            <div style="font-size:12px; color:var(--text-sec); display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
                <span style="color:var(--primary-text)">${item.route}</span>
                ${amnt ? `<span style="opacity:0.5">|</span><span style="color:var(--accent)">${amnt}</span>` : ''}
                ${item.isSentOp ? `<span style="opacity:0.5">|</span><span style="color:#10b981; font-weight:600;">✅ Отпр.</span>` : ''}
            </div>
        `;

        label.appendChild(cb);
        label.appendChild(squareBox);
        label.appendChild(textDiv);
        listContainer.appendChild(label);
    });

    function updateToggleBtnText() {
        const allCb = document.querySelectorAll('.op-send-cb');
        const checkedCb = document.querySelectorAll('.op-send-cb:checked');
        const btn = $('btnToggleAllOp');
        if (!btn) return;
        if (checkedCb.length === allCb.length) btn.textContent = 'Снять все';
        else btn.textContent = 'Выбрать все';
    }

    $('btnToggleAllOp').onclick = () => {
        vibrate(10);
        const allCb = document.querySelectorAll('.op-send-cb');
        const checkedCb = document.querySelectorAll('.op-send-cb:checked');
        const newState = checkedCb.length !== allCb.length;
        allCb.forEach((cb: any) => {
            cb.checked = newState;
            cb.dispatchEvent(new Event('change'));
        });
    };

    updateToggleBtnText();

    $('btnConfirmOpSend').onclick = () => {
        vibrate(20);
        const checkedIds = Array.from(document.querySelectorAll('.op-send-cb:checked')).map((cb: any) => Number(cb.dataset.id));
        if (checkedIds.length === 0) return showCustomAlert('Ошибка', 'Выберите хотя бы одну заявку');

        const itemsToSend = state.draft.filter(i => checkedIds.includes(i.id));

        $('bottomSheet').classList.remove('active');
        $('bsContent').classList.remove('no-scroll');

        setTimeout(() => {
            processOperatorSend(itemsToSend, contacts);
        }, 300);
    };

    sheet.classList.add('active');
}
