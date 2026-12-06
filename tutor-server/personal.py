"""Personal mechanics reader. Standard library only; keys live in this process."""
import base64
import hmac
import html
import ipaddress
import json
import mimetypes
import re
import secrets
import sys
import threading
import urllib.error
import urllib.request
import webbrowser
import zipfile
from dataclasses import dataclass, field
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Optional
from urllib.parse import parse_qs, quote, unquote, urlsplit

PUBLIC = 'https://zxztom.github.io'
BOOK = PUBLIC + '/mechanics-solutions/'
CAMPUS_URL = 'https://chat.ecnu.edu.cn/open/api/v1/chat/completions'
# Presets name the model separately from its credential: two use one campus token.
MODELS = {
    'ecnu': 'ecnu-max',
    'ecnuplus': 'ecnu-plus',
    'gemini': 'gemini-4-hydrogen',
    'geminiflash': 'gemini-3.8-flash',
    'deepseek': 'deepseek-flash',
    'bailian': 'qwen3.7-plus',
}
CHAT_ENDPOINTS = {
    'ecnu': CAMPUS_URL,
    'ecnuplus': CAMPUS_URL,
    'deepseek': 'https://api.deepseek.com/chat/completions',
    'bailian': 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
}
ACCOUNTS = ('ecnu', 'deepseek', 'bailian', 'gemini')
GOOGLE = ('gemini','geminiflash')
# Only advertise controls documented for this provider AND requested model.
EFFORT = {
    'ecnu':('off','low','high','max'), 'ecnuplus':('off','low','medium','xhigh'),
    'deepseek':('off','low','high','max'), 'bailian':('off','on'),
    'gemini':('low','medium','high','xhigh'), 'geminiflash':('low','medium','high'),
}
LEVEL_BUDGET={'off':8192,'default':8192,'on':16384,'low':16384,'medium':16384,
              'high':32768,'xhigh':32768,'max':32768}
ANSWER_LIMIT=64000

def options_for(provider, model):
    if provider in GOOGLE:
        return next((EFFORT[p] for p in GOOGLE if MODELS[p]==model),('default',))
    if provider in EFFORT and model==MODELS[provider]:return EFFORT[provider]
    return ('default',)

def default_effort(options):
    return 'off' if 'off' in options else 'medium' if 'medium' in options else 'default'

@dataclass(frozen=True)
class CustomModel:
    endpoint: str
    model: str
    key: str = field(repr=False)

@dataclass(frozen=True)
class Settings:
    keys: dict = field(default_factory=dict, repr=False)
    models: dict = field(default_factory=lambda: MODELS.copy())
    custom: Optional[CustomModel] = None
    revision: int = 0

    def available(self):
        return {**{p:bool(self.keys.get(account_for(p))) for p in MODELS}, 'custom':self.custom is not None}

    def model_ids(self):
        return {**self.models, **({'custom':self.custom.model} if self.custom else {})}

def chat_endpoint(raw):
    if len(raw)>1200 or not raw.isascii() or any(c.isspace() or ord(c)<33 or ord(c)>126 for c in raw) or any(c in raw for c in '\\?#%'):
        raise ValueError('Base URL 含有空格、查询参数或无效字符。请粘贴平台提供的接口根地址。')
    try:
        url=urlsplit(raw)
        host=url.hostname
        port=url.port
    except ValueError:
        raise ValueError('请检查 Base URL 的主机名、IPv6 方括号与端口号。') from None
    if not host or url.username is not None or url.password is not None or url.scheme not in ('https','http') or port == 0:
        raise ValueError('请输入完整的 https:// 接口地址；本机服务也可用 http://localhost:端口/v1。密钥应填在独立输入框中。')
    try:
        loopback=ipaddress.ip_address(host).is_loopback
    except ValueError:
        loopback=host=='localhost'
        if not re.fullmatch(r'[A-Za-z0-9.-]+',host):
            raise ValueError('Base URL 的主机名无效。') from None
    if url.scheme=='http' and not loopback:
        raise ValueError('远程平台须使用 HTTPS。本机模型可用 HTTP，例如 http://127.0.0.1:11434/v1。')
    if not re.fullmatch(r'(?:/[A-Za-z0-9._~!$&\x27()*+,;=:@-]+)*/?',url.path) or any(part in ('.','..') for part in url.path.split('/')):
        raise ValueError('请使用平台给出的 API 路径，不要加重复斜杠、查询参数或相对路径。')
    base=raw.rstrip('/')
    return base if base.endswith('/chat/completions') else base+'/chat/completions'

