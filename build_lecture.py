"""Build the class-only lecture bundle from a clean release archive."""
import argparse
import base64
import io
import gzip
import hashlib
import json
import re
import subprocess
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
CHECKED = '001b0123553f67a40e8f149f1dec17536fa12d72'
ASSETS = [
    'index.html', 'class-homework.json', 'reader-assets/items', 'reader-assets/chapters',
    'reader-assets/search', 'ui/study-card.js', 'ui/study-card.css', 'ui/reader.css',
    'ui/math', 'ui/pendulum.png', 'third_party/katex/LICENSE.txt',
    'chapter-05/learn.html', 'chapter-05/review.html', 'chapter-05/study.css', 'chapter-05/contents.js',
]
CATALOG = re.compile(r'(<script type="application/json" id="reader-catalog">)([^<]*)(</script>)')
PAYLOAD = re.compile(rb'(?<=readerPayload=")[A-Za-z0-9+/=]+(?=")')
FIGURE = re.compile(r'<img\b[^>]*>', re.I)


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))


def sanitized_html(text):
    text = FIGURE.sub('<span class="offline-figure-note">插图未随班级版分发</span>', text)
    text = re.sub(r'<a\b[^>]*href="(?:https?://[^"]+|(?:\.\./)?textbook/[^"]+|(?:\.\./)?downloads\.html)"[^>]*>(.*?)</a>',
                  r'\1', text, flags=re.S)
    if re.search(r'data:image/|<(?:img|image|iframe|picture)\b', text, re.I):
        raise ValueError('Embedded content in sanitized study item')
    return text


def payload_rewrite(raw, html):
    data = json.loads(gzip.decompress(base64.b64decode(PAYLOAD.search(raw)[0])))
    if isinstance(data, str):
        updated = sanitized_html(data) if html else data
    elif isinstance(data, dict) and html:
        updated = {key: sanitized_html(value) for key, value in data.items()}
    else:
        updated = data
    if updated == data:
        return raw
    encoded = base64.b64encode(gzip.compress(compact(updated).encode(), mtime=0))
    return PAYLOAD.sub(lambda _: encoded, raw, count=1)


def refresh_shell(text, catalog, snapshot):
    text,n = CATALOG.subn(lambda m:m[1]+compact(catalog).replace('<','\\u003c')+m[3],text)
    assert n==1
    text = re.sub(r'<link\b[^>]*href="tutor/[^"]+"[^>]*>', '', text)
    text = re.sub(r'<script\b[^>]*src="tutor/[^"]+"[^>]*></script>', '', text)
    text = re.sub(r'<script\b[^>]*src="ui/reader-actions\.js[^"]*"[^>]*></script>', '', text)
    text = re.sub(r'<nav id="reading-resources".*?</nav>','''<nav id="reading-resources" class="study-resources" aria-label="班级讲义导航"><a class="study-resource" href="#home" data-card="home">今日作业</a><a class="study-resource" href="help.html">使用说明</a></nav>''',text,count=1,flags=re.S)
    a=text.index("  const bookLink=document.getElementById('open-source-book');")
    b=text.index('\n}',a)
    text=text[:a]+text[b:]
    a=text.index("    const source=document.getElementById('open-source-book');")
    b=text.index("    reader.setAttribute",a)
    text=text[:a]+text[b:]
    text=text.replace("+'<div class=\"home-support\"><a href=\"https://zxztom.github.io/mechanics-solutions/tutor/guide.html\">助教使用指南</a></div>'","")
    text=re.sub(r"\+\s*'<div class=\"home-support\"><a href=\"[^\"]*\">助教使用指南</a></div>'","",text)
    text=text.replace('舒幼生教材 · 第二版','舒幼生教材 · 班级离线版')
    text=text.replace('<p id="class-homework-status" role="status">正在读取作业…</p></div></div>',
        '<p id="class-homework-status" role="status">正在读取作业…</p></div><button type="button" id="class-homework-refresh">刷新作业</button></div>'
        '<p id="class-homework-source" aria-live="polite"></p>')
    marker=text.index('addEventListener(\'DOMContentLoaded\', async () => {')
    start=text.rfind('<script>',0,marker)
    end=text.index('</script>',marker)+len('</script>')
    payload=compact({**snapshot,'source':'release','bridgeState':'missing'}).replace('<','\\u003c')
    replacement=f'<script type="application/json" id="class-homework-snapshot">{payload}</script><script defer src="ui/homework.js"></script>'
    text=text[:start]+replacement+text[end:]
    text=text.replace('</style>\n<section id="class-homework"', '''
body:not(.on-home) #class-homework{display:none}
#class-homework-refresh{margin-inline-start:auto;min-height:38px;padding:6px 11px;border:1px solid var(--hw-line);border-radius:7px;background:white;color:var(--hw-accent);font-size:14px;flex:none}
#class-homework-refresh:disabled{opacity:.65}
#class-homework-source{margin:9px 0 0;color:var(--hw-muted);font-size:13px;line-height:1.5}
.offline-figure-note{display:inline-block;padding:3px 8px;font-size:.83em;color:#506b69;background:#eef4f0;border-radius:5px}
</style>\n<section id="class-homework"''')
    assert 'class-homework-refresh' in text and "open-source-book" not in text and 'assistant.js' not in text
    assert 'fetch(\'./class-homework.json\'' not in text
    return text


