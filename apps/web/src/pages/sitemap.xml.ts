import type {APIRoute} from 'astro';
import {getContent} from '../lib/content';
import {chapterAlbums} from '../lib/album-chapters';
import {essays} from '../lib/essays';
import {essayHref} from '../lib/essay-catalog';
export const GET:APIRoute=async({site})=>{
 const data=await getContent();
 const paths=['/','/memory-tree/','/albums/','/wild/','/above/','/film/','/film/spring-drift-2026/','/about/','/lab/sunset/','/lab/critique/','/lab/guides/camera/','/lab/ai-prompts/','/lab/print-studio/','/essays/',...essays.map(essayHref),...data.albums.flatMap(parent=>[parent,...chapterAlbums(parent).map(child=>child.album)].map(a=>`/albums/${a.slug}/`))];
 const urls=data.mode==='demo'?[]:paths;
 return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(path=>`<url><loc>${new URL(path,site).href.replaceAll('&','&amp;')}</loc></url>`).join('')}</urlset>`,{headers:{'Content-Type':'application/xml; charset=utf-8'}});
};
