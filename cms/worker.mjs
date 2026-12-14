const EU = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' '));
const enc = new TextEncoder();
const decoder = new TextDecoder();
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const catalogCache = new Map();
const keyCache = new Map();
const markets = ['uk', 'eu'];

const esc = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
function json(data, status = 200) {
  return Response.json(data, {status, headers: {'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff'}});
}
function asset(env, request, path) {
  return env.ASSETS.fetch(new Request(new URL(path, request.url), {method: 'GET'}));
}
async function catalogue(env, request) {
  const key = new URL(request.url).origin;
  if (!catalogCache.has(key)) {
    const pending = asset(env, request, '/_cms/catalog.json').then(response => {
      if (!response.ok) throw Error('Catalogue unavailable');
      return response.json();
    }).catch(error => {catalogCache.delete(key); throw error;});
    catalogCache.set(key, pending);
  }
  return catalogCache.get(key);
}
function decode64(value) {
  return Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0));
}
async function getKeys(issuer, refresh = false) {
  const cached = keyCache.get(issuer);
  if (!refresh && cached?.until > Date.now()) return cached.keys;
  const response = await fetch(issuer + '/cdn-cgi/access/certs', {signal: AbortSignal.timeout(5000)});
  if (!response.ok) throw Error('Sign-in verification unavailable');
  const {keys} = await response.json();
  keyCache.set(issuer, {keys, until: Date.now() + 300000});
  return keys;
}
async function editorEmail(request, env) {
  const issuer = env.CMS_ACCESS_ISSUER?.replace(/\/$/, '');
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!issuer || !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/i.test(issuer) || !env.CMS_ACCESS_AUD || !token || token.length > 12000) return null;
  const allowed = new Set((env.CMS_EDITORS || '').split(',').map(value => value.trim().toLowerCase()).filter(Boolean));
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [a, b, sig] = parts;
    const header = JSON.parse(decoder.decode(decode64(a)));
    const payload = JSON.parse(decoder.decode(decode64(b)));
    const now = Math.floor(Date.now() / 1000);
    const audience = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    const email = typeof payload.email === 'string' && payload.email.toLowerCase();
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || payload.iss !== issuer ||
        !audience.includes(env.CMS_ACCESS_AUD) || !Number.isFinite(payload.exp) || payload.exp <= now ||
        (payload.nbf && payload.nbf > now) || !allowed.has(email)) return null;
    const keys = await getKeys(issuer);
    const jwk = keys.find(key => key.kid === header.kid) ||
      (await getKeys(issuer, true)).find(key => key.kid === header.kid);
    if (!jwk) return null;
    const algorithm = {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'};
    const key = await crypto.subtle.importKey('jwk', jwk, algorithm, false, ['verify']);
    return await crypto.subtle.verify(algorithm, key, decode64(sig), enc.encode(a + '.' + b)) ? email : null;
  } catch { return null; }
}

function plain(value, name, max, required = false) {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw Error(`Check ${name}.`);
  return value.trim();
}
function cleanPage(data, page) {
  const fields = {};
  for (const field of page.fields) {
    if (Object.hasOwn(data.fields || {}, field.id)) fields[field.id] = plain(data.fields[field.id], 'page copy', 5000, true);
  }
  return {title: plain(data.title, 'SEO title', 140), description: plain(data.description, 'SEO description', 320), fields};
}
function cleanPost(data) {
  const variants = {};
  for (const market of markets) {
    const input = data[market] || {};
    variants[market] = {
      heading: plain(input.heading, `${market.toUpperCase()} heading`, 140, true),
      title: plain(input.title, `${market.toUpperCase()} SEO title`, 140, true),
      description: plain(input.description, `${market.toUpperCase()} description`, 320, true),
      body: plain(input.body, `${market.toUpperCase()} article`, 24000, true),
    };
  }
  return variants;
}
async function payload(request) {
  if (request.headers.get('Origin') !== new URL(request.url).origin || !request.headers.get('Content-Type')?.startsWith('application/json')) return null;
  if (!request.body) return null;
  const reader = request.body.getReader();
  const streamDecoder = new TextDecoder();
  let size = 0;
  let text = '';
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 160000) {await reader.cancel(); return null;}
    text += streamDecoder.decode(value, {stream:true});
  }
  try {return JSON.parse(text + streamDecoder.decode());} catch {return null;}
}

