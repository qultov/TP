/**
 * Модуль интерфейса (UI, жестов, анимации и диалогов) Помощник ТП
 */

import { state, tempState } from './state';

export const $: any = (id: string) => document.getElementById(id);
export const $$: any = (sel: string) => document.querySelectorAll(sel);

export const vibrate = (p: number | number[] = 10) => {
    if (navigator.vibrate) navigator.vibrate(p);
};

export const formatAddressLandmark = (addr?: string, lndm?: string): string => {
    if (addr && lndm) return `${addr} (${lndm})`;
    if (addr) return `${addr}`;
    if (lndm) return `${lndm}`;
    return '';
};

export const formatAmount = (s: string): string => {
    return s ? s.split('/').map(v => v.trim().replace(/\s+/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, ' ')).filter(Boolean).join(' / ') : '';
};

export const renderCardHtml = (i: any): string => {
    const alStr = formatAddressLandmark(i.address, i.landmark);
    const alHtml = alStr ? `<div style="margin-top: 8px;"><span class="u-badge badge-location">🎯 ${alStr}</span></div>` : '';
    return `<div class="card-top"><div class="card-title">📄 ${i.name}</div><span class="u-badge badge-amount ${i.amounts ? '' : 'empty'}">${i.amounts ? formatAmount(i.amounts) : 'HN'}</span></div><div class="card-tags"><span class="u-badge badge-route">🗺 ${i.route}</span>${i.isTransit ? `<span class="u-badge badge-transit">⇄ Склад / Офис</span>` : ''}</div>${(i.isDiff && i.factAddr) ? `<div style="margin-top: 8px;"><span class="u-badge badge-address">📍 ${i.factAddr}</span></div>` : ''}${alHtml}${i.note ? `<div style="margin-top: 8px;"><span class="u-badge badge-note">ℹ️ ${i.note}</span></div>` : ''}`;
};

export function showToast(txt: string) {
    const t = document.createElement('div');
    t.className = 'toast-notification';
    t.innerHTML = txt;
    document.body.appendChild(t);
    setTimeout(() => {
        t.style.opacity = '0';
        setTimeout(() => t.remove(), 300);
    }, 2500);
}

export const closeSheet = (e: any, id: string) => {
    if (e && !e.target.classList.contains('bs-overlay')) return;
    const el = $(id);
    if (el) {
        el.classList.remove('active');
        const p = el.querySelector('.bs-panel');
        const c = el.querySelector('.bs-content');
        if (p) p.style.transform = '';
        if (c) c.classList.remove('no-scroll');
    }
    if (document.activeElement as any) (document.activeElement as any).blur();
};

export const showCustomModal = (t: string, txt: string, btns: any[]) => {
    vibrate(30);
    $('cmTitle').textContent = t;
    $('cmText').innerHTML = txt;
    $('cmInput').style.display = 'none';
    const bC = $('cmButtons');
    bC.innerHTML = '';
    btns.forEach(b => {
        const el = document.createElement('button');
        el.className = `cm-btn ${b.cls}`;
        el.textContent = b.txt;
        el.onclick = () => {
            if (b.action && b.action() === false) return;
            vibrate(10);
            closeCustomModal();
        };
        bC.appendChild(el);
    });
    $('customModal').classList.add('active');
};

export const closeCustomModal = () => $('customModal').classList.remove('active');

export const showCustomAlert = (t: string, tx: string) => {
    showCustomModal(t, tx, [{ txt: 'ОК', cls: 'cm-confirm' }]);
};

export const showCustomConfirm = (t: string, tx: string, okLabel: string, cancelLabel: string, onOk: () => any, onCancel?: () => any) => {
    vibrate([30, 50, 30]);
    showCustomModal(t, tx, [
        { txt: cancelLabel, cls: 'cm-cancel', action: onCancel },
        { txt: okLabel, cls: 'cm-confirm', action: onOk }
    ]);
};

export const toggleMode = (btnId: string, blockId: string | null, forceVal: boolean | undefined, activeClass: string): boolean => {
    vibrate(10);
    const btn = $(btnId);
    const isActive = typeof forceVal === 'boolean' ? forceVal : !btn.classList.contains(activeClass);
    btn.classList.toggle(activeClass, isActive);
    if (blockId) $(blockId).classList.toggle('active', isActive);
    return isActive;
};

export const toggleAddressMode = (forceVal?: boolean) => {
    if (toggleMode('btnToggleDiff', 'diffAddressBlock', forceVal, 'active-diff') && !$('factAddressInput').value) {
        setTimeout(() => $('factAddressInput').focus(), 100);
    }
};

export const toggleTransitMode = (forceVal?: boolean) => {
    toggleMode('btnToggleTransit', null, forceVal, 'active-transit');
};

