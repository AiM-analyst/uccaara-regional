const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const form = $('#editor');
const status = $('#status');
const list = $('#items');
const fields = $('#fields');
let state;
let active;
let dirty = false;
let busy = false;
let filter = 'uk';
let panel = 'content';
let edition = 'uk';

function say(message, tone = 'info') {
  status.textContent = message;
  status.dataset.tone = tone;
  if (['success', 'error'].includes(tone) && active) $('#change-state').textContent = message;
}
function changed(value) {
  dirty = value;
  $('#change-state').textContent = dirty ? 'Unsaved changes' : 'No unsaved changes';
}
async function api(payload) {
  const response = await fetch('/admin/api/content', payload ? {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload),
  } : {});
  const value = await response.json().catch(() => ({}));
  if (!response.ok || (!payload && !value.pages)) throw Error(value.error || 'The editor could not complete the request. Reload and try again.');
  return value;
}
function node(tag, text, css) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (css) el.className = css;
  return el;
}
function input(parent, label, name, value = '', options = {}) {
  const wrapper = node('label', '', 'field');
  const field = node(options.multiline ? 'textarea' : 'input');
  field.name = name;
  field.value = value;
  field.autocomplete = 'off';
  field.setAttribute('aria-label', label);
  if (options.max) field.maxLength = options.max;
  if (options.required) field.required = true;
  if (options.pattern) field.pattern = options.pattern;
  if (options.article) field.className = 'article';
  wrapper.append(node('span', label), field);
  if (options.help) {
    const hint = node('small', options.help);
    hint.id = 'hint-' + name;
    field.setAttribute('aria-describedby', hint.id);
    wrapper.append(hint);
  }
  parent.append(wrapper);
}
function section(parent, title, view, market = '') {
  const el = node('section');
  el.dataset.view = view;
  el.dataset.region = market;
  if (title) el.append(node('h3', title));
  parent.append(el);
  return el;
}
function collect() {
  const blogs = state.records.filter(row => row.kind === 'post').map(row => ({
    key: row.key, title: row.draft.uk.heading, kind: 'post',
    detail: '/' + state.blog + '/' + row.key + '/',
    badge: row.published ? 'Live' : 'Draft',
  }));
  const pages = Object.entries(state.pages).map(([key, page]) => ({
    key, title: page.title, kind: 'page', detail: key, badge: key.split('/')[1].toUpperCase(),
    article: /^\/(uk|eu)\/[^/]+\/[^/]+\/$/.test(key) && key.split('/')[2] === state.blog,
  }));
  return filter === 'posts' ? [...blogs, ...pages.filter(page => page.article)] :
    pages.filter(page => page.badge.toLowerCase() === filter);
}
function listing() {
  const query = $('#search').value.trim().toLowerCase();
  const matches = collect().filter(item => !query || `${item.key} ${item.title} ${item.detail}`.toLowerCase().includes(query));
  list.replaceChildren();
  $('#library-summary').textContent = `${matches.length} ${matches.length === 1 ? 'item' : 'items'}`;
  for (const item of matches) {
    const button = node('button', '', 'item');
    button.type = 'button';
    button.append(node('span', item.title, 'item-title'), node('span', item.badge, 'chip'), node('span', item.detail, 'item-path'));
    if (item.key === active?.key) button.setAttribute('aria-current', 'true');
    button.onclick = () => pick(item.key, item.kind);
    list.append(button);
  }
  if (!matches.length) list.append(node('p', query ? 'No matches. Try a different search.' : 'No content in this view yet.', 'empty-list'));
}
function switchFilter(next) {
  filter = next;
  $$('.library-filters [data-filter]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === next)));
  listing();
}
function updatePreview() {
  if (!active) return;
  const prefix = active.kind === 'post' ? edition + '.' : '';
  const title = form.elements.namedItem(prefix + 'title');
  const description = form.elements.namedItem(prefix + 'description');
  const variantSection = fields.querySelector(`[data-view="seo"][data-region="${active.kind === 'post' ? edition : ''}"]`);
  if (!variantSection) return;
  const slug = active.key || form.elements.namedItem('slug')?.value || 'article-slug';
  const path = active.kind === 'post' ? `/${edition}/${state.blog}/${slug}/` : active.key;
  variantSection.querySelector('.result-url').textContent = location.origin + path;
  variantSection.querySelector('.result-title').textContent = title?.value.trim() || 'Page title';
  variantSection.querySelector('.result-copy').textContent = description?.value.trim() || 'Page description';
  const live = $('#preview');
  live.href = path;
  if (active.kind === 'post') $('#page-path').textContent = path;
}
function showView() {
  $$('.editor-tabs [data-panel]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.panel === panel)));
  $$('.edition-tabs [data-edition]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.edition === edition)));
  fields.querySelectorAll('section[data-view]').forEach(el => {
    el.hidden = el.dataset.view !== panel || Boolean(el.dataset.region && el.dataset.region !== edition);
  });
  updatePreview();
}
function seoSection(parent, values, market = '') {
  const el = section(parent, 'Search appearance', 'seo', market);
  const prefix = market ? market + '.' : '';
  input(el,'SEO title',prefix+'title',values.title,{max:140,required:true,help:'Describe what the page offers in a clear, specific title.'});
  input(el,'SEO description',prefix+'description',values.description,{max:320,required:true,multiline:true});
  const preview = node('div', '', 'seo-preview');
  preview.append(node('h3','Search preview'),node('p','','result-url'),node('p','','result-title'),node('p','','result-copy'));
  el.append(preview);
}
function pick(key, kind, keepView = false) {
  if (busy && !keepView) return;
  if (dirty && !confirm('Discard unsaved changes?')) return;
  active = {key, kind};
  changed(false);
  if (!keepView) {
    panel = 'content';
    edition = 'uk';
  }
  const stored = state.records.find(row => row.key === key);
  const page = state.pages[key];
  const draft = stored?.draft;
  fields.replaceChildren();
  $('#welcome').hidden = true;
  form.hidden = false;
  $('#edition-tabs').hidden = kind !== 'post';
  $('#edit-title').textContent = page?.title || draft?.uk.heading || 'New blog post';
  $('#page-path').hidden = false;
  $('#page-path').textContent = key;
  const meta = $('#edit-meta');
  meta.replaceChildren();
  meta.append(node('span', page ? key.split('/')[1].toUpperCase() + ' page' : 'Regional article', 'chip'));
  if (stored?.published || page) meta.append(node('span', 'Live version available', 'chip'));
  else if (stored) meta.append(node('span', 'Draft', 'chip'));
  meta.hidden = false;
  $('#preview').hidden = !page && !stored?.published;

  if (kind === 'page') {
    const copy = section(fields, 'Page copy', 'content');
    for (const [index,item] of page.fields.entries()) {
      input(copy, `${item.tag.startsWith('h') ? 'Heading' : 'Paragraph'} ${index+1}`, `field.${item.id}`, draft?.fields[item.id] || item.text,
        {multiline:item.tag === 'p', max:5000, required:true});
    }
    seoSection(fields, {title:draft?.title || page.title, description:draft?.description || page.description});
  } else {
    if (!key) {
      const address = section(fields,'Article URL','content');
      input(address,'Page URL slug','slug','',{required:true,max:75,pattern:'[a-z0-9]+(-[a-z0-9]+)*',help:'Use lowercase words separated by hyphens, such as ai-call-transfers.'});
    }
    for (const market of ['uk','eu']) {
      const copy = section(fields,market.toUpperCase()+' article','content',market);
      const variant = draft?.[market] || {};
      input(copy,'Page heading',`${market}.heading`,variant.heading,{max:140,required:true});
      input(copy,'Article',`${market}.body`,variant.body,{max:24000,required:true,multiline:true,article:true,
        help:'Separate paragraphs with a blank line. Start a block with ## to add a section heading.'});
      seoSection(fields,variant,market);
    }
  }
  if (!keepView) say('');
  showView();
  listing();
  if (!keepView) $('#edit-title').focus({preventScroll: !matchMedia('(max-width: 620px)').matches});
}
function checkInputs() {
  const invalid = [...fields.querySelectorAll('input,textarea')].find(field => !field.validity.valid || field.required && !field.value.trim());
  if (!invalid) return true;
  const el = invalid.closest('section[data-view]');
  panel = el.dataset.view;
  if (el.dataset.region) edition = el.dataset.region;
  showView();
  if (!invalid.validity.valid) invalid.reportValidity();
  else invalid.focus();
  say('Complete the highlighted field before saving.', 'error');
  return false;
}
form.addEventListener('input', () => {changed(true); updatePreview();});
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || !checkInputs()) return;
  const publish = event.submitter?.value === 'publish';
  const values = new FormData(form);
  const {kind} = active;
  const key = active.key || values.get('slug');
  const existing = state.records.find(row => row.key === active.key);
  const revision = existing?.revision || 0;
  const data = kind === 'page' ? {title:values.get('title'),description:values.get('description'),fields:{}} : {};
  if (kind === 'page') {
    for (const field of state.pages[key].fields) {
      const value = values.get(`field.${field.id}`);
      if (value.trim() !== field.text) data.fields[field.id] = value;
    }
  } else {
    for (const market of ['uk','eu']) data[market] = Object.fromEntries(['heading','title','description','body'].map(name => [name,values.get(`${market}.${name}`)]));
  }
  const actionButtons = [...form.querySelectorAll('button[type="submit"]')];
  busy = true;
  actionButtons.forEach(button => {button.disabled = true;});
  say(publish ? 'Publishing…' : 'Saving draft…', 'loading');
  $('#change-state').textContent = status.textContent;
  try {
    const result = await api({key,kind,revision,data,publish});
    state.records = state.records.filter(row => row.key !== key);
    state.records.push({key,kind,revision:result.revision,draft:data,published:publish||existing?.published});
    dirty = false;
    pick(key,kind,true);
    say(publish ? 'Published. The live page is updated.' : 'Draft saved.', 'success');
  } catch (error) { say(error.message, 'error'); }
  finally {
    busy = false;
    actionButtons.forEach(button => {button.disabled = false;});
  }
});

