"""Build the two downloads from the published reader and an optional frozen Windows EXE."""
import io
import sys
import zipfile
from pathlib import Path

here=Path(__file__).resolve().parent
root=here.parent
payload=io.BytesIO()
with zipfile.ZipFile(payload,'w',zipfile.ZIP_DEFLATED) as bundle:
    for path in sorted(root.rglob('*')):
        if not path.is_file():continue
        name=path.relative_to(root).as_posix()
        if name.startswith(('.git/','tutor-server/')) or path.suffix=='.zip':continue
        if name=='tutor/guide.html':
            data=path.read_text(encoding='utf-8').replace('href="personal-reader', 'href="https://zxztom.github.io/mechanics-solutions/tutor/personal-reader')
            bundle.writestr(name,data)
        elif name.startswith('reader-assets/') or path.suffix in {'.html','.css','.js','.mjs','.svg','.png','.woff2','.md','.txt','.pdf'} or name=='textbook/pages/0001.webp' or (name.startswith('textbook/pages/') and path.suffix=='.json'):
            bundle.write(path,name)
guide='打开 Windows 版请先全部解压，然后双击 MechanicsTutor.exe。使用 Python 版请运行 python3 personal.py。把 reader.zip 留在同一文件夹内。申请步骤见 https://zxztom.github.io/mechanics-solutions/tutor/guide.html 。'
for name in (['personal-reader','personal-reader-win64'] if len(sys.argv)>1 else ['personal-reader']):
    with zipfile.ZipFile(root/'tutor'/(name+'.zip'),'w',zipfile.ZIP_DEFLATED) as bundle:
        bundle.writestr('reader.zip',payload.getvalue(),compress_type=zipfile.ZIP_STORED)
        bundle.write(here/'personal.py','personal.py')
        bundle.writestr('使用说明.txt',guide.encode('utf-8-sig'))
        if name.endswith('win64'):
            bundle.write(sys.argv[1],'MechanicsTutor.exe')
            for license_file in sys.argv[2:]:
                file=Path(license_file)
                bundle.write(file,'licenses/'+file.parent.name+'-'+file.name)