export const toggleLocationMode = (forceVal?: boolean) => {
    vibrate(10);
    const btn = $('btnToggleLocation');
    const isActive = typeof forceVal === 'boolean' ? forceVal : !btn.classList.contains('active-location');
    btn.classList.toggle('active-location', isActive);
    $('locationBlock').classList.toggle('active', isActive);
    if (isActive && !$('exactAddressInput').value) {
        setTimeout(() => $('exactAddressInput').focus(), 100);
    }
};

export function setupKeyboardBehavior() {
    const vp = window.visualViewport;
    let ih = window.innerHeight;
    window.addEventListener('resize', () => {
        if (!document.body.classList.contains('keyboard-open') && window.innerHeight > ih) {
            ih = window.innerHeight;
        }
    });

    const check = () => vp ? vp.height < (ih * 0.8) : false;
    const center = () => {
        const el: any = document.activeElement;
        if (el?.tagName === 'INPUT' || el?.tagName === 'TEXTAREA') {
            setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100);
        }
    };

    if (vp) {
        vp.addEventListener('resize', () => {
            const open = check();
            document.body.classList.toggle('keyboard-open', open);
            if (open) center();
        });
        vp.addEventListener('scroll', () => {
            document.body.classList.toggle('keyboard-open', check());
        });
    }

    for (const i of $$('input, textarea') as any) {
        i.addEventListener('focus', () => {
            setTimeout(() => {
                if (check() || window.innerHeight < ih * 0.8) {
                    document.body.classList.add('keyboard-open');
                    center();
                }
            }, 300);
        });
        i.addEventListener('blur', () => {
            setTimeout(() => {
                if (!check()) document.body.classList.remove('keyboard-open');
            }, 100);
        });
    }
}

export function setupBottomSheetSwipe() {
    for (const p of $$('.bs-panel') as any) {
        let sy = 0;
        let drag = false;
        let scroll = false;
        const c = p.querySelector('.bs-content');

        p.addEventListener('touchstart', (e: any) => {
            sy = e.touches[0].clientY;
            drag = !!(e.target.closest('.bs-header') || e.target.closest('.bs-static-top'));
            if (drag) p.style.transition = 'none';
        }, { passive: false });

        p.addEventListener('touchmove', (e: any) => {
            const y = e.touches[0].clientY;
            const d = y - sy;
            const st = (p.querySelector('.bs-scroll-part') || c)?.scrollTop || 0;

            if (drag) {
                e.preventDefault();
                p.style.transform = `translateY(${d > 0 ? d : 0}px)`;
                return;
            }
            if (scroll) return;
            if (d > 0 && st <= 0) {
                drag = true;
                scroll = false;
                p.style.transition = 'none';
                e.preventDefault();
            } else {
                scroll = true;
                drag = false;
            }
        }, { passive: false });

        p.addEventListener('touchend', (e: any) => {
            p.style.transition = 'transform 0.3s cubic-bezier(0.2, 0.9, 0.3, 1)';
            p.style.transform = '';
            if (drag && (e.changedTouches[0].clientY - sy) > 120) {
                const o = p.closest('.bs-overlay');
                if (o) {
                    o.classList.remove('active');
                    if (c) c.classList.remove('no-scroll');
                    (document.activeElement as any)?.blur();
                }
            }
            drag = false;
            scroll = false;
        });
    }
}