HELP='''<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>班级离线讲义 · 使用说明</title>
<link rel="stylesheet" href="ui/reader.css"><link rel="icon" href="ui/pendulum.png"></head>
<body class="ui-library ui-utility"><header class="ui-mast"><div class="ui-wrap"><a class="ui-wordmark" href="index.html#home">返回班级讲义</a></div></header>
<main class="ui-wrap ui-prose"><header class="utility-title"><h1>班级离线讲义</h1></header>
<section class="ui-section"><h2>查看今天的作业</h2><p>首页显示「今日作业」。点题号可直接进入讲义，也可以展开往期作业。点击「刷新作业」后立即重读本机清单，页面打开时也大约每 30 秒核对一次。</p>
<p>如果尚未读到课程清单，页面会显示发布版作业快照。来源与上次核对时间写在作业卡下面。</p></section>
<section class="ui-section"><h2>断网阅读</h2><p>可按题号搜索、展开提示和推导、查公式表及自检。教材印刷页码保留供核对纸书。</p></section>
</main></body></html>'''


def build(source, destination):
    archive = subprocess.check_output(['git','archive','--format=zip',CHECKED,'--',*ASSETS],cwd=source)
    with zipfile.ZipFile(io.BytesIO(archive)) as base, zipfile.ZipFile(destination,'w',zipfile.ZIP_DEFLATED) as out:
        shell = base.read('index.html').decode().replace('\r\n','\n')
        catalog = json.loads(CATALOG.search(shell)[2])
        publication = json.loads(base.read('class-homework.json'))
        mapping = {}
        for item in base.infolist():
            name = item.filename
            if item.is_dir() or name in ('index.html','class-homework.json'):
                continue
            data = base.read(item)
            if name.startswith('reader-assets/'):
                updated = payload_rewrite(data, not name.startswith('reader-assets/search/'))
                if updated != data:
                    digest = hashlib.sha256(updated).hexdigest()[:14]
                    path = re.sub(r'\.[0-9a-f]{14}\.js$', '.'+digest+'.js',name)
                    mapping[name.removeprefix('reader-assets/')] = path.removeprefix('reader-assets/')
                    data,name = updated,path
            if name.startswith('chapter-05/') and name.endswith('.html'):
                text = data.decode()
                text = re.sub(r'<link\b[^>]*href="\.\./tutor/[^"]+"[^>]*>', '', text)
                text = re.sub(r'<script\b[^>]*src="\.\./tutor/[^"]+"[^>]*></script>','',text)
                text = re.sub(r'<script\b[^>]*src="\.\./ui/reader-actions\.js[^"]*"[^>]*></script>','',text)
                text = sanitized_html(text)
                data=text.replace('href="../downloads.html"','href="../help.html"').encode()
            out.writestr(name,data)
        for card in catalog['cards']:
            card['file'] = mapping.get(card['file'],card['file'])
        for key,path in catalog['chapterFiles'].items():
            catalog['chapterFiles'][key]=mapping.get(path,path)
        out.writestr('index.html',refresh_shell(shell,catalog,publication).encode())
        out.writestr('class-homework.json',base.read('class-homework.json'))
        out.writestr('ui/homework.js',(HERE/'homework.js').read_bytes())
        out.writestr('help.html',HELP.encode())
    print('Packed lecture with',catalog['counts']['problems'],'problems and',len(publication['history'])+1,'public homework entries.')


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, required=True, help='Git checkout that contains the pinned public revision')
    parser.add_argument('--output', type=Path, default=Path('lecture.zip'))
    args = parser.parse_args()
    build(args.source,args.output)
