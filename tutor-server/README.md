# 力学讲义的问答服务

学生可从[个人额度指南](../tutor/guide.html)下载本机阅读器。`personal.py` 仅使用 Python 标准库，运行时和同目录的 reader.zip 配套。个人令牌保存在当前进程内存，公开网页可通过读者手动配对连接本机。退出即清除密钥。使用 `python package_personal.py` 可从本仓库重新生成源码下载包，传入冻结后的 Windows 程序路径会同时生成 Windows 包。

网站入口、角色、框选工具、公式渲染和这个目录的服务端源码由同一 GitHub 仓库管理。GitHub Pages 发布静态阅读器。需要共享站长额度的请求由单独部署的 Worker 执行。浏览器无法读取模型密钥。

### 运行

将本目录的 index.js 作为 Cloudflare Workers 兼容的 ES module 入口。绑定 D1 数据库为 DB，部署前执行 0000_daily_questions.sql。前端 tutor/assistant.js 中的 api 为问答接口地址。默认允许的网页来源是 https://zxztom.github.io。

在服务端按需配置华师大的 ECNU_API_KEY、DeepSeek 开放平台的 DEEPSEEK_API_KEY、阿里云百炼北京地域的 DASHSCOPE_API_KEY 或 Google 的 GEMINI_API_KEY。华师大两条模型线路共用一枚校园令牌。DAILY_LIMIT 控制所有线路合计的共享请求次数，默认每天 50 次，北京时间零点恢复。请求在发给上游前原子计数，已发出的失败请求也会计数。数据库只记录日期和次数。

### 校园账号入口

在 DeepSeek 娘面板中点击「用校园账号发送文字提问」，GitHub Pages 会在新标签页打开学校对话。问题、引用的文字和公式通过 URL 片段传递，登录后由学校发送。图片需另行附上。这个入口独立于共享额度后端。[学校接口说明](https://developer.ecnu.edu.cn/vitepress/llm/api/urlchat.html)
