const $ = selector => document.querySelector(selector);
const form = $('#editor');
const status = $('#status');
const list = $('#items');
const fields = $('#fields');
let state;
let active;
let dirty = false;

function say(message) {status.textContent = message;}
async function api(payload) {
  const response = await fetch('/admin/api/content', payload ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)} : {});
  const value = await response.json();
  if (!response.ok) throw Error(value.error || 'The request failed.');
  return value;
}
function input(parent, label, name, value = '', options = {}) {
  const wrapper = document.createElement('label');
  const field = document.createElement(options.multiline ? 'textarea' : 'input');
  field.name = name;
  field.value = value;
  if (options.max) field.maxLength = options.max;
  if (options.required) field.required = true;
  if (options.pattern) field.pattern = options.pattern;
  if (options.article) field.className = 'article';
  wrapper.append(label, field);
  if (options.help) {const hint = document.createElement('small');hint.textContent = options.help;wrapper.append(hint);}
  parent.append(wrapper);
}
function listing() {
  const query = $('#search').value.trim().toLowerCase();
  const items = [
    ...state.records.filter(row => row.kind === 'post').map(row => [row.key, row.draft.uk.heading, 'post', row.published ? 'Published article' : 'Draft article']),
    ...Object.entries(state.pages).map(([key,page]) => [key,page.title,'page',key]),
  ];
  list.replaceChildren();
  for (const [key,title,kind,detail] of items) {
    if (query && !`${key} ${title} ${detail}`.toLowerCase().includes(query)) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.append(title);
    const subtitle = document.createElement('small');
    subtitle.textContent = detail;
    button.append(subtitle);
    if (key === active?.key) button.setAttribute('aria-current','true');
    button.onclick = () => pick(key,kind);
    list.append(button);
  }
}
function pick(key, kind) {
  if (dirty && !confirm('Discard unsaved changes?')) return;
  dirty = false;
  active = {key,kind};
  const stored = state.records.find(row => row.key === key);
  const page = state.pages[key];
  const draft = stored?.draft;
  fields.replaceChildren();
  $('#edit-title').textContent = page?.title || draft?.uk.heading || 'New blog post';
  const preview = $('#preview');
  preview.hidden = !page && !stored?.published;
  preview.href = page ? key : `/uk/${state.blog}/${key}/`;
  if (kind === 'page') {
    input(fields,'SEO title','title',draft?.title || page.title,{max:140,required:true});
    input(fields,'SEO description','description',draft?.description || page.description,{max:320,required:true,multiline:true});
    for (const [index,item] of page.fields.entries()) {
      input(fields,`${item.tag.startsWith('h') ? 'Heading' : 'Paragraph'} ${index+1}`,`field.${item.id}`,draft?.fields[item.id] || item.text,
        {multiline:item.tag === 'p',max:5000,required:true});
    }
  } else {
    if (!key) input(fields,'Page URL slug','slug','',{required:true,max:75,pattern:'[a-z0-9]+(-[a-z0-9]+)*',help:'Use lowercase words separated by hyphens, for example ai-call-transfers.'});
    for (const market of ['uk','eu']) {
      const group = document.createElement('fieldset');
      const legend = document.createElement('legend');
      legend.textContent = market.toUpperCase() + ' article';
      group.append(legend);
      const variant = draft?.[market] || {};
      input(group,'Page heading',`${market}.heading`,variant.heading,{max:140,required:true});
      input(group,'SEO title',`${market}.title`,variant.title,{max:140,required:true});
      input(group,'SEO description',`${market}.description`,variant.description,{max:320,required:true,multiline:true});
      input(group,'Article',`${market}.body`,variant.body,{max:24000,required:true,multiline:true,article:true,help:'Separate paragraphs with a blank line. Start a block with ## to add a section heading.'});
      fields.append(group);
    }
  }
  form.hidden = false;
  say(stored ? (stored.published ? 'This item has a published version.' : 'Editing a saved draft.') : 'Ready to edit.');
  listing();
}
form.addEventListener('input', () => {dirty = true;});
form.addEventListener('submit', async event => {
  event.preventDefault();
  const publish = event.submitter.value === 'publish';
  const values = new FormData(form);
  const {kind} = active;
  const key = active.key || values.get('slug');
  const existing = state.records.find(row => row.key === active.key);
  const revision = existing?.revision || 0;
  const data = kind === 'page' ? {title: values.get('title'),description: values.get('description'),fields:{}} : {};
  if (kind === 'page') {
    for (const field of state.pages[key].fields) {
      const value = values.get(`field.${field.id}`);
      if (value.trim() !== field.text) data.fields[field.id] = value;
    }
  } else {
    for (const market of ['uk','eu']) data[market] = Object.fromEntries(['heading','title','description','body'].map(name => [name,values.get(`${market}.${name}`)]));
  }
  const buttons = [...form.querySelectorAll('button')];
  buttons.forEach(button => {button.disabled = true;});
  say(publish ? 'Publishing…' : 'Saving draft…');
  try {
    const result = await api({key,kind,revision,data,publish});
    state.records = state.records.filter(row => row.key !== key);
    state.records.push({key,kind,revision:result.revision,draft:data,published:publish||existing?.published});
    dirty = false;
    pick(key,kind);
    say(publish ? 'Published. The live page is updated.' : 'Draft saved.');
  } catch (error) {say(error.message);} finally {buttons.forEach(button => {button.disabled = false;});}
});
$('#search').addEventListener('input', listing);
$('#new-post').addEventListener('click', () => pick('', 'post'));
window.addEventListener('beforeunload', event => {if (dirty) event.preventDefault();});
api().then(value => {
  state = value;
  $('#brand').textContent = value.brand + ' site editor';
  document.title = $('#brand').textContent;
  $('#dashboard').hidden = false;
  say(`Signed in as ${value.email || 'an authorised editor'}. Choose a page or create a blog post.`);
  listing();
}).catch(error => say(error.message));
