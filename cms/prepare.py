"""Add a catalogue of public copy fields to the static build."""
import json
import shutil
from collections import Counter
from hashlib import sha256
from html.parser import HTMLParser
from html import escape
from pathlib import Path

HERE = Path(__file__).resolve().parent
BRAND_LOGOS = {
    'Faloup': '/assets/faloup-icon-CevR5407.svg',
    'Inthora': '/assets/brand-icon.png',
    'Uccaara': '/assets/logo-dark.png',
}


class Fields(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.lines = html.splitlines(keepends=True)
        self.offsets = [0]
        for line in self.lines:
            self.offsets.append(self.offsets[-1] + len(line))
        self.main = False
        self.pending = None
        self.fields = []
        self.seen = Counter()
        self.metadata = {}
        self.title = False
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'main':
            self.main = True
        if tag == 'title':
            self.title = True
        if tag == 'meta' and attrs.get('name') in ('description', 'robots'):
            self.metadata[attrs['name']] = attrs.get('content', '')
        if tag == 'link' and attrs.get('rel') == 'canonical':
            self.metadata['canonical'] = attrs.get('href', '')
        if self.pending:
            if tag in ('br', 'em', 'strong', 'span') and self.pending['tag'] == 'h1':
                # The existing emphasis remains until an editor changes this title.
                if tag == 'br':
                    self.pending['text'].append(' ')
            else:
                self.pending['valid'] = False
            return
        if self.main and tag in ('h1', 'h2', 'h3', 'p'):
            line, col = self.getpos()
            self.pending = {'tag': tag, 'offset': self.offsets[line - 1] + col + len(tag) + 1,
                            'text': [], 'valid': True}

    def handle_endtag(self, tag):
        if tag == 'main':
            self.main = False
        if tag == 'title':
            self.title = False
        if self.pending and self.pending['tag'] == tag:
            field, self.pending = self.pending, None
            text = ' '.join(''.join(field.pop('text')).split())
            if field['valid'] and text and len(text) <= 5000:
                identity = f'{tag}:{text}'
                self.seen[identity] += 1
                key = sha256(f'{identity}:{self.seen[identity]}'.encode()).hexdigest()[:18]
                self.fields.append((field['offset'], {'id': key, 'tag': tag, 'text': text}))

    def handle_data(self, text):
        if self.title:
            self.metadata['title'] = self.metadata.get('title', '') + text
        if self.pending:
            self.pending['text'].append(text)


def prepare(folder, brand, blog, worker_suffix=None):
    pages = {}
    for file in sorted(folder.glob('*/**/index.html')):
        path = '/' + file.parent.relative_to(folder).as_posix() + '/'
        if path.split('/')[1] not in ('uk', 'eu'):
            continue
        html = file.read_text(encoding='utf-8')
        parsed = Fields(html)
        if not parsed.metadata.get('canonical'):
            raise ValueError(f'Missing canonical: {file}')
        pages[path] = {**parsed.metadata, 'fields': [data for _, data in parsed.fields]}
        for at, data in reversed(parsed.fields):
            html = html[:at] + f' data-cms-field="{data["id"]}"' + html[at:]
        file.write_text(html, encoding='utf-8')
    asset_folder = folder / '_cms'
    asset_folder.mkdir(exist_ok=True)
    for asset in ('editor.css', 'editor.js'):
        shutil.copyfile(HERE / asset, asset_folder / asset)
    editor = (HERE / 'editor.html').read_text(encoding='utf-8')
    for key, value in {'brand': brand, 'logo': BRAND_LOGOS[brand], 'theme': brand.lower()}.items():
        editor = editor.replace('{{' + key + '}}', escape(value, quote=True))
    (asset_folder / 'editor.html').write_text(editor, encoding='utf-8')
    for market in ('uk', 'eu'):
        source = folder / market / blog / 'index.html'
        shell = source.read_text(encoding='utf-8')
        (asset_folder / f'{market}-shell.txt').write_text(shell, encoding='utf-8')
    manifest = {'brand': brand, 'blog': blog, 'pages': pages}
    (asset_folder / 'catalog.json').write_text(json.dumps(manifest, ensure_ascii=False), encoding='utf-8')
    (folder / '_routes.json').write_text(json.dumps({'version': 1, 'include': ['/*'],
                                                    'exclude': ['/assets/*', '/_cms/*']}))
    with (folder / '_headers').open('a', encoding='utf-8') as headers:
        headers.write('\n/_cms/*\n  X-Robots-Tag: noindex, nofollow\n')
    if worker_suffix is not None:
        (folder / '_worker.js').write_text((HERE / 'worker.mjs').read_text() + '\n' + worker_suffix)
