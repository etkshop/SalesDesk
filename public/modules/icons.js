// Shared, local SVG actions. Labels remain available to assistive technology.
const paths={
 chords:'<path d="M5 3v18M10 3v18M15 3v18M20 3v18M3 7h19M3 13h19M3 19h19"/><circle cx="10" cy="10" r="2" fill="currentColor"/><circle cx="15" cy="16" r="2" fill="currentColor"/>',
 lyrics:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
 cue:'<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M9 4V2h6v2M8 10l2 2 4-4M8 16h8"/>',
 edit:'<path d="m15 5 4 4M4 20l5-1L20 8a2.8 2.8 0 0 0-4-4L5 15z"/>',
 trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
 copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
 offline:'<path d="M3 5a14 14 0 0 1 18 0M6 9a9 9 0 0 1 12 0M9 13a5 5 0 0 1 6 0M12 16v5m-3-3 3 3 3-3"/>',
 tasks:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M8 10l2 2 4-4M8 16h8"/>',
 addTask:'<rect x="4" y="3" width="13" height="18" rx="2"/><path d="M7 8h7M7 12h4M19 11v8m-4-4h8"/>',
 play:'<path d="m8 5 12 7-12 7z" fill="currentColor" stroke="none"/>',
 filter:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="var(--c-card)"/><circle cx="15" cy="12" r="2" fill="var(--c-card)"/><circle cx="10" cy="18" r="2" fill="var(--c-card)"/>',
 search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
 chevron:'<path d="m6 9 6 6 6-6"/>',
 mic:'<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11v1a7 7 0 0 0 14 0v-1M12 19v3M8 22h8"/>',
 headphones:'<path d="M3 14v-3a9 9 0 0 1 18 0v3M3 13h4v7H5a2 2 0 0 1-2-2zM21 13h-4v7h2a2 2 0 0 0 2-2z"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 list:'<path d="M8 6h12M8 12h12M8 18h12M3 6h1M3 12h1M3 18h1"/>',
 check:'<path d="m5 12 4 4L19 6"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 spinner:'<path d="M12 3a9 9 0 1 1-9 9"/>'
};
export function icon(name){
 return $('<span class="rider-icon" aria-hidden="true">').html('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(paths[name]||'')+'</svg>');
}
export function labelIcon(button,name,label){
 return button.empty().append(icon(name)).attr({type:'button',title:label,'aria-label':label}).addClass('icon-action313');
}
export function iconButton(name,label,handler,cls=''){
 return labelIcon($('<button type="button">').addClass(cls),name,label).on('click',handler);
}
