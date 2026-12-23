import { apiPost } from './utils.js?v=3.0.3';

const states = new Map();
const snapshots = new Map();
const stack = [];
const modalOf = id => document.getElementById(id);
const visible = modal => getComputedStyle(modal).display !== 'none';
const top = () => stack[stack.length - 1];
const nativeOpen = () => !!document.querySelector('dialog[open]');
const controls = modal => [...modal.querySelectorAll('input,textarea,select')].filter(el =>
    !['button','submit','reset','file'].includes(el.type) &&
    !['song-picker-search','cue-group','cue-template'].includes(el.id));
function snapshot(modal) {
    const values = modal.id === 'editConcertSongsModal' ? [] : controls(modal).map(el =>
        [el.id || el.name, el.type === 'checkbox' || el.type === 'radio' ? el.checked :
            el.multiple ? [...el.selectedOptions].map(o => o.value) : el.value]);
    return JSON.stringify([values, snapshots.get(modal.id)?.()]);
}
export function registerDialogSnapshot(id, read) { snapshots.set(id, read); }
export function resetDialogBaseline(id) {
    const modal = modalOf(id), state = states.get(modal);
    if (state) state.baseline = snapshot(modal);
}
function focusables(modal) {
    return [...modal.querySelectorAll('button,input,textarea,select,a[href],summary,[tabindex]')].filter(el =>
        !el.disabled && el.tabIndex >= 0 && !el.closest('[hidden],[inert]') && el.getClientRects().length);
}
function focusInside(modal) {
    const list = focusables(modal);
    const field = list.find(el => el.matches('input:not([type=hidden]),textarea,select'));
    (field || list[0] || modal).focus({preventScroll:true});
}
let toastTimer;
export function toast(message, error = false) {
    const node = document.getElementById('rider-toast');
    if (!node) return;
    clearTimeout(toastTimer);
    node.textContent = message;
    node.classList.toggle('error', error);
    node.classList.add('visible');
    if (!error) toastTimer = setTimeout(() => node.classList.remove('visible'), 3000);
    else toastTimer = setTimeout(() => node.classList.remove('visible'), 7000);
}
export function closeDialog(id) {
    const modal = modalOf(id), state = states.get(modal);
    if (!modal || !visible(modal)) return true;
    if (modal !== top()) return false;
    if (state?.busy) { toast('Сохранение ещё выполняется.', true); return false; }
    if (state && state.baseline !== snapshot(modal) &&
        !window.confirm('Есть несохранённые изменения. Закрыть окно без сохранения?')) return false;
    $(modal).hide();
    return true;
}
// Existing modules may still open or close dialogs programmatically.
// Only user-initiated cancellation goes through closeDialog.
export function initDialogs() {
    const modals = [...document.querySelectorAll('.modal')];
    let lastPointerTarget = null;
    document.addEventListener('pointerdown', e => {
        lastPointerTarget = e.target.closest('button,a,summary,[tabindex],.setlist-header') || document.activeElement;
    }, true);
    for (const modal of modals) {
        const content = modal.querySelector('.modal-content');
        const heading = content?.querySelector(':scope > h3');
        let close = content?.querySelector(':scope > [class^="close"], :scope > #lyrics-close');
        if (close && close.tagName !== 'BUTTON') {
            const button = document.createElement('button');
            button.className = close.className;
            button.textContent = close.textContent;
            close.replaceWith(button);
            close = button;
        }
        if (close) { close.type = 'button'; close.setAttribute('aria-label','Закрыть'); close.dataset.dialogClose = ''; }
        if (heading) {
            if (!heading.id) heading.id = modal.id + '-heading';
            modal.setAttribute('aria-labelledby', heading.id);
            const header = document.createElement('div');
            header.className = 'dialog-header';
            content.prepend(header);
            header.append(heading);
            if (close) header.append(close);
        }
        modal.setAttribute('role','dialog');
        modal.setAttribute('tabindex','-1');
        modal.setAttribute('aria-hidden','true');
    }
    function sync() {
        let restore = null;
        for (let i = stack.length - 1; i >= 0; i--) {
            const modal = stack[i];
            if (!visible(modal)) {
                if (i === stack.length - 1) restore = states.get(modal)?.opener;
                stack.splice(i,1);
                states.delete(modal);
            }
        }
        let opened = false;
        for (const modal of modals) if (visible(modal) && !states.has(modal)) {
            const active = document.activeElement;
            const opener = active && !modal.contains(active) && active !== document.body ? active : lastPointerTarget;
            states.set(modal,{baseline:snapshot(modal),opener,busy:false});
            stack.push(modal);
            opened = true;
        }
        modals.forEach(modal => {
            const active = modal === top();
            modal.inert = visible(modal) && !active;
            modal.setAttribute('aria-hidden',String(!active));
            if (active) modal.setAttribute('aria-modal','true');
            else modal.removeAttribute('aria-modal');
            modal.style.zIndex = visible(modal) ? String(11000 + stack.indexOf(modal)) : '';
        });
        document.body.classList.toggle('dialog-open',stack.length > 0);
        if (nativeOpen()) return;
        if (opened && top()) {
            if (!top().contains(document.activeElement)) focusInside(top());
        } else if (restore?.isConnected && restore.getClientRects().length && (!top() || top().contains(restore))) {
            restore.focus?.({preventScroll:true});
        } else if (top() && !top().contains(document.activeElement)) focusInside(top());
    }
    // Only observe visibility changes, not the z-index updates made by sync.
    const observer = new MutationObserver(records => {
        if (records.some(r => visible(r.target) !== states.has(r.target))) sync();
    });
    modals.forEach(m => observer.observe(m,{attributes:true,attributeFilter:['style','class']}));
    document.addEventListener('click', e => {
        const modal = e.target.closest('.modal');
        if (!modal) return;
        const cancel = e.target === modal || e.target.closest('[data-dialog-close],.btn-cancel-modal,.close-zone-picker');
        if (cancel || modal !== top() || states.get(modal)?.busy) {
            e.preventDefault(); e.stopImmediatePropagation();
            if (cancel && modal === top()) closeDialog(modal.id);
        }
    }, true);
    document.addEventListener('submit', e => {
        const modal = e.target.closest('.modal');
        if (modal && (modal !== top() || states.get(modal)?.busy)) {
            e.preventDefault(); e.stopImmediatePropagation();
        }
    }, true);
    document.addEventListener('keydown', e => {
        const modal = top();
        if (!modal || nativeOpen()) return;
        if (e.key === 'Escape') {
            e.preventDefault(); e.stopImmediatePropagation(); closeDialog(modal.id);
        } else if (e.key === 'Tab') {
            const list = focusables(modal);
            const first = list[0], last = list[list.length-1];
            if (!first) { e.preventDefault(); modal.focus(); }
            else if (!modal.contains(document.activeElement) || (e.shiftKey && document.activeElement === first) || (!e.shiftKey && document.activeElement === last)) {
                e.preventDefault(); (e.shiftKey ? last : first).focus();
            }
        }
    }, true);
    document.addEventListener('focusin', e => {
        if (top() && !nativeOpen() && !top().contains(e.target)) focusInside(top());
    });
    const viewport = window.visualViewport;
    const resize = () => {
        document.documentElement.style.setProperty('--dialog-height',(viewport?.height || window.innerHeight)+'px');
        document.documentElement.style.setProperty('--dialog-top',(viewport?.offsetTop || 0)+'px');
    };
    viewport?.addEventListener('resize',resize);
    viewport?.addEventListener('scroll',resize);
    window.addEventListener('resize',resize);
    resize();
    sync();
}

