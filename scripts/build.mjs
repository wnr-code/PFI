/*
 * Dibuat/diperbarui: 2026-11-19
 * Dibuat oleh: AEP
 * GitHub: https://github.com/wnr-code/PFI
 * Maintainer: @wnr-code — https://github.com/wnr-code
 * Dukung pengembang: https://trakteer.id/lanteraku/tip
 */
import {build} from 'esbuild';
import {existsSync,mkdirSync, copyFileSync, readdirSync, writeFileSync, rmSync} from 'node:fs';
import {join} from 'node:path';

async function main(){
  // Runtime OAuth settings stay on the server. Only public frontend API URL
  // configuration is defined into the static bundle; never define secrets.
  if(existsSync('.env.production'))process.loadEnvFile('.env.production');
  rmSync('dist',{recursive:true,force:true});
  mkdirSync('dist/assets/fonts',{recursive:true});
  mkdirSync('dist/fonts',{recursive:true});
  mkdirSync('dist/images',{recursive:true});
  mkdirSync('dist/referensi',{recursive:true});
  copyFileSync('docs/referensi/terjemah-ad-durrul-aniq.pdf','dist/referensi/terjemah-ad-durrul-aniq.pdf');
  const fileLoader={'.woff2':'file','.webp':'file','.png':'file'};
  const define={
    'import.meta.env.PROD':'true',
    'import.meta.env.VITE_API_URL':JSON.stringify(process.env.VITE_API_URL||''),
  };
  await build({
    entryPoints:{main:'src/main.jsx'},outdir:'dist/assets',bundle:true,format:'esm',splitting:true,minify:true,
    chunkNames:'chunks/[name]-[hash]',logLevel:'info',target:'es2020',loader:fileLoader,define,
  });
  await build({
    entryPoints:['src/styles.css'],outfile:'dist/assets/styles.css',bundle:true,minify:true,logLevel:'info',
    loader:fileLoader,
  });
  for(const f of ['pfi.svg','manifest.webmanifest','theme-init.js','kebijakan-privasi.html','syarat-dan-ketentuan.html'])copyFileSync('public/'+f,'dist/'+f);
  for(const f of readdirSync('public/images'))copyFileSync(join('public/images',f),'dist/images/'+f);
  for(const f of readdirSync('public/fonts'))copyFileSync(join('public/fonts',f),'dist/fonts/'+f);
  const srcFonts='node_modules/@fontsource-variable/plus-jakarta-sans/files';
  for(const f of readdirSync(srcFonts))if(f.endsWith('.woff2'))copyFileSync(join(srcFonts,f),'dist/assets/fonts/'+f);
  writeFileSync('dist/index.html',`<!doctype html>
<html lang="id"><head><meta charset="UTF-8"/><meta name="theme-color" content="#0a0a0a"/><script src="/theme-init.js"></script><meta name="viewport" content="width=device-width, initial-scale=1.0"/><meta name="description" content="Ruang observasi digital Platform Falak Indonesia. Jelajahi fase Bulan, hisab awal bulan, kalender Hijriah, dan komunitas pengamat."/><link rel="icon" type="image/svg+xml" href="/pfi.svg"/><link rel="manifest" href="/manifest.webmanifest"/><title>Beranda · Platform Falak Indonesia</title><link rel="stylesheet" href="/assets/styles.css"/></head><body><svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute;overflow:hidden"><filter id="pfi-red-only" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0.2126 0.7152 0.0722 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"/></filter></svg><div id="root"></div><script type="module" src="/assets/main.js"></script></body></html>`);
  console.log('Build complete: dist/');
}
main().catch(e=>{console.error(e);process.exit(1);});
