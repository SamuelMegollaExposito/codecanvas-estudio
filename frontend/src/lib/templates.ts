import type { SnippetDraft } from './types';

/** Starter content so a brand-new component renders something beautiful immediately. */
export const COMPONENT_TEMPLATE: Pick<SnippetDraft, 'html' | 'css' | 'js'> = {
  html: `<div class="card">
  <span class="eyebrow">CodeCanvas</span>
  <h1>Hello, sandbox 👋</h1>
  <p>Edit the HTML, CSS and JS panes — the preview updates as you type.</p>
  <button id="btn">Click me</button>
</div>`,
  css: `* { box-sizing: border-box; margin: 0; }
body {
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: Inter, system-ui, sans-serif;
  background: radial-gradient(circle at 30% 20%, #312e81, #0b0d12 60%);
  color: #e6e8ee;
}
.card {
  width: min(360px, 90vw);
  padding: 32px;
  border-radius: 20px;
  background: rgba(255, 255, 255, .06);
  border: 1px solid rgba(255, 255, 255, .12);
  backdrop-filter: blur(16px);
}
.eyebrow { font-size: 12px; letter-spacing: .16em; text-transform: uppercase; color: #a78bfa; }
h1 { margin: 10px 0 8px; font-size: 26px; }
p { opacity: .75; line-height: 1.5; }
button {
  margin-top: 20px; padding: 10px 18px; border: 0; border-radius: 10px;
  font-weight: 700; background: linear-gradient(135deg, #a78bfa, #22d3ee); cursor: pointer;
}`,
  js: `const btn = document.getElementById('btn');
let clicks = 0;
btn.addEventListener('click', () => {
  clicks += 1;
  btn.textContent = 'Clicked ' + clicks + (clicks === 1 ? ' time' : ' times');
  console.log('Button clicked', { clicks });
});`,
};

export const SNIPPET_TEMPLATE = `// Paste or write your snippet here
export function greet(name: string): string {
  return \`Hello, \${name}!\`;
}
`;