export function saveForm(formId, data) {
    const form = modalOf(formId), modal = form.closest('.modal'), state = states.get(modal);
    if (!state || state.busy) return $.Deferred().reject(null,'busy').promise();
    state.busy = true;
    const elements = [...form.querySelectorAll('button,input,select,textarea')];
    const previous = elements.map(el => [el,el.disabled]);
    const submit = form.querySelector('button[type=submit]');
    const label = submit?.textContent;
    elements.forEach(el => { el.disabled = true; });
    if (submit) submit.textContent = 'Сохранение…';
    modal.setAttribute('aria-busy','true');
    const result = $.Deferred();
    const unlock = () => {
        state.busy = false;
        previous.forEach(([el,disabled]) => { el.disabled = disabled; });
        if (submit) submit.textContent = label;
        modal.removeAttribute('aria-busy');
    };
    apiPost(data,true).done(res => {
        unlock();
        if (!res?.success) {
            toast('Сервер не подтвердил сохранение. Данные остались в форме.',true);
            result.reject(null,'applicationerror');
            return;
        }
        resetDialogBaseline(modal.id);
        toast('Изменения сохранены');
        result.resolve(res);
    }).fail((xhr,status,message) => {
        unlock();
        const detail = xhr?.status === 401 || xhr?.status === 403 ?
            'Сессия истекла или доступ отклонён. Скопируйте введённый текст перед повторным входом.' :
            (xhr?.responseJSON?.error || (status === 'applicationerror' ? message : '') || 'Не удалось сохранить. Проверьте соединение.');
        toast(detail + ' Данные остались в форме.',true);
        result.reject(xhr,status,message);
    });
    return result.promise();
}