def checked_model(value):
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._:/@+-]{0,199}',value):
        raise ValueError('模型 ID 应是平台给出的英文标识，可含数字、斜杠、点号等符号。')
    return value

def checked_key(value):
    if value and (len(value)>500 or not value.isascii() or any(ord(c)<33 or ord(c)>126 for c in value)):
        raise ValueError('密钥含空格或无效字符，请复制完整的密钥值。')
    return value

def configure(form, current):
    def value(name): return form.get(name,[''])[0].strip()
    keys,models=current.keys.copy(),current.models.copy()
    for name in ACCOUNTS:
        if 'forget_'+name in form:
            keys.pop(name,None)
        elif value(name):
            if name=='gemini' and 'eligible' not in form:
                raise ValueError('请阅读并确认 Google 的使用条件，或仅填写其他平台的密钥。')
            keys[name]=checked_key(value(name))
    for name in MODELS:
        if 'model_'+name in form:
            chosen=value('model_'+name)
            if name in GOOGLE and chosen.startswith('models/'): chosen=chosen[7:]
            models[name]=checked_model(chosen or MODELS[name])
    custom=current.custom
    if 'forget_custom' in form:
        custom=None
    elif 'custom_base' in form:
        base,model,key=value('custom_base'),value('custom_model'),checked_key(value('custom_key'))
        if base or model or key:
            if not base or not model:
                raise ValueError('自定义接口需要同时填写 Base URL 和模型 ID。')
            endpoint=chat_endpoint(base)
            # Never reuse a secret after changing any part of its destination.
            if not key and custom and endpoint==custom.endpoint:
                key=custom.key
            custom=CustomModel(endpoint,checked_model(model),key)
        else:
            custom=None
    return Settings(keys,models,custom,current.revision+1)

def account_for(provider):
    return {'ecnuplus':'ecnu','geminiflash':'gemini'}.get(provider,provider)

