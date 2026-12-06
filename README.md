# 班级力学离线讲义

这是 Windows 64 位班级离线讲义的独立发布源码。

[下载班级离线讲义](https://github.com/zxztom/mechanics-solutions/releases/tag/class-offline-v1.0.0)

## 使用

1. 下载 `mechanics-class-offline-win64.zip`，将整个 ZIP 解压到同一文件夹。
2. 双击 `MechanicsClass.exe`，保持启动窗口打开。
3. 在首页的「今日作业」点题号开始阅读。「刷新作业」立即重新读取本机清单，打开页面时约每 30 秒也会检查一次。

包内含 349 道自编习题讲解、分层提示、公式表、自检和第 0–16 次公开作业快照。尚未读取到本机课程清单时，首页显示公开快照并标明来源。

## 本机桥接

Windows 程序在 `127.0.0.1` 提供阅读页面，只读 `%LOCALAPPDATA%\CampusClassChecklist\mechanics-homework.json`。文件为 UTF-8，对象包含 `schemaVersion: 1`、带时区的 ISO 8601 `checkedAt`、`title`、字符串数组 `questions` 和数组 `history`。可选的 `due`、`note` 都是字符串。往期条目使用 `title`、`questions` 和可选的 `due`、`note`。

```json
{
  "schemaVersion": 1,
  "checkedAt": "2026-12-06T22:30:00+08:00",
  "title": "本机同步测试",
  "questions": ["7-15", "2-13"],
  "history": []
}
```

已用测试文件验证手动刷新、自动轮询和回退。实际清单程序生成文件后的真机联测待完成。

## 复现构建

需要 Git、Python 3.12 和 Windows 64 位。讲义基准固定为 `001b0123553f67a40e8f149f1dec17536fa12d72`。构建脚本按路径选择公开讲义，并从发布版排除原书、插图、账号和接口资产。

```powershell
git clone --filter=blob:none --no-checkout https://github.com/zxztom/mechanics-solutions.git lecture-baseline
python build_lecture.py --source lecture-baseline --output lecture.zip
python -m pip install pyinstaller==6.22.3
python -m PyInstaller --onefile --name MechanicsClass class_reader.py
python package_release.py --exe dist/MechanicsClass.exe --lecture lecture.zip --python-license <Python-License> --pyinstaller-license <PyInstaller-COPYING>
```

将两个许可证占位值换成随构建运行时提供的本地文本路径。如果基准提交已经不在公开主线历史里，先将该提交取到 `lecture-baseline`。发布资产的 SHA-256 以对应 Release 的校验文件为准。