// DRAG AND DROP IMPLEMENTATION
export function setupDragItem(el: HTMLElement, item: any, idx: number, onComplete: () => void, onLongPress: (id: number, index: number, record: any) => void) {
    const handleTouchStart = (e: any) => {
        if (e.button === 2 || (e.touches && e.touches.length > 1)) return;
        tempState.isDrag = false;
        tempState.dragSrcEl = el;
        tempState.startX = e.touches ? e.touches[0].clientX : e.clientX;
        tempState.startY = e.touches ? e.touches[0].clientY : e.clientY;
        clearTimeout(tempState.dragTimer);

        tempState.dragTimer = setTimeout(() => {
            tempState.isDrag = true;
            vibrate(50);
            document.body.classList.add('dragging-active');
            const track = $('swipeTrack');
            if (track) track.style.overflowX = 'hidden';

            const r = el.getBoundingClientRect();
            tempState.dragClone = el.cloneNode(true) as HTMLElement;
            tempState.dragClone.classList.add('card-clone');
            tempState.dragClone.style.width = r.width + 'px';
            tempState.dragClone.style.height = r.height + 'px';
            tempState.dragClone.style.top = r.top + 'px';
            tempState.dragClone.style.left = r.left + 'px';
            document.body.appendChild(tempState.dragClone);
            el.classList.add('is-dragging-placeholder');
        }, 400);
    };

    const handleTouchMove = (e: any) => {
        if (!tempState.dragSrcEl) return;
        const y = e.touches ? e.touches[0].clientY : e.clientY;
        const x = e.touches ? e.touches[0].clientX : e.clientX;
        tempState.lastTouchY = y;

        if (!tempState.isDrag) {
            if (Math.abs(y - tempState.startY) > 10 || Math.abs(x - tempState.startX) > 10) {
                clearTimeout(tempState.dragTimer);
                tempState.dragSrcEl = null;
            }
            return;
        }

        if (e.cancelable) e.preventDefault();

        if (tempState.dragClone) {
            tempState.dragClone.style.top = `${y - tempState.dragClone.offsetHeight / 2}px`;
            tempState.dragClone.style.left = `${x - tempState.dragClone.offsetWidth / 2}px`;
            tempState.dragClone.style.display = 'none';

            const below = document.elementFromPoint(x, y);
            tempState.dragClone.style.display = 'block';

            const card = below?.closest('.card') as HTMLElement;
            if (card && card !== tempState.dragSrcEl && card.parentNode === tempState.dragSrcEl.parentNode) {
                const r = card.getBoundingClientRect();
                const off = y - r.top - r.height / 2;
                const p = card.parentNode as HTMLElement;

                if (off < 0 && tempState.dragSrcEl.nextElementSibling !== card) {
                    p.insertBefore(tempState.dragSrcEl, card);
                    vibrate(20);
                } else if (off >= 0 && tempState.dragSrcEl.previousElementSibling !== card) {
                    p.insertBefore(tempState.dragSrcEl, card.nextSibling);
                    vibrate(20);
                }
            }
        }

        const h = window.innerHeight;
        tempState.scrollSpeed = y < 160 ? -(25 * Math.min(1, (160 - y) / 60)) : (y > (h - 160) ? 25 * Math.min(1, (y - (h - 160)) / 60) : 0);
        if (tempState.scrollSpeed !== 0 && !tempState.scrollInterval) {
            autoScroll();
        }
    };

    const handleTouchEnd = () => {
        clearTimeout(tempState.dragTimer);
        const track = $('swipeTrack');
        if (track) track.style.overflowX = '';

        if (tempState.isDrag) {
            tempState.scrollSpeed = 0;
            cancelAnimationFrame(tempState.scrollInterval);
            tempState.scrollInterval = null;
            document.body.classList.remove('dragging-active');
            if (tempState.dragSrcEl) tempState.dragSrcEl.classList.remove('is-dragging-placeholder');
            if (tempState.dragClone) tempState.dragClone.remove();
            tempState.dragClone = null;

            const list = $('draftList');
            if (list) {
                const ids = Array.from(list.children).map((c: any) => parseInt(c.dataset.id)).filter(id => !isNaN(id));
                if (ids.length) {
                    state.draft = ids.map(id => state.draft.find(x => x.id === id)).filter(Boolean) as any;
                    onComplete();
                }
            }
        } else if (tempState.dragSrcEl) {
            const id = parseInt(tempState.dragSrcEl.dataset.id || '');
            if (id) {
                onLongPress(id, idx, item);
            }
        }
        tempState.dragSrcEl = null;
        tempState.isDrag = false;
    };

    function autoScroll() {
        if (!tempState.isDrag || tempState.scrollSpeed === 0) {
            tempState.scrollSpeed = 0;
            cancelAnimationFrame(tempState.scrollInterval);
            tempState.scrollInterval = null;
            return;
        }
        const l = $('tab-list');
        if (l) l.scrollTop += tempState.scrollSpeed;
        tempState.scrollInterval = requestAnimationFrame(autoScroll);
    }

    el.addEventListener('touchstart', handleTouchStart, { passive: false });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd);
    el.addEventListener('touchcancel', handleTouchEnd);
    el.addEventListener('mousedown', handleTouchStart);
    el.addEventListener('mousemove', handleTouchMove);
    el.addEventListener('mouseup', handleTouchEnd);
}

