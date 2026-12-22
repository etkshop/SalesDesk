import { apiPost } from './utils.js?v=3.0.3';
const groups = {
    'Быстрые': ['Перед', 'После', 'В начале', 'В конце', 'Вместо', 'Без', 'Вступление', 'Куплет', 'Припев', 'Пауза', 'Стоп', 'Сбивка', '1 такт', '4 такта', '×2', '—'],
    'Структура': ['Отсчёт', 'Вступление', 'Куплет', 'Предприпев', 'Припев', 'Постприпев', 'Проигрыш', 'Бридж', 'Соло', 'Интерлюдия', 'Кода', 'Финал'],
    'Акценты': ['Пауза', 'Стоп', 'Брейк', 'Сбивка', 'Акцент', 'Унисон', 'Обрыв', 'Фермата', 'Без отсчёта', 'Затакт', 'Синкопа'],
    'Динамика': ['Тише', 'Громче', 'Нарастание', 'Затухание', 'Плотнее', 'Легче', 'Половинный темп', 'Двойной темп', 'Ускорение', 'Замедление', 'Свободный темп'],
    'Такты': ['½ такта', '1 такт', '2 такта', '4 такта', '8 тактов', '16 тактов', '×2', '×3', '×4', '1 доля', '2 доли', 'На раз', 'На четыре'],
    'Сигналы': ['По сигналу', 'По вокалу', 'По барабанам', 'По гитаре', 'Только вокал', 'Только бас', 'Только гитара', 'Только барабаны', 'Все вместе', 'Вступаем', 'Не играем'],
    'Переходы': ['Без паузы', 'Переход', 'Модуляция', 'Повтор до сигнала', 'Держим аккорд', 'Резкая концовка', 'Затухание', 'Последний акцент', 'Переход в следующую песню']
};
const templates = { 'Особые моменты': 'Вступление:\nПаузы:\nПереходы:\nФинал:', 'Стандартная песня': 'Вступление\nКуплет 1\nПрипев\nКуплет 2\nПрипев\nБридж\nПрипев\nФинал', 'Ритмические заметки': 'Отсчёт:\nОсновной ритм:\nСбивки:\nАкценты:\nКонцовка:', 'Связка песен': 'Начинаем:\nПоследний аккорд:\nСигнал перехода:\nСледующая песня:' };
export function cueText(song) { var _a; return String((_a = song.cue) !== null && _a !== void 0 ? _a : ''); }
export function cueKind(line) {
    if (/стоп|обрыв|резк\S* концов|не играем/iu.test(line))
        return 'stop';
    if (/пауз|брейк|фермат/iu.test(line))
        return 'pause';
    if (/сбив|акцент|унисон|затакт|синкоп|fill/iu.test(line))
        return 'accent';
    if (/по сигнал|по вокал|по барабан|по гитар|только |все вместе|вступаем/iu.test(line))
        return 'signal';
    if (/тише|громче|тихо|громко|нарастан|затухан|ускорен|замедлен|темп|модуляц|переход|крещендо|диминуэндо/iu.test(line))
        return 'dynamic';
    return 'normal';
}
export function renderCue(text, important = false) { const box = $('<span>').addClass('cue-lines'); let count = 0; String(text).split(/\r?\n/).forEach(line => { if (!line.trim())
    return; const kind = cueKind(line); if (important && kind === 'normal')
    return; box.append($('<span>').addClass('cue-line cue-' + kind).text(line)); count++; }); if (!count)
    box.append($('<span>').addClass('cue-line cue-normal').text(important ? 'Нет выделенных указаний' : 'Шпаргалка пока пуста')); return box; }
export function renderCuePanel(text, important, onChange, large = false) { const panel = $('<div>').addClass('cue-panel').toggleClass('large', large); const tabs = $('<div>').addClass('cue-tabs'); [['Вся структура', false], ['Только важное', true]].forEach(([label, value]) => tabs.append($('<button type="button">').text(label).attr('aria-pressed', String(value === important)).on('click', () => onChange(value)))); return panel.append(tabs, renderCue(text, important)); }
let target = null, busy = false, undo = [], selection = [0, 0];
const field = () => document.getElementById('cue-text');
function remember() { const f = field(); selection = [f.selectionStart, f.selectionEnd]; }
function insert(text, word = false) { const f = field(); const [a, b] = selection; let value = text; if (word && a > 0 && !/\s$/.test(f.value.slice(0, a)))
    value = ' ' + value; if (word)
    value += ' '; undo.push({ value: f.value, a, b }); f.setRangeText(value, a, b, 'end'); remember(); $('#cue-undo').prop('disabled', false); f.focus(); }
function showPreview(active) { $('#cue-editor').prop('hidden', active); $('#cue-preview-box').prop('hidden', !active); $('#cue-edit').attr('aria-pressed', String(!active)); $('#cue-preview').attr('aria-pressed', String(active)); if (active) {
    const draw = important => $('#cue-preview-box').empty().append(renderCuePanel(field().value, important, draw, true));
    draw(false);
} }
export function openCue(song, repaint) { if (busy)
    return; target = { song, repaint }; undo = []; $('#cue-undo').prop('disabled', true); $('#cue-song').text(song.name); $('#cue-meta').text([song.author, song.key, song.bpm ? `${song.bpm} BPM` : ''].filter(Boolean).join(' · ')); field().value = cueText(song); selection = [field().value.length, field().value.length]; field().setSelectionRange(...selection); $('#cueModal').css('display', 'flex'); showPreview(false); $('#cue-group').val('Быстрые').trigger('change'); }
export function initCue() {
    Object.keys(groups).forEach(g => $('#cue-group').append($('<option>').val(g).text(g)));
    Object.keys(templates).forEach(g => $('#cue-template').append($('<option>').val(g).text(g)));
    $('#cue-text').on('input select click keyup blur', remember);
    $('#cue-group').on('change', function () { const box = $('#cue-tags').empty(); groups[this.value].forEach(t => box.append($('<button type="button">').addClass('cue-tag cue-' + cueKind(t)).text(t).on('pointerdown', e => e.preventDefault()).on('click', () => insert(t, true)))); });
    $('#cue-newline').on('pointerdown', e => e.preventDefault()).on('click', () => insert('\n'));
    $('#cue-undo').on('click', () => { const old = undo.pop(); if (!old)
        return; field().value = old.value; field().setSelectionRange(old.a, old.b); remember(); field().focus(); $('#cue-undo').prop('disabled', !undo.length); });
    $('#cue-template').on('change', function () { const t = templates[this.value]; this.value = ''; if (t)
        insert((selection[0] > 0 ? '\n' : '') + t + '\n'); });
    $('#cue-edit').on('click', () => showPreview(false));
    $('#cue-preview').on('click', () => showPreview(true));
    $('#cue-form').on('submit', function (e) { e.preventDefault(); if (busy || !target)
        return; const { song, repaint } = target; const cue = field().value; const btn = $(this).find('[type=submit]'); busy = true; btn.prop('disabled', true); apiPost({ action: 'edit_cue', id: song.id, cue }).done(res => { if (!res.success) {
        alert(res.error || 'Не удалось сохранить шпаргалку');
        return;
    } song.cue = cue; repaint(); $('#cueModal').hide(); }).always(() => { busy = false; btn.prop('disabled', false); }); });
}
