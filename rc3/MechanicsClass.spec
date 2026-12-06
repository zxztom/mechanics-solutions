# -*- mode: python ; coding: utf-8 -*-

from pathlib import Path
import ssl

# The build runtime may patch SSLContext to require this public CA distrust list.
# Bundle it alongside ssl.py when present. Keep certificate validation enabled.
blocked_roots = Path(ssl.__file__).with_name('codex-rejected-cas.pem')
trust_data = [(str(blocked_roots), '.')] if blocked_roots.is_file() else []

a = Analysis(
    ['class_reader.py'],
    pathex=[],
    binaries=[],
    datas=trust_data,
    hiddenimports=[],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
    optimize=0,
)
pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.datas,
    [],
    name='MechanicsClass',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=True,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)
