# 力学讲义的问答服务

学生可从[个人额度指南](../tutor/guide.html)下载本机阅读器。`personal.py` 仅使用 Python 标准库，运行时和同目录的 reader.zip 配套。个人令牌保存在当前进程内存，公开网页可通过读者手动配对连接本机。退出即清除密钥。使用 `python package_personal.py` 可从本仓库重新生成源码下载包，传入冻结后的 Windows 程序路径会同时生成 Windows 包。

网站入口、角色、框选工具、公式渲染和这个目录的服务端源码由同一 GitHub 仓库管理。GitHub Pages 发布静态阅读器。需要共享站长额度的请求由单独部署的 Worker 执行。浏览器无法读取模型密钥。

### 运行

将本目录的 index.js 作为 Cloudflare Workers 兼容的 ES module 入口。前端 tutor/assistant.js 中的 sharedApi 为问答接口地址。默认允许的网页来源是 https://zxztom.github.io。

共享服务读取华师大的 ECNU_API_KEY 和 Google 的 GEMINI_API_KEY。华师大两条模型线路共用一枚校园令牌。Google 提供 Gemini 3.8 Flash 和 Gemini 4 Hydrogen。页面提示 Google 的适用条件，服务端不读取读者地区。供应商仍可能根据服务地区、模型权限或配额拒绝调用。网站不限制每天的提问次数，平台自身的配额和频率限制仍然适用。读者的其他接口配置在个人阅读器中。

### 网站建议

公开建议页可匿名发布并按时间翻阅。D1 绑定为 DB，表结构见 0001_site_feedback.sql。站长可使用独立的 FEEDBACK_ADMIN_KEY 通过 POST /feedback/hide?id=编号 隐藏一条留言，用 Authorization Bearer 请求头验证权限。管理凭据仅供站长在自己的设备上使用。

### 校园账号入口

站内共享「提问」按读者选择的校园档位调用对应模型。开启思考时，界面的「中」「高」「超高」在 `ecnu-max` 上依次对应 `reasoning_effort` 的 `low`、`high`、`max`，在 `ecnu-plus` 上依次对应 `low`、`medium`、`xhigh`。[华东师大思考模式说明](https://developer.ecnu.edu.cn/vitepress/llm/thinking.html)

「用校园账号提问」独立于共享后端。共享连接失败时读者可以重试，也可以通过这个入口进入 ChatECNU。「复制问题与引用」和「打开 ChatECNU 选档」供读者在学校网页自行选择档位，粘贴文字并发送。「按校园当前档位直接发送」通过学校的 `submit` URL 片段带入文字并自动开启对话。学校网页控制实际模型和档位，原图在校园对话中另附。[学校带参提问接口](https://developer.ecnu.edu.cn/vitepress/llm/api/urlchat.html)
