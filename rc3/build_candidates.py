"""Build the standalone Reader and combined Windows candidates from reviewed input."""
import argparse
from copy import copy
from html import escape
import hashlib
from io import BytesIO
import re
import zipfile
from pathlib import Path, PurePosixPath

HERE = Path(__file__).resolve().parent
COMBINED_SHA = '6cd7d0649d87a442b959f255809e54cf46fe467ecdfd0e873cbb3b20bc5d5406'
LECTURE_SHA = 'a6c34577746e101c33e85afa522f999e3f247959df51d4a54c50583ecff9d564'
VERSION = 'RC3'

SETTINGS = '''<div class="hw-site-settings">
  <div class="hw-site-actions">
    <label><input type="checkbox" id="class-homework-website" aria-describedby="class-homework-sync-help" disabled> 从班级网站同步作业</label>
    <button type="button" id="class-homework-sync" hidden>立即同步</button>
  </div>
  <p id="class-homework-sync-help">可选，默认关闭。开启后在上海时间周一、周五 00:30 左右核对；没开讲义时，下次打开补查。</p>
  <p id="class-homework-sync-status" role="status"></p>
  <p id="class-homework-action-note" role="status"></p>
</div>'''

STYLE = '''
#class-homework .hw-site-settings{margin-top:12px;padding:10px 12px;border:1px solid var(--hw-line);border-radius:8px;background:white}
.hw-site-actions{display:flex;align-items:center;gap:6px 12px;flex-wrap:wrap}
.hw-site-actions label{display:flex;align-items:center;gap:5px;font-weight:600}
.hw-site-actions input{accent-color:var(--hw-accent);width:16px;height:16px}
#class-homework-sync{padding:4px 9px;border:1px solid var(--hw-line);border-radius:6px;color:var(--hw-accent);background:white;min-height:32px}
#class-homework-sync:disabled{opacity:.65}
#class-homework-sync[hidden]{display:none}
#class-homework .hw-site-settings p{margin:4px 0 0;color:var(--hw-muted);font-size:13px;line-height:1.45}
#class-homework .hw-site-settings p:empty{display:none}
'''

READER_NOTES = [
    ('启动讲义', '完整解压后，打开 MechanicsClass.exe。整包里也可双击 Start-Classroom.cmd，同样只启动讲义。讲义会在浏览器打开，请保留启动窗口。'),
    ('不用消息清单，也能读', '所有讲解可以断网读。首页可按题号打开讲解。没有其他作业来源时，显示随包附带的作业快照。'),
    ('可选：从班级网站同步作业', '首页「今日作业」下勾选「从班级网站同步作业」。默认关闭，不会访问外网。开启后会首次核对，随后在上海时间周一、周五 00:30 左右核对。如果那时没开，下次打开时补查。需要马上更新，就点「立即同步」。关闭开关后，不再请求网站，也不会把之前的官网缓存作为当前作业。'),
    ('可选：使用本机清单', '另开课讯清单，按清单的提示手动采集。讲义只读取清单已在同一台电脑生成的作业记录，点击「刷新作业」也能立即核对本机记录。无须联网，讲义不会启动课讯清单，不会读取账号、令牌或通知原页。'),
    ('作业按什么顺序显示', '优先显示次数最大的作业。同一第几次作业，本机清单优先于网站，网站优先于随包快照。网站同一次的更正接受不旧的网页版本；如果网站未提供版本时间，以本次成功读到的内容为准。相同次数只保留一条，仍会合并不同次数的历史。请求失败时保留上次可用的记录，不代表没有新作业。'),
    ('网站同步范围', '只读取班级网站公开的作业 JSON，不登录学校网站，不上传本机文件或账号信息，不设置开机自启。关闭讲义的启动窗口即可停止。'),
]
COMBINED_NOTES = [
    ('两个程序，两个入口', '完整解压后，双击 Start-Classroom.cmd 只启动力学讲义。需要作业通知清单时，另行双击 Start-Checklist.cmd。只用讲义不需要安装或登录清单，可以把 Reader 文件夹单独拿走。'),
    ('课讯清单（可选）', '清单需要 Microsoft Edge WebView2 Runtime。采集时用自己的账号登录清单内的学校官方学习通页面，打开力学课程作业通知详情，再点「采集当前详情」。只有清单写出本机作业记录后，讲义才会读到。ChatECNU 仅用于可选的 AI 整理，个人令牌自行申请。不需要它才能查看讲义或采集题号。'),
]


def html_guide(title, notes, in_reader=False):
    title = escape(title)
    sections = ''.join(f'<section><h2>{escape(h)}</h2><p>{escape(p)}</p></section>' for h, p in notes)
    back = '<p><a href="index.html#home">返回今日作业</a></p>' if in_reader else ''
    return f'''<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>{title}</title>
<style>*{{box-sizing:border-box}}body{{margin:0;background:#f2f6f2;color:#1a3330;font:17px/1.65 system-ui,"Microsoft YaHei",sans-serif}}main{{max-width:760px;margin:auto;padding:28px 20px}}h1{{font-size:clamp(25px,5vw,34px);line-height:1.3}}section{{padding:12px 18px;margin:12px 0;background:white;border:1px solid #d5e3da;border-radius:10px}}h2{{font-size:19px;margin:3px 0 5px}}p{{margin:5px 0 7px}}a{{color:#1c6056}}</style></head>
<body><main><h1>{title}</h1>{back}{sections}</main></body></html>'''.encode('utf-8')


