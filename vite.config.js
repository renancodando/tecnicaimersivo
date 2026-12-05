/*! RNCWEB · build estático: pré-renderiza o conteúdo comercial e assina cada arquivo gerado */
import { defineConfig } from 'vite';
import { blocosPreRenderizados } from './src/interface/modelos-html.js';
import { negocio } from './src/dados/negocio.js';

const ASSINATURA = '/*! RNCWEB — Assistência Técnica Imersiva · design e engenharia RNCWEB */\n';

function rncweb() {
  return {
    name: 'rncweb',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const blocos = blocosPreRenderizados();
        const canonical = negocio.dominio ? `<link rel="canonical" href="${new URL('/', negocio.dominio).href}">` : '';
        return html
          .replace(/<!--RNCWEB:([a-z-]+)-->/g, (_, nome) => (nome === 'canonical' ? canonical : blocos[nome] ?? ''));
      },
    },
    generateBundle(_, bundle) {
      for (const arquivo of Object.values(bundle)) {
        if (arquivo.type === 'chunk') arquivo.code = ASSINATURA + arquivo.code;
        else if (arquivo.fileName.endsWith('.css')) arquivo.source = ASSINATURA + arquivo.source;
      }
      if (negocio.dominio) {
        const url = new URL('/', negocio.dominio).href;
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: `<?xml version="1.0" encoding="UTF-8"?>\n<!-- RNCWEB -->\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${url}</loc></url></urlset>\n` });
      }
    },
  };
}

export default defineConfig({
  plugins: [rncweb()],
  build: {
    target: 'es2020',
    cssCodeSplit: true,
    assetsInlineLimit: 0,
    reportCompressedSize: true,
    chunkSizeWarningLimit: 700,
  },
});