export function initSmartScroll(contentId: string) {
    const content = $(contentId);
    if (!content) return;
    const wrapper = document.createElement('div');
    wrapper.style.cssText = 'position: relative; flex: 1; display: flex; flex-direction: column; overflow: hidden; min-height: 0; width: 100%; height: 100%;';
    content.parentNode.insertBefore(wrapper, content);
    content.classList.add('hide-native-scroll');
    wrapper.appendChild(content);

    const track = document.createElement('div');
    track.className = 'custom-scroll-track';
    const thumb = document.createElement('div');
    thumb.className = 'custom-scroll-thumb';
    track.appendChild(thumb);
    wrapper.appendChild(track);

    let isDragging = false;
    let startY = 0;
    let startThumbTop = 0;

    const updateScroll = () => {
        const maxScroll = content.scrollHeight - content.clientHeight;
        if (maxScroll <= 0) {
            track.style.display = 'none';
            return;
        }
        track.style.display = 'block';
        
        let trackHeight = track.clientHeight;
        if (trackHeight <= 0) {
            trackHeight = wrapper.clientHeight - 8;
        }
        if (trackHeight <= 0) {
            trackHeight = content.clientHeight - 8;
        }
        if (trackHeight <= 0) {
            trackHeight = 300;
        }

        const thumbHeight = Math.max(40, Math.min(trackHeight, Math.round((content.clientHeight / content.scrollHeight) * trackHeight)));
        thumb.style.height = `${thumbHeight}px`;
        const maxThumbTop = trackHeight - thumbHeight;
        const scrollRatio = maxScroll > 0 ? content.scrollTop / maxScroll : 0;
        thumb.style.transform = `translateY(${Math.max(0, scrollRatio * maxThumbTop)}px)`;
    };

    content.addEventListener('scroll', updateScroll);
    window.addEventListener('resize', updateScroll);
    new MutationObserver(updateScroll).observe(content, { childList: true, characterData: true, subtree: true });

    if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(() => {
            requestAnimationFrame(updateScroll);
        });
        ro.observe(content);
        if (wrapper) ro.observe(wrapper);
    }

    thumb.addEventListener('touchstart', (e: any) => {
        isDragging = true;
        startY = e.touches[0].clientY;
        const transform = thumb.style.transform;
        startThumbTop = transform ? parseFloat(transform.replace(/[^\d.-]/g, '')) : 0;
        thumb.classList.add('active');
        document.body.style.userSelect = 'none';
    }, { passive: false });

    document.addEventListener('touchmove', (e: any) => {
        if (!isDragging) return;
        e.preventDefault();
        const deltaY = e.touches[0].clientY - startY;
        const trackHeight = track.clientHeight;
        const thumbHeight = parseFloat(thumb.style.height);
        const maxThumbTop = trackHeight - thumbHeight;
        const maxScroll = content.scrollHeight - content.clientHeight;
        let newThumbTop = startThumbTop + deltaY;
        newThumbTop = Math.max(0, Math.min(newThumbTop, maxThumbTop));
        content.scrollTop = (newThumbTop / maxThumbTop) * maxScroll;
    }, { passive: false });

    document.addEventListener('touchend', () => {
        if (isDragging) {
            isDragging = false;
            thumb.classList.remove('active');
            document.body.style.userSelect = '';
        }
    });

    requestAnimationFrame(updateScroll);
}

export async function installPWA() {
    if (!tempState.deferredPrompt) return;
    tempState.deferredPrompt.prompt();
    const outcome = (await tempState.deferredPrompt.userChoice).outcome;
    if (outcome === 'accepted') {
        if ($('installAppBtn')) $('installAppBtn').style.display = 'none';
    }
    tempState.deferredPrompt = null;
}

window.addEventListener('beforeinstallprompt', (e: any) => {
    e.preventDefault();
    tempState.deferredPrompt = e;
    if ($('installAppBtn')) $('installAppBtn').style.display = 'block';
});

export function openGenericRouteSheet(title: string, currentVal: string, onSelect: (r: string) => void): HTMLElement {
    vibrate();
    const sheet = $('bottomSheet');
    $('bsHeader').textContent = title;
    
    const ct = $('bsContent');
    ct.innerHTML = '';
    
    state.refRoutes.forEach(r => {
        const b = document.createElement('button');
        b.className = 'bs-item route-split-item';
        if (r === currentVal) {
            b.classList.add('selected');
        }
        
        const rawHint = state.routeHints[r];
        const hasHint = rawHint && rawHint.trim().length > 0;
        const hint = hasHint ? rawHint : 'Нет описания районов';
        const hintStyle = hasHint 
            ? 'font-size: 12px; font-weight: 500; color: rgba(255, 255, 255, 0.85);' 
            : 'font-size: 11px; font-style: italic; font-weight: 400; color: rgba(255, 255, 255, 0.4);';
        
        b.innerHTML = `
            <div class="rsi-left" style="font-size: 16px; font-weight: 800; color: #ffffff; letter-spacing: -0.3px; min-width: 70px;">${r}</div>
            <div class="rsi-divider"></div>
            <div class="rsi-right" style="text-align: left; display: flex; flex-direction: column; align-items: flex-start; justify-content: center; width: 100%; padding: 10px 14px; min-width: 0;">
                <span style="${hintStyle} line-height: 1.35; white-space: normal; word-break: break-word; text-align: left;">${hint}</span>
            </div>
        `;
        
        b.onclick = () => {
            vibrate(10);
            onSelect(r);
            sheet.classList.remove('active');
            ct.classList.remove('no-scroll');
        };
        ct.appendChild(b);
    });
    
    sheet.classList.add('active');
    return sheet;
}