async function admin(request, env, url) {
  const email = await editorEmail(request, env);
  if (!email) return json({error: 'Sign in with an authorised editor email. The dashboard requires Cloudflare Access.'}, 401);
  const db = env.CMS_DB;
  if (!db) return json({error: 'The content database is awaiting configuration.'}, 503);
  if (request.method === 'GET' && url.pathname === '/admin/') {
    const response = await asset(env, request, '/_cms/editor.html');
    return new Response(response.body, {headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex',
      'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}});
  }
  if (url.pathname !== '/admin/api/content') return json({error:'Page not found.'}, 404);
  const catalog = await catalogue(env, request);
  if (request.method === 'GET') {
    const {results} = await db.prepare('SELECT key, kind, revision, draft, published, updated_at FROM editorial ORDER BY key').all();
    return json({...catalog, email, records:results.map(row => ({...row, draft:JSON.parse(row.draft), published:Boolean(row.published)}))});
  }
  if (request.method !== 'POST') return json({error:'Use GET or POST.'}, 405);
  const input = await payload(request);
  if (!input || !Number.isSafeInteger(input.revision) || input.revision < 0 || typeof input.key !== 'string' || typeof input.publish !== 'boolean') {
    return json({error:'Invalid request.'}, 400);
  }
  let draft;
  try {
    if (input.kind === 'page' && Object.hasOwn(catalog.pages, input.key)) draft = cleanPage(input.data || {}, catalog.pages[input.key]);
    else if (input.kind === 'post' && input.key.length <= 75 && slugPattern.test(input.key) && !markets.some(market => Object.hasOwn(catalog.pages, `/${market}/${catalog.blog}/${input.key}/`))) {
      draft = cleanPost(input.data || {});
    } else return json({error:'Choose a valid page or a new article slug.'}, 400);
  } catch (error) { return json({error:error.message}, 400); }
  const serialized = JSON.stringify(draft);
  const now = new Date().toISOString();
  const published = input.publish ? JSON.stringify({...draft, publishedAt:now}) : null;
  const result = input.revision === 0 ? await db.prepare(
    'INSERT INTO editorial (key,kind,revision,draft,published,edited_by,updated_at) VALUES (?,?,1,?,?,?,?) ON CONFLICT(key) DO NOTHING',
  ).bind(input.key, input.kind, serialized, published, email, now).run() : await db.prepare(
    'UPDATE editorial SET revision=revision+1,draft=?,published=COALESCE(?,published),edited_by=?,updated_at=? WHERE key=? AND kind=? AND revision=?',
  ).bind(serialized, published, email, now, input.key, input.kind, input.revision).run();
  if (!result.meta.changes) return json({error:'Someone updated this item. Reload the dashboard before saving again.'}, 409);
  return json({revision:input.revision + 1});
}

function rewriteSeo(rewriter, seo) {
  if (seo.title) rewriter.on('title', {element: el => el.setInnerContent(seo.title)})
    .on('meta[property="og:title"], meta[name="twitter:title"]', {element: el => el.setAttribute('content', seo.title)});
  if (seo.description) rewriter.on('meta[name="description"], meta[property="og:description"], meta[name="twitter:description"]',
    {element: el => el.setAttribute('content', seo.description)});
  return rewriter;
}
function outputHtml(response) {
  const headers = new Headers(response.headers);
  for (const name of ['ETag','Last-Modified','Content-Length','Content-Encoding']) headers.delete(name);
  headers.set('Cache-Control', 'no-cache');
  headers.set('Content-Type', 'text/html; charset=utf-8');
  return headers;
}
function articleBody(post, market, blog) {
  const paragraphs = post.body.split(/\n\s*\n/).filter(Boolean).map(part => {
    if (/^##\s+[^\n]+$/.test(part)) return `<h2>${esc(part.replace(/^##\s+/,'').trim())}</h2>`;
    return `<p>${esc(part.trim()).replaceAll('\n','<br>')}</p>`;
  }).join('');
  return `<article class="cms-article"><a href="/${market}/${blog}/">All articles</a><h1>${esc(post.heading)}</h1><p class="cms-intro">${esc(post.description)}</p>${paragraphs}</article>`;
}
function articleSeo(rewriter, site, post, market, slug) {
  const blog = site.blog;
  const urlFor = key => `${site.pages[`/${key}/${blog}/`].canonical}${slug}/`;
  const scope = `/${market}/${blog}/`;
  const canonical = urlFor(market);
  const language = market === 'uk' ? 'en-GB' : 'en';
  const schema = {'@context':'https://schema.org','@type':'BlogPosting',headline:post.heading,description:post.description,
    inLanguage:language,mainEntityOfPage:canonical,publisher:{'@type':'Organization',name:site.brand}};
  return rewriteSeo(rewriter, post)
    .on('main', {element: el => el.setInnerContent(articleBody(post, market, blog), {html:true})})
    .on('link[rel="canonical"]', {element: el => el.setAttribute('href', canonical)})
    .on('link[hreflang]', {element: el => el.setAttribute('href', urlFor(el.getAttribute('hreflang') === 'en' ? 'eu' : 'uk'))})
    .on('meta[property="og:url"]', {element: el => el.setAttribute('content', canonical)})
    .on('meta[property="og:type"]', {element: el => el.setAttribute('content', 'article')})
    .on('script[type="application/ld+json"]', {element: el => el.remove()})
    .on('head', {element: el => el.append(`<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>`, {html:true})})
    .on('a[data-market-link]', {element: el => {
      const target = el.getAttribute('data-market-link');
      if (markets.includes(target)) el.setAttribute('href', scope.replace(`/${market}/`,`/${target}/`) + slug + `/?market=${target}`);
    }});
}
function redirect(request, pathname, cookie, code = 302) {
  const target = new URL(request.url);
  target.pathname = pathname;
  target.searchParams.delete('market');
  const headers = {'Location':target.toString(), 'Cache-Control':code === 301 ? 'public, max-age=86400' : 'private, no-store'};
  if (cookie) headers['Set-Cookie'] = `site_market=${cookie}; Max-Age=15552000; Path=/; Secure; SameSite=Lax`;
  return new Response(null, {status:code, headers});
}
function publishedPosts(db) {
  return db.prepare("SELECT key, published FROM editorial WHERE kind = 'post' AND published IS NOT NULL ORDER BY updated_at DESC").all();
}

export async function editorialFetch(request, env, downstream, marketPaths = false) {
  const url = new URL(request.url);
  const {pathname:path} = url;
  if (path === '/admin') return redirect(request, '/admin/');
  if (path.startsWith('/admin/')) {
    try {return await admin(request, env, url);} catch {return json({error:'The editor could not complete the request. Try again shortly.'}, 503);}
  }
  if (!['GET', 'HEAD'].includes(request.method)) return downstream();
  const market = path.match(/^\/(uk|eu)(?=\/|$)/)?.[1];
  const choice = url.searchParams.get('market');
  if (market && choice === market) return redirect(request, path.endsWith('/') ? path : path + '/', market);
  if (path === '/') {
    const saved = request.headers.get('Cookie')?.match(/(?:^|;\s*)(?:site_market|faloup_market)=(uk|eu)(?:;|$)/)?.[1];
    const selected = markets.includes(choice) ? choice : saved || (EU.has(request.cf?.country) ? 'eu' : 'uk');
    return redirect(request, `/${selected}/`, markets.includes(choice) ? selected : null);
  }
  const sitemap = path === '/sitemap.xml' || path === '/eu/sitemap.xml';
  const normal = path.endsWith('/') ? path : path + '/';
  const db = env.CMS_DB;
  if (!(market || sitemap || marketPaths) || ['/_cms/','/assets/'].some(prefix => path.startsWith(prefix))) return downstream();
  try {
    const site = await catalogue(env, request);
    if (!market && !sitemap && marketPaths && site.pages['/uk' + normal]) return redirect(request, '/uk' + normal, null, 301);
    if (!db) return downstream();
    if (sitemap) {
      const response = await downstream();
      if (!response.ok || request.method === 'HEAD') return response;
      const {results} = await publishedPosts(db);
      if (!results.length) return response;
      let xml = await response.text();
      const existingLocations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => new URL(match[1]).hostname);
      const entries = results.flatMap(row => markets.map(key => `${site.pages[`/${key}/${site.blog}/`].canonical}${row.key}/`))
        .filter(href => existingLocations.includes(new URL(href).hostname));
      xml = xml.replace('</urlset>', entries.map(href => `<url><loc>${esc(href)}</loc></url>`).join('\n') + '</urlset>');
      return new Response(xml, {headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'no-cache'}});
    }
    if (!market) return downstream();
    const index = `/${market}/${site.blog}/`;
    const current = site.pages[normal];
    if (current) {
      const response = await downstream();
      if (request.method === 'HEAD' || !response.ok || !response.headers.get('Content-Type')?.includes('text/html')) return response;
      const row = await db.prepare('SELECT published FROM editorial WHERE key=? AND published IS NOT NULL').bind(normal).first();
      const posts = normal === index ? (await publishedPosts(db)).results : [];
      if (!row && !posts.length) return response;
      const rewriter = new HTMLRewriter();
      if (row) {
        const patch = JSON.parse(row.published);
        rewriteSeo(rewriter, patch).on('[data-cms-field]', {element: el => {
          const key = el.getAttribute('data-cms-field');
          if (Object.hasOwn(patch.fields, key)) el.setInnerContent(patch.fields[key]);
        }});
      }
      if (posts.length) rewriter.on('main', {element: el => el.append(`<section class="cms-article cms-posts"><h2>Latest articles</h2>${posts.map(row => {
        const item = JSON.parse(row.published)[market];
        return `<article><h3><a href="${index}${row.key}/">${esc(item.heading)}</a></h3><p>${esc(item.description)}</p></article>`;
      }).join('')}</section>`, {html:true})});
      return rewriter.transform(new Response(response.body, {status:response.status, headers:outputHtml(response)}));
    }
    if (!normal.startsWith(index)) return downstream();
    const slug = normal.slice(index.length, -1);
    if (!slugPattern.test(slug)) return downstream();
    const row = await db.prepare("SELECT published FROM editorial WHERE key=? AND kind='post' AND published IS NOT NULL").bind(slug).first();
    if (!row) return downstream();
    if (path !== normal) return redirect(request, normal, null, 301);
    const shell = await asset(env, request, `/_cms/${market}-shell.txt`);
    const headers = outputHtml(shell);
    if (request.method === 'HEAD') return new Response(null, {headers});
    return articleSeo(new HTMLRewriter(), site, JSON.parse(row.published)[market], market, slug)
      .transform(new Response(shell.body, {headers}));
  } catch (error) {
    console.error('Editorial response failed', error?.name);
    return downstream();
  }
}
