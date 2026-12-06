"""Assemble a redistributable Windows variant from the local build products."""
import argparse
import hashlib
import zipfile
from pathlib import Path

GUIDE = """班级力学离线讲义（Windows 64 位）

1. 把整个 ZIP 解压到同一个文件夹，双击 MechanicsClass.exe。
2. 浏览器会打开本机讲义。使用时保留启动窗口，读完可以关闭窗口。
3. 首页的「今日作业」可直接点题号。点击「刷新作业」立即核对，保持页面打开时约每 30 秒自动核对一次。

作业来源
· 本机课程清单完成核对后，离线讲义会读取 %LOCALAPPDATA%\\CampusClassChecklist\\mechanics-homework.json。
· 作业卡显示来源和清单提供的上次核对时间。若清单没有生成或暂时读不到，会显示发布包附带的第 0–16 次公共作业快照。
· 数据只在这台电脑读取，讲义可以断网使用。lecture.zip 是讲义数据，请留在程序旁边。

包含全书自编 349 道习题讲解、各章知识点、公式表、分层提示和自检参考。教材印刷页码可用来对照纸书。班级包不附原书扫描、未确认授权的插图和个人接口。

作业快照来源版本 001b012。"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ('exe', 'lecture', 'python-license', 'pyinstaller-license'):
        parser.add_argument('--'+arg, required=True, type=Path)
    parser.add_argument('--output', type=Path, default=Path('mechanics-class-offline-win64.zip'))
    args = parser.parse_args()
    with zipfile.ZipFile(args.output, 'w', compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr('使用说明.txt', GUIDE.encode('utf-8-sig'))
        archive.write(args.exe, 'MechanicsClass.exe', compress_type=zipfile.ZIP_STORED)
        archive.write(args.lecture, 'lecture.zip', compress_type=zipfile.ZIP_STORED)
        archive.write(args.python_license, 'licenses/Python-LICENSE.txt')
        archive.write(args.pyinstaller_license, 'licenses/PyInstaller-COPYING.txt')
    with args.output.open('rb') as package:
        digest = hashlib.file_digest(package, 'sha256').hexdigest()
    args.output.with_suffix(args.output.suffix+'.sha256').write_text(
        f'{digest}  {args.output.name}\n', encoding='ascii')


if __name__ == '__main__':
    main()