PROMPT = '你是大学力学助教。用中文解释所问的一步，说明前提和符号，公式使用 LaTeX 的 \\( \\) 和 \\[ \\]。先核对学生指定的习题号、例题号和小问。题干、配图或解答跨页时，按印刷页码接续，遇到下一题要区分题目归属。说明所据印刷页码，只引用随题提供的文字或图。OCR 可能错认符号和上下标，请对照所附原图；若无法确定归属或缺少推导，指出需要哪页或哪一步。把选区当作学习材料。'
HEAD = '''<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>个人接口 · 力学答疑</title><link rel="stylesheet" href="/book/ui/reader.css"><style>
*{box-sizing:border-box}body{max-width:45rem;margin:0 auto;padding:clamp(24px,4vw,48px) 18px;background:#f5f6f2;color:#1f3633;font:16px/1.65 system-ui,"Microsoft YaHei",sans-serif}h1,h2{font-family:var(--ui-heading,serif);line-height:1.35;color:#193d37}h1{font-size:clamp(27px,5vw,36px);margin:0}p{margin:8px 0 15px}a{color:#15655c;text-underline-offset:.22em}form{margin:14px 0}fieldset,details.box{min-width:0;background:#fff;border:1px solid #c7d7d0;border-radius:12px;padding:13px 17px 17px;margin:15px 0}fieldset:target{outline:2px solid #267568;outline-offset:2px}legend,summary{font-weight:680;color:#234d45}summary{cursor:pointer}legend{padding:0 6px}label,small{display:block}small,.hint{font-size:.9rem;color:#455f58}input,button{font:inherit}input:not([type=checkbox]){width:100%;border:1px solid #92aba2;border-radius:7px;margin:4px 0 8px;padding:8px 10px;color:inherit;background:#fff}input[type=checkbox]{margin:7px 6px 0 0}button,.action{display:inline-block;background:#14675f;border:0;border-radius:8px;padding:10px 17px;color:white;text-decoration:none;font-weight:620;cursor:pointer}code{overflow-wrap:anywhere;background:#e8efeb;border-radius:5px;padding:3px 5px}p[role=alert]{color:#8c3017;background:#fff1e7;padding:10px 14px;border-radius:6px}nav{display:flex;gap:8px 16px;flex-wrap:wrap}nav a{white-space:nowrap}.ready{color:#226a49;font-size:.85rem}.advanced{margin-top:8px}.advanced>div{padding:8px 0 0}details.box summary{margin:0}.pair{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.pair code{user-select:all}.pair button{padding:5px 10px}.secondary{color:#345c53;background:#e4ede8}output{overflow-wrap:anywhere}
</style></head><body>'''
PLATFORMS = {
    'ecnu': ('华师大 ChatECNU', '校园令牌', 'https://aiconsole.ecnu.edu.cn/#/api-key', '一枚校园令牌可选择 DeepSeek 或千问。'),
    'deepseek': ('DeepSeek 开放平台', 'DeepSeek 官方 API Key', 'https://platform.deepseek.com/api_keys', '使用 DeepSeek 开放平台账号的余额。'),
    'bailian': ('阿里云百炼 · 北京', '北京地域的百炼 API Key', 'https://help.aliyun.com/zh/model-studio/get-api-key', '请使用华北 2（北京）业务空间的密钥。'),
    'gemini': ('Google AI Studio', 'Google API Key', 'https://aistudio.google.com/apikey', '一枚密钥可使用 Gemini 4 Hydrogen 和 Gemini 3.8 Flash。Google 未向中国大陆提供 Gemini API。项目和模型权限由 Google 决定。'),
}
CUSTOM_SCRIPT = '''<script>
const base=document.querySelector('[name=custom_base]'), secret=document.querySelector('[name=custom_key]'), target=document.querySelector('#destination');
function showTarget(){const raw=base.value.trim().replace(/\\/+$/,'');target.textContent=raw?(raw.endsWith('/chat/completions')?raw:raw+'/chat/completions'):'填写 Base URL 后显示';}
base.addEventListener('input',()=>{secret.value='';showTarget();});showTarget();
</script>'''

