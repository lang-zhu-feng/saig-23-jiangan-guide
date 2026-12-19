# 模型、语音和外部资源

## 问答引擎

本项目用本机规则匹配，不需要任何模型权重、向量库或 API 密钥。没有部署或调用大语言模型。没有需要下载的权重或模型仓库。

- `questions.py` 识别中英文别名、门牌、问题类型及追问主题。一次匹配到多处先澄清。缺证或无法安全判断时返回“暂无确切资料”。
- `app.py` 和 `evidence.py` 整理 44 条中英文事实段，当前数据版次为 2。每条有编号、标题、来源、原文定位和核验日期。启动时将内置资料同步至 SQLite。核对任务保留当时的事实快照。
- 来源清单见 [逐条出处](资料/09-逐条出处.csv)。武汉市人民政府门户网站的 3 篇报道、2011 年政府公报、2019 年保护范围通知是历史资料依据。链接供用户主动核对。程序不会在每次问答时请求原网站。

## 系统语音

| 能力 | 实际提供方与版本 | 安装和降级 |
|---|---|---|
| 朗读 | Microsoft Windows PowerShell 5.1 和 .NET Framework System.Speech，测试机程序集版本 4.0.0.0。本机枚举到 Microsoft Huihui Desktop（zh-CN）及 Microsoft Zira Desktop（en-US） | Windows 设置中查找语言和语音可选功能。voice.ps1 选第一种区域名匹配的系统语音。未安装、策略阻止或无法播放时可阅读文字、检查设备并重试 |
| 语音提问 | 浏览器 Web Speech API 的本机识别模式。自动化使用 Edge 159.0.4402.55，测试了拒绝授权和模拟回调，未确认真人识别 | 用户确认后才尝试，要求浏览器支持 processLocally 及对应本机识别语言包。缺失时使用键盘，无云端回退 |
| 定位 | 浏览器 Geolocation API，结果受设备、操作系统及站点权限影响 | 不依赖模型。仅在主动点击后请求一次。拒绝或精度不足时手选起点 |

系统语音由 Windows 管理，识别组件由浏览器管理。它们的底层权重、模型标识和独立版本没有随程序公开，项目不复制或再分发系统语言包。系统组件适用对应的 [Microsoft 产品使用条款](https://www.microsoft.com/useterms)。参考 [SpeechSynthesizer](https://learn.microsoft.com/dotnet/api/system.speech.synthesis.speechsynthesizer)、[Windows 语音支持](https://support.microsoft.com/windows)、[本地语音识别属性](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/processLocally)、[定位权限说明](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/getCurrentPosition)。

## 运行环境和工具

- 运行时仅要求 Windows 上的 Python 3.10 或更高版本。当前在 [CPython 3.14.5](https://www.python.org/downloads/windows/) 实测，适用 [PSF 许可](https://docs.python.org/3/license.html)。SQLite 由 Python 标准库提供，测试机为 3.50.4，参见 [SQLite 公有领域声明](https://sqlite.org/copyright.html)。
- 独立验收使用 [Node.js](https://nodejs.org/) 24.22.3 和 [Playwright](https://playwright.dev/) 1.62.1（Apache-2.0），调用已安装的 Microsoft Edge。使用本地开发依赖目录 node_modules。版本可通过 `node --version` 和 `node -p "require('playwright/package.json').version"` 查看。Windows 启动和游客使用无需 Node。
- 可选录屏使用 [FFmpeg](https://ffmpeg.org/) 9.0.2，libx264 编码。仅在制作视频时调用本机工具，未附带二进制。许可依具体构建而定，含 libx264 的构建请按 [FFmpeg 许可说明](https://ffmpeg.org/legal.html)核查。历史联网核验脚本额外使用 [pypdf](https://pypi.org/project/pypdf/6.21.4/) 6.21.4（BSD-3-Clause），正式应用和独立回归均不需要它。

## 地图及联网边界

街区底图来自 OpenFreeMap 的 20261214_190122_pt 图块，已提取为本地 streets08.json。数据署名与 ODbL 1.0 见 [地图数据说明](地图数据.md)。参考点取自公开名录和 OpenStreetMap，无法作为官方测绘或入口保证。点击导航才会打开[高德地图](https://uri.amap.com/)，只带城市和公开目的地文字。点击资料、署名或点位出处才会访问对应站点。用户位置不写入库，也不拼入搜索链接。操作系统和浏览器自身可能使用定位服务，取决于设备设置。项目不上传问题、录音或工作凭据。
