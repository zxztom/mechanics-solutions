# 班级力学离线讲义 RC3

Windows 10/11 64 位。独立包解压后运行 `MechanicsClass.exe`。整包内的 `Start-Classroom.cmd` 只启动讲义，`Start-Checklist.cmd` 只启动可选的课讯清单。

## 作业来源

讲义首页的「从班级网站同步作业」默认关闭。打开后立即核对，以后在上海时间周一和周五 00:30 左右核对。错过时段时，下次启动补查。手动核对可点「立即同步」。只匿名 GET 已有公开 JSON，不向网站写入。

本机桥接独立于网站开关。只读取 `%LOCALAPPDATA%\CampusClassChecklist\mechanics-homework.json`，不启动清单，也不读取账号或令牌。按作业次数选最新。相同次数按本机清单、官网、随包快照依次优先。官网的旧快照不覆盖新记录，往期按次数去重。关闭同步后，官网缓存不参与显示。

## 构建和测试

在此目录使用 Windows x64 Python。构建包需要 PyInstaller，普通阅读不需要安装 Python。使用已验证的公开 RC2 整包作为输入。其内的原版课讯清单、第三方许可和已清理的讲义内容不重新生成或改动。

1. 下载[公开 RC2 基线包](https://github.com/zxztom/mechanics-solutions/releases/download/class-offline-v1.0.0/mechanics-classroom-oneclick-win64-rc2.zip)。打包脚本会核对其 SHA-256。
2. 安装 PyInstaller，运行 `python -m PyInstaller --noconfirm MechanicsClass.spec`。
3. 运行 `python build_candidates.py --rc2 PATH_TO_RC2_ZIP --output candidate-output`。输出两个 ZIP 和校验值。编译环境和 ZIP 时间戳不同会导致重建哈希与已发布资产不同，系统行为与文件清单不因此改变。
4. 运行 `python -m unittest -v test_homework`，核对默认关闭、周一/周五时点、补查、乱序、更正、节流、断网及坏响应。

程序使用本机临时服务（仅监听 127.0.0.1），关闭启动窗口就停止。不设置开机自启或系统任务。源码不包含二进制、账号信息、原教材扫描或作业通知原页。校园通知的采集组件另见[课讯清单发布仓库](https://github.com/zxztom/course-notice-checklist/releases/tag/mechanics-v1.0.0-rc2)。