def setup_html(settings, error='', draft=None):
    # Keep failed non-secret inputs editable; password fields are always blank.
    draft=draft or {}
    def form_value(name, fallback): return html.escape(draft.get(name,[fallback])[0],quote=True)
    parts=[HEAD,'<main><h1>使用自己的 API</h1><p>挑一个平台，粘贴密钥，再点底部「保存到本次会话」。设置保存在本机阅读器的进程内，退出后清除。已经设置的平台可留空沿用密钥。</p>']
    if error: parts.append('<p role="alert">'+html.escape(error)+'</p>')
    parts.append('<nav aria-label="选择平台"><a href="#campus">华师大</a><a href="#deepseek">DeepSeek</a><a href="#bailian">百炼</a><a href="#google">Google</a><a href="#custom">自定义 / 本机模型</a></nav><form method="post" action="/configure" autocomplete="off">')
    parts.append(f'<input type="hidden" name="settings_revision" value="{settings.revision}">')
    for name,(title,label,link,hint) in PLATFORMS.items():
        anchor={'ecnu':'campus','gemini':'google'}.get(name,name)
        ids=[p for p in MODELS if account_for(p)==name]
        saved=bool(settings.keys.get(name))
        badge=' <span class="ready">本次已设置</span>' if saved else ''
        parts.append(f'<fieldset id="{anchor}"><legend>{title}{badge}</legend><small>{hint} <a href="{link}" target="_blank" rel="noreferrer">申请密钥或查看权限</a></small><label>{label}<input type="password" name="{name}" maxlength="500" autocomplete="off" spellcheck="false"></label>')
        if name=='gemini':
            parts.append('<label class="hint"><input type="checkbox" name="eligible"> 我已满 18 岁，了解<a href="https://aistudio.google.com/docs/available-regions" target="_blank" rel="noreferrer">适用地区</a>并同意 <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer">Gemini API 条款</a>。</label>')
        parts.append('<details class="advanced"><summary>模型 ID · '+html.escape(' / '.join(settings.models[p] for p in ids))+'</summary><div><small>通常保留默认值。若账号开放了其他模型，可填平台模型列表中的完整 ID。清空后恢复默认值。</small>')
        for p in ids:
            caption={'ecnu':'校园 DeepSeek 栏','ecnuplus':'校园千问栏','gemini':'Hydrogen 栏','geminiflash':'Gemini Flash 栏'}.get(p,title)
            parts.append(f'<label>{caption}的模型 ID<input type="text" name="model_{p}" value="{form_value("model_"+p,settings.models[p])}" placeholder="{MODELS[p]}" maxlength="200" spellcheck="false"></label>')
        parts.append('</div></details>')
        if saved: parts.append(f'<label class="hint"><input type="checkbox" name="forget_{name}"> 清除本次{title}密钥</label>')
        parts.append('</fieldset>')
    custom=settings.custom
    base=custom.endpoint[:-len('/chat/completions')] if custom else ''
    badge=' <span class="ready">本次已设置</span>' if custom else ''
    parts.append(f'''<fieldset id="custom"><legend>自定义 OpenAI 兼容接口{badge}</legend>
<small>适用于提供 Chat Completions 的服务，也可以连接本机运行的模型。密钥和选中的学习材料只随提问发送到下面的地址。</small>
<label>Base URL<input name="custom_base" type="url" maxlength="1200" placeholder="http://127.0.0.1:11434/v1" value="{form_value('custom_base',base)}" spellcheck="false"></label>
<label>模型 ID<input name="custom_model" type="text" maxlength="200" placeholder="填写平台提供或已在本机下载的模型 ID" value="{form_value('custom_model',custom.model if custom else '')}" spellcheck="false"></label>
<label>该地址的 API Key（可选）<input name="custom_key" type="password" maxlength="500" autocomplete="off" spellcheck="false"></label><small>本机服务允许免密时可以留空。更换地址后，请重新填写新地址的密钥。读图还需要选用支持图片输入的模型。</small>
<small>提问将发送至 <output id="destination"></output></small>''')
    if custom: parts.append('<label class="hint"><input type="checkbox" name="forget_custom"> 清除这个自定义接口及其密钥</label>')
    parts.append('</fieldset><button>保存到本次会话</button></form>')
    if any(settings.available().values()):
        parts.append('<p><a href="/ready">继续使用已设置的接口</a></p><form method="post" action="/quit"><button class="secondary">清除密钥并退出</button></form>')
    parts.append('<a href="/book/tutor/guide.html">查看完整申请与连接指南</a></main>'+CUSTOM_SCRIPT+'</body></html>')
    return ''.join(parts)

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None

