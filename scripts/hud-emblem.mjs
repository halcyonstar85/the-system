export const HUD_EMBLEM = '<svg viewBox="0 0 96 96" fill="none" aria-hidden="true"><path d="M48 7 87 29v38L48 89 9 67V29z" stroke="currentColor" stroke-width="2"/><path d="M48 24v48M24 48h48M35 35l26 26m0-26L35 61" stroke="currentColor" stroke-width="2"/></svg>';
export function hudBrand() {
 return '<div class="ccs-alert-brand"><span>' + HUD_EMBLEM + '</span><strong>Table Alert</strong></div>';
}
export function safeAudioPath(value) {
 const path = String(value ?? "").trim();
 return path.length <= 2048 && !/^(?:javascript|data|vbscript|file):/i.test(path) && !/[\u0000-\u001f]/.test(path) ? path : "";
}
