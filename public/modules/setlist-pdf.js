import { labelIcon } from './icons.js?v=3.0.13';
import { apiPost } from './utils.js?v=3.0.3';

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const SCALE = 3;
const MARGIN = 42;
const FONT = 'Arial, sans-serif';
const LINE_HEIGHT = 21;
const ROW_GAP = 5;
const encoder = new TextEncoder();

// A real PDF with high-resolution page images. System fonts render Cyrillic and
// other characters without a font download, external service or server dependency.
function imagePdf(pages) {
    const parts = [];
    const offsets = [0];
    let position = 0;
    const write = data => {
        const bytes = typeof data === 'string' ? encoder.encode(data) : data;
        parts.push(bytes);
        position += bytes.byteLength;
    };
    const object = (id, body, stream) => {
        offsets[id] = position;
        write(`${id} 0 obj\n${body}`);
        if (stream) {
            write('\nstream\n');
            write(stream);
            write('\nendstream');
        }
        write('\nendobj\n');
    };
    write('%PDF-1.4\n');
    write(new Uint8Array([37, 226, 227, 207, 211, 10]));
    object(1, '<< /Type /Catalog /Pages 2 0 R >>');
    const kids = pages.map((_, i) => `${3 + 3 * i} 0 R`).join(' ');
    object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${kids}] >>`);
    pages.forEach((page, i) => {
        const id = 3 + 3 * i;
        const content = encoder.encode(`q\n${PAGE_WIDTH} 0 0 ${PAGE_HEIGHT} 0 0 cm\n/Im0 Do\nQ\n`);
        object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /XObject << /Im0 ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R >>`);
        object(id + 1, `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.bytes.byteLength} >>`, page.bytes);
        object(id + 2, `<< /Length ${content.byteLength} >>`, content);
    });
    const xref = position;
    write(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
    for (let i = 1; i < offsets.length; i++)
        write(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    write(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
}

function wrapText(ctx, text, maxWidth) {
    const lines = [];
    let line = '';
    for (const word of text.split(/\s+/u)) {
        if (ctx.measureText(line ? `${line} ${word}` : word).width <= maxWidth) {
            line += (line ? ' ' : '') + word;
            continue;
        }
        if (line) lines.push(line);
        line = '';
        // Split unusually long titles even if they contain no spaces.
        for (const char of word) {
            if (line && ctx.measureText(line + char).width > maxWidth) {
                lines.push(line);
                line = '';
            }
            line += char;
        }
    }
    if (line || !lines.length) lines.push(line);
    return lines;
}

export async function createSetlistPdf(songs) {
    if (!Array.isArray(songs) || songs.some(song => !song || typeof song.name !== 'string'))
        throw new Error('Некорректный список песен.');
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(PAGE_WIDTH * SCALE);
    canvas.height = Math.round(PAGE_HEIGHT * SCALE);
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Не удалось создать PDF.');
    const pages = [];
    const titleX = MARGIN + Math.max(32, String(songs.length).length * 9 + 12);
    let y;
    const startPage = first => {
        ctx.setTransform(canvas.width / PAGE_WIDTH, 0, 0, canvas.height / PAGE_HEIGHT, 0, 0);
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);
        ctx.fillStyle = '#000';
        ctx.textBaseline = 'top';
        y = MARGIN;
        if (first) {
            ctx.font = `bold 24px ${FONT}`;
            ctx.textAlign = 'center';
            ctx.fillText('Сет-лист', PAGE_WIDTH / 2, y);
            y += 46;
        }
        ctx.font = `16px ${FONT}`;
        ctx.textAlign = 'left';
    };
    const finishPage = async () => {
        const jpeg = await new Promise((resolve, reject) => canvas.toBlob(blob => {
            if (blob && blob.type === 'image/jpeg') resolve(blob);
            else reject(new Error('Не удалось сформировать страницу PDF.'));
        }, 'image/jpeg', 0.96));
        pages.push({ width: canvas.width, height: canvas.height, bytes: new Uint8Array(await jpeg.arrayBuffer()) });
    };
    try {
        startPage(true);
        for (const [i, song] of songs.entries()) {
            const author = typeof song.author === 'string' ? song.author.trim() : '';
            const title = song.name.trim();
            const label = author ? `${title} — ${author}` : title;
            const lines = wrapText(ctx, label, PAGE_WIDTH - MARGIN - titleX);
            const available = PAGE_HEIGHT - 2 * MARGIN;
            if (lines.length * LINE_HEIGHT <= available && y + lines.length * LINE_HEIGHT > PAGE_HEIGHT - MARGIN) {
                await finishPage();
                startPage(false);
            }
            for (const [j, line] of lines.entries()) {
                if (y + LINE_HEIGHT > PAGE_HEIGHT - MARGIN) {
                    await finishPage();
                    startPage(false);
                }
                if (j === 0) ctx.fillText(`${i + 1}.`, MARGIN, y);
                ctx.fillText(line, titleX, y);
                y += LINE_HEIGHT;
            }
            y += ROW_GAP;
        }
        await finishPage();
        return imagePdf(pages);
    } finally {
        canvas.width = canvas.height = 1;
    }
}

export function createSetlistDownloadButton(setlistId) {
    const button = labelIcon($('<button type="button">').addClass('btn-download-setlist'),'download','Скачать сет-лист PDF');
    button.on('click', async event => {
        event.preventDefault();
        event.stopPropagation();
        if (button.prop('disabled')) return;
        labelIcon(button,'spinner','Создаём PDF…').prop('disabled',true).attr('aria-busy','true');
        try {
            // Existing API supplies the saved order, including repeated songs.
            const result = await apiPost({ action: 'get_template_songs', id: setlistId });
            if (!result || !Array.isArray(result.songs)) throw new Error('Список песен не получен.');
            if (!result.songs.length) {
                alert('В сет-листе пока нет песен.');
                return;
            }
            const pdf = await createSetlistPdf(result.songs);
            const url = URL.createObjectURL(pdf);
            const link = document.createElement('a');
            link.href = url;
            link.download = 'сет-лист.pdf';
            document.body.appendChild(link);
            try { link.click(); }
            finally {
                link.remove();
                // Safari can consume the blob URL after the click event returns.
                setTimeout(() => URL.revokeObjectURL(url), 60000);
            }
        } catch (error) {
            // apiPost already reports HTTP and application errors.
            if (error instanceof Error) {
                console.error('Setlist PDF:', error);
                alert('Не удалось скачать сет-лист. Попробуйте ещё раз.');
            }
        } finally {
            labelIcon(button,'download','Скачать сет-лист PDF').prop('disabled',false).removeAttr('aria-busy');
        }
    });
    return button;
}