$('#search').addEventListener('input', listing);
$('.library-filters').addEventListener('click', event => {
  const button = event.target.closest('[data-filter]');
  if (button) switchFilter(button.dataset.filter);
});
$('.editor-navigation').addEventListener('click', event => {
  const tab = event.target.closest('[data-panel],[data-edition]');
  if (!tab) return;
  if (tab.dataset.panel) panel = tab.dataset.panel;
  if (tab.dataset.edition) edition = tab.dataset.edition;
  showView();
});
$('.shortcuts').addEventListener('click', event => {
  const button = event.target.closest('[data-open-market]');
  if (!button) return;
  const market = button.dataset.openMarket;
  switchFilter(market);
  pick(`/${market}/`, 'page');
});
$('#new-post').addEventListener('click', () => {
  switchFilter('posts');
  pick('', 'post');
});
window.addEventListener('beforeunload', event => {if (dirty) event.preventDefault();});
api().then(value => {
  state = value;
  $('#brand').textContent = value.brand + ' site editor';
  document.title = $('#brand').textContent;
  if (value.email) {
    $('#account-email').textContent = value.email;
    $('#avatar').textContent = value.email.split('@')[0].split(/[._-]/).slice(0,2).map(word=>word[0]).join('').toUpperCase();
    $('#account').hidden = false;
  }
  $('#dashboard').hidden = false;
  $('#new-post').hidden = false;
  say('');
  listing();
}).catch(error => say(error.message, 'error'));
