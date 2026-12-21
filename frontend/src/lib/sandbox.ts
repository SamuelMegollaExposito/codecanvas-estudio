/**
 * Live-preview sandbox.
 *
 * @description User components run arbitrary HTML/CSS/JS, so they are rendered in an
 * `<iframe sandbox="allow-scripts" srcdoc="...">`. Security layers:
 *
 *  1. **No `allow-same-origin`** → the frame gets an *opaque origin* ("null"). Its scripts cannot
 *     read the app's cookies, localStorage (JWT) or DOM, and `fetch('/api/...')` is cross-origin.
 *  2. **No `allow-forms`, `allow-popups`, `allow-top-navigation`, `allow-modals`** → it cannot
 *     submit forms, open windows, redirect the app or spam `alert()`.
 *  3. **CSP `<meta>`** inside the document → `connect-src 'none'` blocks network exfiltration
 *     (fetch/XHR/WebSocket), only inline styles/scripts and data/https images are allowed.
 *  4. **Escaping** of `</script` and `</style` so user code cannot break out of its element.
 *  5. A tiny bridge forwards `console.*` and runtime errors to the parent with `postMessage`;
 *     the parent checks `event.source === iframe.contentWindow` before trusting a message.
 */

export const SANDBOX_PERMISSIONS = 'allow-scripts';

export const PREVIEW_CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline' https://fonts.googleapis.com",
  'font-src data: https://fonts.gstatic.com',
  'img-src data: blob: https:',
  'media-src data: blob: https:',
  "connect-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
].join('; ');

export interface SandboxSource {
  html: string;
  css: string;
  js: string;
}

/** Message posted by the preview to its parent. */
export interface SandboxMessage {
  source: 'codecanvas-sandbox';
  type: 'log' | 'info' | 'warn' | 'error';
  args: string[];
}

/** Prevents user code from closing the element it lives in (`</script>` / `</style>`). */
export function escapeClosingTag(code: string, tag: 'script' | 'style'): string {
  return code.replace(new RegExp(`</${tag}`, 'gi'), `<\\/${tag}`);
}

/** Runs inside the iframe: forwards console output and uncaught errors to the parent. */
const BRIDGE = `(function(){
  var send=function(type,args){try{parent.postMessage({source:'codecanvas-sandbox',type:type,args:[].map.call(args,function(a){
    try{return typeof a==='string'?a:JSON.stringify(a)}catch(e){return String(a)}})},'*')}catch(e){}};
  ['log','info','warn','error'].forEach(function(t){var o=console[t];console[t]=function(){send(t,arguments);o.apply(console,arguments)}});
  window.addEventListener('error',function(e){send('error',[e.message+' (line '+e.lineno+')'])});
  window.addEventListener('unhandledrejection',function(e){send('error',['Unhandled rejection: '+(e.reason&&e.reason.message||e.reason)])});
})();`;

/**
 * Builds the complete HTML document injected through `srcdoc`.
 *
 * @param source - HTML, CSS and JS panes.
 * @param options.bridge - Inject the console bridge (editor) or not (gallery thumbnails).
 * @returns A standalone HTML document string.
 */
export function buildSandboxDocument(
  source: SandboxSource,
  options: { bridge?: boolean } = {},
): string {
  const bridge = options.bridge ? `<script>${BRIDGE}</script>` : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${PREVIEW_CSP}">
<meta name="viewport" content="width=device-width, initial-scale=1">
${bridge}
<style>${escapeClosingTag(source.css, 'style')}</style>
</head>
<body>
${source.html}
<script>
try {
${escapeClosingTag(source.js, 'script')}
} catch (e) { console.error(e && e.message ? e.message : String(e)); }
</script>
</body>
</html>`;
}

/** Type guard for messages coming from a preview frame. */
export function isSandboxMessage(data: unknown): data is SandboxMessage {
  return (
    typeof data === 'object' &&
    data !== null &&
    (data as SandboxMessage).source === 'codecanvas-sandbox' &&
    Array.isArray((data as SandboxMessage).args)
  );
}
