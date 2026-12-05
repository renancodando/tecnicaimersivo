// RNCWEB
import {defineConfig} from 'vite';
import {renderSite} from './src/ui/paginas.js';
import {negocio} from './src/data/comercial.js';
export default defineConfig({plugins:[{name:'rncweb-editorial',transformIndexHtml(){return undefined}},{name:'rncweb-html',transformIndexHtml:{order:'pre',handler(html){return html.replace('<!--RNCWEB_SITE-->',renderSite()).replace('</head>',(negocio.dominio?'<link rel="canonical" href="'+new URL('/',negocio.dominio).href+'">':'')+'</head>')}},generateBundle(){if(negocio.dominio)this.emitFile({type:'asset',fileName:'sitemap.xml',source:'<?xml version="1.0"?><!-- RNCWEB --><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+new URL('/',negocio.dominio).href+'</loc></url></urlset>'})}}],build:{rollupOptions:{output:{banner:'/*! RNCWEB */'}}}});