def call_model(x, settings):
    prompt = '阅读位置：'+x['page']+'\n讲义选区：'+x['quote']+'\n学生问题：'+x['question']
    history = x.get('history', [])
    img = x.get('image', '')
    provider = x['provider']
    if provider=='custom':
        profile=settings.custom
        if profile is None: raise ValueError()
        key, model, url = profile.key, profile.model, profile.endpoint
    else:
        key=settings.keys[account_for(provider)]
        model=settings.models[provider]
        url=CHAT_ENDPOINTS.get(provider)
    options=options_for(provider,model)
    level=x.get('thinkingLevel',default_effort(options))
    budget=LEVEL_BUDGET[level]
    if url:
        content = [{'type':'text','text':prompt},{'type':'image_url','image_url':{'url':img}}] if img else prompt
        body = {'model':model,'max_tokens':budget,'messages':[{'role':'system','content':PROMPT}, *[{'role':m['role'],'content':m['text']} for m in history], {'role':'user','content':content}]}
        if provider in ('ecnu','ecnuplus','deepseek') and level!='default':
            body['thinking']={'type':'disabled' if level=='off' else 'enabled'}
            if level!='off': body['reasoning_effort']=level
        elif provider=='bailian' and level!='default':
            body['enable_thinking']=level=='on'
        headers={'Authorization':'Bearer '+key} if key else {}
    else:
        parts = []
        if history:
            prior = [{'role':m['role'],'text':m['text']} for m in history]
            parts.append({'text':'以下是先前对话的文字记录，供理解本次追问时参考。\n'+json.dumps(prior, ensure_ascii=False)})
        parts.append({'text':prompt})
        if img:
            parts.append({'inlineData':{'mimeType':'image/jpeg','data':img.split(',',1)[1]}})
        generation={'maxOutputTokens':budget}
        if level!='default': generation['thinkingConfig']={'thinkingLevel':level.upper()}
        body={'systemInstruction':{'parts':[{'text':PROMPT}]},
              'generationConfig':generation,
              'contents':[{'role':'user','parts':parts}]}
        url='https://generativelanguage.googleapis.com/v1beta/models/'+quote(model,safe='')+':generateContent'
        headers={'x-goog-api-key':key}
    headers['Content-Type']='application/json'
    request=urllib.request.Request(url,json.dumps(body).encode(),headers)
    handlers=[NoRedirect()]
    if provider=='custom' and urlsplit(url).scheme=='http':
        handlers.append(urllib.request.ProxyHandler({}))
    with urllib.request.build_opener(*handlers).open(request, timeout=180) as response:
        data=json.loads(response.read(2_000_000))
    if provider in GOOGLE:
        candidate=(data.get('candidates') or [{}])[0]
        answer='\n'.join(p['text'] for p in candidate.get('content',{}).get('parts',[]) if p.get('text') and not p.get('thought'))
        finish=candidate.get('finishReason','')
    else:
        choice=data['choices'][0]
        answer=choice.get('message',{}).get('content') or ''
        finish=choice.get('finish_reason','')
    if not isinstance(answer,str): raise ValueError()
    truncated=finish in ('length','MAX_TOKENS')
    if len(answer)>ANSWER_LIMIT:
        answer=answer[:ANSWER_LIMIT]
        truncated,finish=True,'reader_limit'
    # Keep untrusted custom responses and hidden reasoning out of error messages.
    reason=finish if finish in ('length','MAX_TOKENS','reader_limit','stop','STOP') else 'other'
    result={'model':model,'truncated':truncated,'finishReason':reason}
    if answer.strip(): result['answer']=answer
    elif truncated: result['error']='这次输出额度已耗尽，模型未返回可显示的正文。请降低思考强度，或只问其中一步。'
    else: result['error']='模型没有返回可显示的解答，请检查权限或缩小问题范围后重试。'
    return result

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def send(self, status, body=b'', mime='application/json; charset=utf-8', extra=None):
        if isinstance(body,dict): body=json.dumps(body,ensure_ascii=False)
        if isinstance(body,str): body=body.encode()
        self.send_response(status)
        self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(len(body)))
        self.send_header('Cache-Control','no-store')
        self.send_header('Referrer-Policy','same-origin')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('X-Content-Type-Options','nosniff')
        for k,v in (extra or {}).items(): self.send_header(k,v)
        if self.headers.get('Origin')==PUBLIC and self.path in ('/ask','/status'):
            self.send_header('Access-Control-Allow-Origin',PUBLIC)
            self.send_header('Access-Control-Allow-Headers','Content-Type, X-Reader-Session')
            self.send_header('Access-Control-Allow-Methods','POST, GET, OPTIONS')
            self.send_header('Access-Control-Allow-Private-Network','true')
            self.send_header('Vary','Origin')
        self.end_headers()
        self.wfile.write(body)

    def valid_host(self):
        return self.headers.get('Host')==self.server.address

    def visitor(self):
        return self.valid_host() and hmac.compare_digest(self.headers.get('Cookie','').split('study_session=')[-1].split(';')[0],self.server.session)

    def api_allowed(self):
        origin=self.headers.get('Origin','')
        if origin==PUBLIC:
            return self.valid_host() and hmac.compare_digest(self.headers.get('X-Reader-Session',''), self.server.pair)
        return self.visitor() and origin in ('', 'http://'+self.server.address)

    def do_OPTIONS(self):
        if not self.valid_host() or self.headers.get('Origin')!=PUBLIC or self.path not in ('/ask','/status'):
            return self.send(403)
        self.send(204)

    def do_GET(self):
        if not self.valid_host(): return self.send(403)
        path=unquote(urlsplit(self.path).path)
        if path=='/start/'+self.server.session:
            return self.send(303,extra={'Location':'/setup','Set-Cookie':'study_session='+self.server.session+'; HttpOnly; SameSite=Lax; Path=/'})
        if path=='/status' and self.api_allowed():
            settings=self.server.settings
            models=settings.model_ids()
            levels={p:options_for(p,m) for p,m in models.items()}
            return self.send(200,{'personal':True,'providers':settings.available(),'models':models,'settingsRevision':settings.revision,
                                  'thinkingLevels':levels,'thinkingDefaults':{p:default_effort(opts) for p,opts in levels.items()}})
        if not self.visitor():return self.send(403,{'error':'请从本机助教窗口打开页面。'})
        if path=='/setup':
            return self.send(200,setup_html(self.server.settings),'text/html; charset=utf-8')
        if path=='/ready':
            pairing=str(self.server.server_port)+'.'+self.server.pair
            body=HEAD+f'''<main><h1>已保存到本机</h1><p>打开讲义，在 AI 助教中选择刚刚设置的模型，试问「质量和重量有什么区别？」</p><p><a class="action" href="/book/index.html">打开本机讲义</a></p>
<p><a href="{BOOK}index.html#tutor-pair={pairing}" target="_blank" rel="noreferrer">在公开讲义使用我的接口</a>。若浏览器询问是否允许访问本地网络，请选择允许。也可以直接用上面的本机讲义。</p>
<details class="box"><summary>在已经打开的讲义中手动连接</summary><p>在讲义的助教设置中点「连接本机」，粘贴这次启动的连接码。请只在自己的浏览器使用。</p><div class="pair"><code>{pairing}</code><button class="secondary" type="button" id="copy">复制连接码</button></div></details>
<p><a href="/setup">更改接口与密钥</a></p><form method="post" action="/quit"><button class="secondary">清除密钥并退出</button></form></main>
<script>document.querySelector('#copy').onclick=async function(){{let code=document.querySelector('code');try{{await navigator.clipboard.writeText(code.textContent);this.textContent='已复制';}}catch{{let range=document.createRange();range.selectNodeContents(code);let selection=getSelection();selection.removeAllRanges();selection.addRange(range);this.textContent='已选中，请手动复制';}}}};</script></body></html>'''
            return self.send(200,body,'text/html; charset=utf-8')
        if path.startswith('/book/'):
            name=path[6:] or 'index.html'
            if '..' in name or '\\' in name or name.startswith('/'):return self.send(404)
            try: data=self.server.book.read(name)
            except KeyError:return self.send(404)
            return self.send(200,data,mimetypes.guess_type(name)[0] or 'application/octet-stream')
        self.send(404)

    def do_POST(self):
        if not self.valid_host():return self.send(403)
        try: size=int(self.headers.get('Content-Length','0'))
        except ValueError:return self.send(400)
        if not 0<=size<=640000:return self.send(413)
        local=self.visitor() and self.headers.get('Origin')=='http://'+self.server.address
        if self.path in ('/configure','/quit'):
            if not local:return self.send(403)
            if self.path=='/quit':
                with self.server.settings_lock:
                    self.server.settings=Settings()
                self.send(200,'个人密钥已清除，可以关闭本页。','text/plain; charset=utf-8')
                threading.Thread(target=self.server.shutdown,daemon=True).start();return
            if size>9000:return self.send(413)
            if self.headers.get_content_type()!='application/x-www-form-urlencoded':return self.send(415)
            form={}
            try:
                form=parse_qs(self.rfile.read(size).decode(),keep_blank_values=True,max_num_fields=30)
                with self.server.settings_lock:
                    if 'settings_revision' in form and form['settings_revision']!=[str(self.server.settings.revision)]:
                        page=setup_html(self.server.settings,'另一页已更改设置。已载入最新设置，请核对后再保存。')
                        return self.send(409,page,'text/html; charset=utf-8')
                    settings=configure(form,self.server.settings)
                    if not any(settings.available().values()) and not any(self.server.settings.available().values()):
                        raise ValueError('请填写一家平台密钥，或在自定义接口里填入 Base URL 与模型 ID。')
                    self.server.settings=settings
            except (ValueError,UnicodeError) as err:
                reason=str(err) if type(err) is ValueError else '请检查输入后重试。'
                return self.send(400,setup_html(self.server.settings,reason,form),'text/html; charset=utf-8')
            return self.send(303,extra={'Location':'/ready' if any(settings.available().values()) else '/setup'})
        if self.path!='/ask' or not self.api_allowed():return self.send(403,{'error':'请重新连接本机助教。'})
        try:
            x=json.loads(self.rfile.read(size))
            if not isinstance(x,dict) or x.get('provider') not in (*MODELS,'custom'):raise ValueError()
            if not all(isinstance(x.get(k),str) and len(x[k])<=n for k,n in [('question',1600),('quote',12000),('page',250)]) or not x['question'].strip():raise ValueError()
            hist=x.get('history',[])
            if not isinstance(hist,list) or len(hist)>4 or any(not isinstance(m,dict) or m.get('role') not in ('user','assistant') or not isinstance(m.get('text'),str) or len(m['text'])>2400 for m in hist):raise ValueError()
            img=x.get('image','')
            if img and (not isinstance(img,str) or len(img)>500000 or not img.startswith('data:image/jpeg;base64,') or not base64.b64decode(img[23:],validate=True).startswith(b'\xff\xd8')):raise ValueError()
        except (ValueError,TypeError,KeyError):return self.send(400,{'error':'问题格式不正确，请重新选择讲义内容。'})
        settings=self.server.settings
        if 'settingsRevision' in x and x['settingsRevision']!=settings.revision:
            return self.send(409,{'error':'本机接口刚刚更改。请核对当前模型，再发送这道题。'})
        if not settings.available()[x['provider']]:return self.send(403,{'error':'本次尚未设置这个个人接口，请打开本机设置。'})
        model=settings.model_ids()[x['provider']]
        if 'thinkingLevel' in x and x['thinkingLevel'] not in options_for(x['provider'],model):
            return self.send(400,{'error':'这个模型不支持所选思考档位，请重新选择。'})
        try:
            reply=call_model(x,settings)
            self.send(200 if 'answer' in reply else 502,reply)
        except urllib.error.HTTPError as err:
            messages={401:'密钥无效或已过期，请回到本机设置更换。',403:'模型平台拒绝访问，请检查密钥权限、项目和服务地区。',404:'你的项目暂时无法调用这个模型，请检查模型权限。',429:'个人额度或请求频率达到平台限制，请到自己的平台查看用量。'}
            if 300<=err.code<400:
                return self.send(502,{'error':'平台要求跳转到另一个地址，本机阅读器已停止发送。请核对最终 API 地址。'})
            if x['provider']=='custom' and img and err.code in (400,415,422):
                return self.send(err.code,{'error':'接口未接受这次带图提问。请检查模型是否支持图片，或清除框选图后只用文字重试。'})
            self.send(err.code,{'error':messages.get(err.code,'模型未完成请求，请检查模型 ID 与平台状态。')})
        except (OSError,ValueError,KeyError,IndexError,TypeError,AttributeError):
            self.send(502,{'error':'这次没有收到解答。请检查电脑能否打开所选平台，或稍后重试。'})

def main():
    folder=Path(sys.executable if getattr(sys,'frozen',False) else __file__).resolve().parent
    with zipfile.ZipFile(folder/'reader.zip') as book, ThreadingHTTPServer(('127.0.0.1',0),Handler) as server:
        server.book=book
        server.settings=Settings()
        server.settings_lock=threading.Lock()
        server.session=secrets.token_urlsafe(32)
        server.pair=secrets.token_urlsafe(24)
        server.address='127.0.0.1:'+str(server.server_port)
        url='http://'+server.address+'/start/'+server.session
        print('力学个人助教已启动。请保持这个窗口打开。浏览器没有自动打开时，复制下面的网址到地址栏。',flush=True)
        print(url,flush=True)
        if '--no-open' not in sys.argv[1:]:
            webbrowser.open(url)
        try:server.serve_forever()
        except KeyboardInterrupt:pass
        finally:server.settings=Settings()

if __name__=='__main__':main()
