"""Personal mechanics reader. Standard library only; keys live in this process."""
import base64
import hmac
import json
import mimetypes
import secrets
import sys
import threading
import urllib.error
import urllib.request
import webbrowser
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

PUBLIC = 'https://zxztom.github.io'
BOOK = PUBLIC + '/mechanics-solutions/'
CAMPUS_URL = 'https://chat.ecnu.edu.cn/open/api/v1/chat/completions'
# Presets name the model separately from its credential: two use one campus token.
MODELS = {
    'ecnu': 'ecnu-max',
    'ecnuplus': 'ecnu-plus',
    'gemini': 'gemini-4-hydrogen',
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

def account_for(provider):
    return 'ecnu' if provider == 'ecnuplus' else provider

PROMPT = '你是大学力学助教。用中文解释所问的一步，说明前提和符号，公式使用 LaTeX 的 \\( \\) 和 \\[ \\]。先核对学生指定的习题号、例题号和小问。题干、配图或解答跨页时，按印刷页码接续，遇到下一题要区分题目归属。说明所据印刷页码，只引用随题提供的文字或图。OCR 可能错认符号和上下标，请对照所附原图；若无法确定归属或缺少推导，指出需要哪页或哪一步。把选区当作学习材料。'
SETUP = '''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>个人额度 · 力学答疑</title>
<link rel="stylesheet" href="/book/ui/reader.css"><style>
body{max-width:43rem;margin:0 auto;padding:clamp(24px,5vw,60px) 18px;background:#f4f7f4;color:#183b40;font:16px/1.7 system-ui,"Microsoft YaHei",sans-serif}h1{font:700 clamp(26px,5vw,34px)/1.4 var(--ui-heading,serif);margin:0 0 12px}a{color:#14675f;text-underline-offset:.23em}form{margin:16px 0}fieldset,details{min-width:0;background:#fff;border:1px solid #c6d9d0;border-radius:12px;padding:12px 17px 17px;margin:14px 0}legend,summary{font-weight:650;color:#244c45}summary{cursor:pointer}legend{padding:0 6px}label,small{display:block}small{color:#425e59;margin-bottom:9px}input,button{font:inherit}input[type=password]{width:100%;box-sizing:border-box;border:1px solid #92aba2;border-radius:7px;margin-top:4px;padding:8px 10px}input[type=checkbox]{margin:10px 7px 0 0}button{background:#14675f;border:0;border-radius:8px;padding:11px 18px;color:white;font-weight:600;cursor:pointer}code{overflow-wrap:anywhere;background:#e7efea;border-radius:5px;padding:4px 7px}p[role=alert]{color:#8f3418;background:#fff1e7;padding:8px 12px;border-radius:6px}
</style>
<h1>使用我自己的模型额度</h1><p>把你已有的密钥填入对应平台即可。留空会保留该平台本次已填写的密钥。退出程序时所有密钥一同清除。</p>
<form method="post" action="/configure" autocomplete="off">
<fieldset><legend>华师大 ChatECNU</legend><small>一枚校园令牌可选 DeepSeek-V4.1-Flash-1017（ecnu-max）和 Qwen3.8-Flash-Next（ecnu-plus）。</small><label>校园令牌<input type="password" name="ecnu" maxlength="500" autocomplete="off" spellcheck="false"></label></fieldset>
<fieldset><legend>DeepSeek 开放平台</legend><small>DeepSeek-V4.1-Flash-1017 · deepseek-flash</small><label>DeepSeek 官方 API Key<input type="password" name="deepseek" maxlength="500" autocomplete="off" spellcheck="false"></label></fieldset>
<fieldset><legend>阿里云百炼 · 北京</legend><small>Qwen3.7-Plus · qwen3.7-plus</small><label>北京地域的百炼 API Key<input type="password" name="bailian" maxlength="500" autocomplete="off" spellcheck="false"></label></fieldset>
<fieldset><legend>Google AI Studio</legend><small>Gemini 4 Hydrogen · gemini-4-hydrogen</small><label>Google API Key<input type="password" name="gemini" maxlength="500" autocomplete="off" spellcheck="false"></label><label><input type="checkbox" name="eligible"> 我已满 18 岁，当前位于 Google 支持地区，并同意 Gemini API 条款。</label></fieldset>
<button>保存到本次会话</button></form><a href="https://zxztom.github.io/mechanics-solutions/tutor/guide.html" target="_blank" rel="noreferrer">查看个人密钥申请步骤</a></html>'''

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None

def call_model(x, key):
    prompt = '阅读位置：'+x['page']+'\n讲义选区：'+x['quote']+'\n学生问题：'+x['question']
    history = x.get('history', [])
    img = x.get('image', '')
    provider = x['provider']
    model = MODELS[provider]
    if provider in CHAT_ENDPOINTS:
        content = [{'type':'text','text':prompt},{'type':'image_url','image_url':{'url':img}}] if img else prompt
        body = {'model':model,'max_tokens':1800,'messages':[{'role':'system','content':PROMPT}, *[{'role':m['role'],'content':m['text']} for m in history], {'role':'user','content':content}]}
        if provider == 'deepseek':
            body['thinking'] = {'type':'disabled'}
        elif provider == 'bailian':
            body['enable_thinking'] = False
        url=CHAT_ENDPOINTS[provider]
        headers={'Authorization':'Bearer '+key}
    else:
        parts = []
        if history:
            prior = [{'role':m['role'],'text':m['text']} for m in history]
            parts.append({'text':'以下是先前对话的文字记录，供理解本次追问时参考。\n'+json.dumps(prior, ensure_ascii=False)})
        parts.append({'text':prompt})
        if img:
            parts.append({'inlineData':{'mimeType':'image/jpeg','data':img.split(',',1)[1]}})
        body={'systemInstruction':{'parts':[{'text':PROMPT}]},
              'generationConfig':{'thinkingConfig':{'thinkingLevel':'MEDIUM'},'maxOutputTokens':8192},
              'contents':[{'role':'user','parts':parts}]}
        url='https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent'
        headers={'x-goog-api-key':key}
    headers['Content-Type']='application/json'
    request=urllib.request.Request(url,json.dumps(body).encode(),headers)
    with urllib.request.build_opener(NoRedirect()).open(request, timeout=55) as response:
        data=json.loads(response.read(2_000_000))
    if provider in CHAT_ENDPOINTS:
        return data['choices'][0]['message']['content']
    candidate = data['candidates'][0]
    answer = '\n'.join(p['text'] for p in candidate.get('content',{}).get('parts',[]) if p.get('text') and not p.get('thought')).strip()
    if candidate.get('finishReason') == 'MAX_TOKENS':
        note = '本次回答已达到输出上限。可以指定想继续讲解的步骤，或把问题拆成两问。'
        return answer[:20000-len(note)-2]+'\n\n'+note if answer else note
    return answer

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
            return self.send(303,extra={'Location':'/setup','Set-Cookie':'study_session='+self.server.session+'; HttpOnly; SameSite=Strict; Path=/'})
        if path=='/status' and self.api_allowed():
            available={p:bool(self.server.keys.get(account_for(p))) for p in MODELS}
            return self.send(200,{'personal':True,'providers':available,'models':MODELS})
        if not self.visitor():return self.send(403,{'error':'请从本机助教窗口打开页面。'})
        if path=='/setup':
            controls='<p><a href="/ready">继续使用本次密钥</a></p><form method="post" action="/quit"><button>清除密钥并退出</button></form>' if any(self.server.keys.values()) else ''
            return self.send(200,SETUP.replace('</html>',controls+'</html>'),'text/html; charset=utf-8')
        if path=='/ready':
            pairing=str(self.server.server_port)+'.'+self.server.pair
            body=SETUP.split('<h1>')[0]+'''<h1>已保存到本机，开始提问</h1><p><a href="/book/index.html">打开本机讲义，点右下角助教</a>。输入“质量和重量有什么区别？”并点「提问」。收到解释就说明个人 API 已接通。</p>
<details><summary>我想继续用已经打开的 GitHub 讲义</summary><p>在原网页点助教，再点「连接本机」；复制下面的临时连接码，粘贴后连接。若浏览器阻止访问本机，请使用上面的本机讲义。</p><code>'''+pairing+'''</code></details><p><a href="/setup">更换本次密钥</a></p><form method="post" action="/quit"><button>清除密钥并退出</button></form>'''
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
                self.server.keys.clear()
                self.send(200,'个人密钥已清除，可以关闭本页。','text/plain; charset=utf-8')
                threading.Thread(target=self.server.shutdown,daemon=True).start();return
            form=parse_qs(self.rfile.read(size).decode())
            incoming={p:form.get(p,[''])[0].strip() for p in ACCOUNTS}
            keys={p:incoming[p] or self.server.keys.get(p,'') for p in ACCOUNTS}
            reason=''
            if not any(keys.values()):reason='请至少填写一家密钥。'
            elif incoming['gemini'] and 'eligible' not in form:reason='请确认 Gemini 的地区和年龄条件，或仅填写其他平台的密钥。'
            elif any(k and (len(k)>500 or not k.isascii() or any(ord(c)<33 or ord(c)>126 for c in k)) for k in keys.values()):reason='密钥含空格或无效字符，请复制完整的密钥值。'
            if reason:return self.send(400,SETUP.replace('<h1>', '<p role="alert">'+reason+'</p><h1>',1),'text/html; charset=utf-8')
            self.server.keys=keys
            return self.send(303,extra={'Location':'/ready'})
        if self.path!='/ask' or not self.api_allowed():return self.send(403,{'error':'请重新连接本机助教。'})
        try:
            x=json.loads(self.rfile.read(size))
            if not isinstance(x,dict) or x.get('provider') not in MODELS:raise ValueError()
            if not all(isinstance(x.get(k),str) and len(x[k])<=n for k,n in [('question',1600),('quote',12000),('page',250)]) or not x['question'].strip():raise ValueError()
            hist=x.get('history',[])
            if not isinstance(hist,list) or len(hist)>4 or any(not isinstance(m,dict) or m.get('role') not in ('user','assistant') or not isinstance(m.get('text'),str) or len(m['text'])>2400 for m in hist):raise ValueError()
            img=x.get('image','')
            if img and (not isinstance(img,str) or len(img)>500000 or not img.startswith('data:image/jpeg;base64,') or not base64.b64decode(img[23:],validate=True).startswith(b'\xff\xd8')):raise ValueError()
        except (ValueError,TypeError,KeyError):return self.send(400,{'error':'问题格式不正确，请重新选择讲义内容。'})
        key=self.server.keys.get(account_for(x['provider']))
        if not key:return self.send(403,{'error':'本次尚未设置这家模型的个人密钥。'})
        try:
            answer=call_model(x,key)
            if not isinstance(answer,str) or not answer.strip():raise ValueError()
            self.send(200,{'answer':answer[:20000],'model':MODELS[x['provider']]})
        except urllib.error.HTTPError as err:
            messages={401:'密钥无效或已过期，请回到本机设置更换。',403:'模型平台拒绝访问，请检查密钥权限、项目和服务地区。',404:'你的项目暂时无法调用这个模型，请检查模型权限。',429:'个人额度或请求频率达到平台限制，请到自己的平台查看用量。'}
            self.send(err.code,{'error':messages.get(err.code,'模型未完成请求，请检查平台状态后重试。')})
        except (OSError,ValueError,KeyError,IndexError):
            self.send(502,{'error':'这次没有收到解答。请检查电脑能否打开所选平台，或稍后重试。'})

def main():
    folder=Path(sys.executable if getattr(sys,'frozen',False) else __file__).resolve().parent
    with zipfile.ZipFile(folder/'reader.zip') as book, ThreadingHTTPServer(('127.0.0.1',0),Handler) as server:
        server.book=book
        server.keys={account:'' for account in ACCOUNTS}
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
        finally:server.keys.clear()

if __name__=='__main__':main()