def launch(app):
    lines = ['@echo off', 'setlocal', 'pushd "%~dp0" || (echo Cannot open the extracted folder.& pause & exit /b 1)']
    if app == 'reader':
        lines += ['if not exist "Reader\\MechanicsClass.exe" goto incomplete',
                  'if not exist "Reader\\lecture.zip" goto incomplete',
                  'start "" /D "%CD%\\Reader" "%CD%\\Reader\\MechanicsClass.exe"']
    else:
        lines += ['if not exist "Checklist\\course.json" goto incomplete', 'set "check="',
                  'for %%F in ("%CD%\\Checklist\\*.exe") do if exist "%%~fF" (',
                  '  if defined check goto incomplete', '  set "check=%%~fF"', ')',
                  'if not defined check goto incomplete', 'start "" /D "%CD%\\Checklist" "%check%"']
    lines += ['if errorlevel 1 goto incomplete','popd','exit /b 0',':incomplete',
              'echo The selected app could not start. Extract the complete ZIP and see Readme.html.',
              'pause','popd','exit /b 2','']
    return '\r\n'.join(lines).encode('ascii')


def lecture(baseline, dest):
    assert hashlib.sha256(baseline).hexdigest() == LECTURE_SHA
    with zipfile.ZipFile(BytesIO(baseline)) as old, zipfile.ZipFile(dest, 'w', zipfile.ZIP_DEFLATED) as out:
        assert old.testzip() is None
        for info in old.infolist():
            name = info.filename
            data = old.read(info)
            if name == 'index.html':
                text = data.decode('utf-8')
                marker = '<details class="hw-archive" id="class-homework-archive"'
                assert text.count(marker)==1 and 'class-homework-source' in text
                text = text.replace(marker, SETTINGS + marker, 1)
                marker = '</style>\n<section id="class-homework"'
                assert text.count(marker)==1
                text = text.replace(marker, STYLE + marker, 1)
                data = text.encode('utf-8')
            elif name == 'ui/homework.js':
                data = (HERE / 'homework.js').read_bytes()
            elif name == 'help.html':
                data = html_guide('班级离线讲义 · 使用说明', READER_NOTES, True)
            out.writestr(copy(info), data)


def dig(path):
    with path.open('rb') as data:
        return hashlib.file_digest(data, 'sha256').hexdigest()


def make(combined, output, exe):
    assert dig(combined)==COMBINED_SHA, 'RC2 baseline does not match the reviewed archive'
    output.mkdir(parents=True,exist_ok=True)
    lecture_path=output/'lecture.zip'
    with zipfile.ZipFile(combined) as old:
        assert old.testzip() is None
        lecture(old.read('Reader/lecture.zip'),lecture_path)
        for kind in ('reader','classroom-split'):
            name=('mechanics-class-reader-win64-rc3.zip' if kind=='reader' else 'mechanics-classroom-split-win64-rc3.zip')
            path=output/name
            standalone=kind=='reader'
            prefix='' if standalone else 'Reader/'
            with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED) as out:
                text='班级力学离线讲义 Windows 64 位 '+VERSION+'\n\n'+'\n\n'.join(h+'\n'+p for h,p in READER_NOTES)+'\n'
                out.writestr(prefix+'使用说明.txt',text.encode('utf-8-sig'))
                out.write(exe,prefix+'MechanicsClass.exe',compress_type=zipfile.ZIP_STORED)
                out.write(lecture_path,prefix+'lecture.zip',compress_type=zipfile.ZIP_STORED)
                for name in ('licenses/Python-LICENSE.txt','licenses/PyInstaller-COPYING.txt'):
                    out.writestr(prefix+name,old.read('Reader/'+name))
                if not standalone:
                    out.writestr('Readme.html',html_guide('班级力学 · Windows RC3',COMBINED_NOTES+READER_NOTES[1:]))
                    out.writestr('Start-Classroom.cmd',launch('reader'))
                    out.writestr('Start-Checklist.cmd',launch('checklist'))
                    for info in old.infolist():
                        if info.filename.startswith('Checklist/'):
                            out.writestr(copy(info),old.read(info))
            with zipfile.ZipFile(path) as verify:
                assert verify.testzip() is None
                names=verify.namelist()
                assert len(names)==len(set(names))
                assert not any(PurePosixPath(n).is_absolute() or '..' in PurePosixPath(n).parts
                               or '\\' in n or ':' in n for n in names)
                assert not any(re.search(r'\.(?:pdf|sqlite3?|key|pem)$|(^|/)(?:\.env(?:\.|$)|Login Data|Cookies|Local State)$',n,re.I) for n in names)
                if not standalone:
                    for n in names:
                        if n.startswith('Checklist/'):
                            assert verify.read(n)==old.read(n)
            checksum=dig(path)
            path.with_suffix('.zip.sha256').write_text(f'{checksum}  {path.name}\n',encoding='ascii')
            print(f'{path}\n{path.stat().st_size} bytes  sha256 {checksum}',flush=True)


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--rc2',type=Path,required=True,help='Reviewed public RC2 combined ZIP')
    p.add_argument('--output',type=Path,default=HERE/'candidate-output')
    p.add_argument('--exe',type=Path,default=HERE/'dist'/'MechanicsClass.exe')
    args=p.parse_args()
    make(args.rc2,args.output,args.exe)
