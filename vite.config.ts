import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import postcss, { type Plugin as PluginPostcss, type Rule } from 'postcss';

/**
 * Efeitos de "passar o mouse" (:hover) só valem em aparelhos com mouse.
 * No celular, o toque dispara o :hover e o elemento fica destacado mesmo depois de tirar o dedo;
 * por isso cada regra com :hover é colocada dentro de @media (hover: hover) no build (o CSS fonte não muda).
 */
const hoverSoComMouse: PluginPostcss = {
  postcssPlugin: 'hover-so-com-mouse',
  Rule(regra: Rule) {
    if (!regra.selector.includes(':hover')) return;
    const pai = regra.parent;
    if (pai && pai.type === 'atrule' && /hover:\s*hover/.test((pai as postcss.AtRule).params)) return;
    const comHover = regra.selectors.filter(s => s.includes(':hover'));
    const semHover = regra.selectors.filter(s => !s.includes(':hover'));
    const media = postcss.atRule({ name: 'media', params: '(hover: hover)' });
    media.append(regra.clone({ selectors: comHover }));
    regra.after(media);
    if (semHover.length) regra.selectors = semHover;
    else regra.remove();
  },
};

// base './' permite publicar a pasta dist em qualquer caminho (Azure Static Web Apps, IIS, subpasta).
export default defineConfig({
  plugins: [react()],
  base: './',
  css: { postcss: { plugins: [hoverSoComMouse] } },
  server: { port: 8080, strictPort: true }
});
