window.__ModuleLoader__.load({
  id: 'dsh-plugin-ai-office-wechat',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const NS = 'aiOfficeWechat';
    const STATUS_URL_PATH = 'api/ai-office-wechat/status';
    const ARTICLE_URL_PATH = 'api/ai-office-wechat/article';
    const APPROVE_URL_PATH = 'api/ai-office-wechat/approve';
    const PUBLISH_URL_PATH = 'api/ai-office-wechat/publish';
    const CREDENTIALS_URL_PATH = 'api/ai-office-wechat/credentials';

    const DICT = {
      zh: {
        navLabel: '自动化公众号文章生成和发布',
        title: '自动化公众号文章生成和发布',
        subtitle: '选题、成稿、封面、审核与微信投递，都在这里。',
        refresh: '刷新',
        configure: '配置',
        configDialogTitle: '配置微信凭据',
        configDialogIntro: '填写后直接保存到本机 secrets.local.json，不需要手动编辑文件。',
        appIdLabel: '公众号 AppID',
        appIdPlaceholder: '以 wx 开头，从公众号后台复制',
        appSecretLabel: '公众号 AppSecret',
        secretPlaceholder: '填写 AppSecret',
        keepSavedPlaceholder: '已保存，留空表示不修改',
        keepSecretPlaceholder: '已保存，留空表示不修改',
        configKeepHint: '留空会保留已保存的值。AppSecret 只保存在本机，不会再显示。',
        configCancel: '取消',
        configSave: '保存到本机',
        configSaving: '保存中…',
        loading: '正在读取工作台状态…',
        loadFailed: '读取工作台状态失败',
        retry: '重试',
        dataDir: '数据目录',
        copyPath: '复制路径',
        copied: '已复制',
        emptyTitle: '还没有初始化发刊数据',
        emptyBody: '在对话里对 Agent 说：“用 ai-office-wechat 技能初始化发刊数据。”初始化完成后，这里会显示当前期和发刊日程。',
        emptyHint: '也可以运行技能包里的 scripts/office.py init --data-dir 数据目录。',
        nextDue: '下次发刊',
        everyDays: '每 {n} 天 08:00（北京时间）',
        activeIssue: '当前期',
        noActiveIssue: '暂无进行中的一期',
        activeHint: '已开工，等待 Agent 校验并投递',
        credentials: '微信凭据',
        configured: '已配置',
        notConfigured: '未配置',
        credSourceFile: '读取自本机 secrets.local.json',
        credSourceEnv: '读取自环境变量',
        credSourceNone: '请在数据目录自行填写配置文件',
        publishMode: '发布模式',
        modeLocal: '仅本地',
        modeDraft: '草稿箱',
        modeSubmit: '提交发布',
        modeHint: '账号：{name}',
        accountFallback: '未填写',
        issuesTitle: '各期状态',
        noIssues: '还没有已定稿的期。',
        categoryShizhan: '实操',
        categoryDongtai: '动态',
        categoryGongju: '工具',
        statusLocalReady: '待投递',
        statusDraftUploaded: '已进草稿箱',
        statusPublishing: '发布中',
        statusPublished: '已发布',
        statusPublishFailed: '发布失败',
        statusUnknown: '未知状态',
        statusInProgress: '进行中',
        statusAwaitingReview: '待你审核',
        statusApproved: '已审核，待发布',
        statusReviewStale: '有改动，需重新审核',
        reviewTitle: '审核与发布',
        reviewIntro: '确认文章没问题，先点“审核通过”，再点“发布”。审核前不会调用微信接口。',
        reviewApprove: '审核通过',
        reviewApprovedTag: '已审核通过',
        reviewApprovedDone: '已审核通过。现在可以点“发布”了。',
        reviewFirst: '请先点“审核通过”',
        reviewPublish: '发布',
        sending: '正在处理…',
        reviewAfterFinalize: '文章还在编辑中。定稿后先点“审核通过”，再点“发布”。',
        reviewStale: '文章在这次审核后又有改动，旧审核已失效。请重新查看并点“审核通过”。',
        reviewConfirmed: '已审核通过，可以发布了。',
        sendModeHint: '当前发布模式：{mode}。',
        credentialsFirst: '先填好微信凭据并刷新，才能发布。',
        readArticle: '查看文章',
        closeReader: '收起文章',
        readerTitle: '文章预览',
        readerLoading: '正在读取文章…',
        readerFailed: '文章读取失败',
        composeTitle: '问 Agent / 分配任务',
        composerPlaceholder: '问 Agent，或写下修改要求…',
        composeBody: '在这里写下问题或修改要求。点“带入对话”会新开对话，并自动把 ai-office-wechat 技能、数据目录和当前文章信息随提示词一起带过去；到新对话里再按 Enter 发送。',
        composePlaceholder: '例如：把这篇开头改得更口语；或者写下一期，讲讲……',
        composeButton: '带入对话',
        composeHint: '不会自动发送；到新对话里按 Enter 才会发送。',
        composeEmpty: '先写一句要问 Agent 的话。',
        composeUnavailable: '当前 DSH 没有提供对话入口，请在左侧“新会话”里提问。',
        configTitle: '配置自己填就好',
        configBody: '账号名、发布模式写在 config.json；公众号 AppID / AppSecret 写在 secrets.local.json（或放环境变量）。本页只显示“是否已配置”，不显示密钥内容。改完文件后点“刷新”。',
        configFile: 'config.json',
        secretsFile: 'secrets.local.json',
        envHint: '也可设置 WECHAT_APPID / WECHAT_APPSECRET 环境变量。',
        usageTitle: '怎么用',
        usageBody: '插件已内置 ai-office-wechat 技能。在任意对话里对 Agent 说：',
        usageExample: '“用 ai-office-wechat 技能，按当前选题写下一期，先给我预览。”',
        scheduleHint: '定时发刊请到左侧「定时任务」里管理。',
        skillNote: '已内置技能 ai-office-wechat',
        footer: '自动化公众号文章生成和发布 · v0.1.6'
      },
      en: {
        navLabel: 'Automated WeChat article publishing',
        title: 'Automated WeChat article generation & publishing',
        subtitle: 'Topics, drafts, covers, review and WeChat delivery — all here.',
        refresh: 'Refresh',
        configure: 'Configure',
        configDialogTitle: 'Configure WeChat credentials',
        configDialogIntro: 'Saved directly to the local secrets.local.json; no manual file editing needed.',
        appIdLabel: 'Official Account AppID',
        appIdPlaceholder: 'Starts with wx; copy it from the WeChat admin backend',
        appSecretLabel: 'Official Account AppSecret',
        secretPlaceholder: 'Enter AppSecret',
        keepSavedPlaceholder: 'Saved — leave blank to keep',
        keepSecretPlaceholder: 'Saved — leave blank to keep',
        configKeepHint: 'Blank fields keep the values already saved. The AppSecret stays on this machine and is never shown again.',
        configCancel: 'Cancel',
        configSave: 'Save to this machine',
        configSaving: 'Saving…',
        loading: 'Reading workbench state…',
        loadFailed: 'Could not read workbench state',
        retry: 'Retry',
        dataDir: 'Data directory',
        copyPath: 'Copy path',
        copied: 'Copied',
        emptyTitle: 'Publishing data is not initialized yet',
        emptyBody: 'Tell the agent in chat: “Use the ai-office-wechat skill to initialize publishing data.” Once initialized, this page shows the current issue and schedule.',
        emptyHint: 'You can also run scripts/office.py init --data-dir <data dir> from the skill bundle.',
        nextDue: 'Next issue due',
        everyDays: 'Every {n} days at 08:00 (Asia/Shanghai)',
        activeIssue: 'Current issue',
        noActiveIssue: 'No issue in progress',
        activeHint: 'Started; waiting for the agent to validate and deliver',
        credentials: 'WeChat credentials',
        configured: 'Configured',
        notConfigured: 'Not configured',
        credSourceFile: 'Read from local secrets.local.json',
        credSourceEnv: 'Read from environment variables',
        credSourceNone: 'Fill in the local configuration files yourself',
        publishMode: 'Publish mode',
        modeLocal: 'Local only',
        modeDraft: 'Draft box',
        modeSubmit: 'Submit to publish',
        modeHint: 'Account: {name}',
        accountFallback: 'Not set',
        issuesTitle: 'Issue status',
        noIssues: 'No finalized issues yet.',
        categoryShizhan: 'How-to',
        categoryDongtai: 'News',
        categoryGongju: 'Tools',
        statusLocalReady: 'Ready to deliver',
        statusDraftUploaded: 'In draft box',
        statusPublishing: 'Publishing',
        statusPublished: 'Published',
        statusPublishFailed: 'Publish failed',
        statusUnknown: 'Unknown status',
        statusInProgress: 'In progress',
        statusAwaitingReview: 'Needs your review',
        statusApproved: 'Approved — ready to publish',
        statusReviewStale: 'Changed — approve again',
        reviewTitle: 'Review and publish',
        reviewIntro: 'Check the article, click “Approve” first, then click “Publish”. Nothing is sent to WeChat before approval.',
        reviewApprove: 'Approve',
        reviewApprovedTag: 'Approved',
        reviewApprovedDone: 'Approved. You can click “Publish” now.',
        reviewFirst: 'Approve this article first',
        reviewPublish: 'Publish',
        sending: 'Working…',
        reviewAfterFinalize: 'This issue is still being edited. After finalization, click “Approve”, then “Publish”.',
        reviewStale: 'The article changed after your review, so the old approval no longer applies. Read it again and click “Approve”.',
        reviewConfirmed: 'Approved — ready to publish.',
        sendModeHint: 'Current publish mode: {mode}.',
        credentialsFirst: 'Fill in and save the WeChat credentials first, then refresh.',
        readArticle: 'Read article',
        closeReader: 'Close article',
        readerTitle: 'Article preview',
        readerLoading: 'Reading article…',
        readerFailed: 'Could not read article',
        composeTitle: 'Ask the agent / assign a task',
        composerPlaceholder: 'Ask the Agent or describe an edit…',
        composeBody: 'Write a question or editing request. “Open in chat” opens a new conversation and carries the ai-office-wechat skill, data directory and current article context into the prompt; press Enter there to send.',
        composePlaceholder: 'e.g. Make the opening more conversational, or write the next issue about…',
        composeButton: 'Open in chat',
        composeHint: 'Not sent automatically; press Enter in the new conversation to send.',
        composeEmpty: 'Write a message for the agent first.',
        composeUnavailable: 'This DSH version exposes no chat entry here; use New chat on the left.',
        configTitle: 'Configure it in files',
        configBody: 'Set the account name and publish mode in config.json; put the official-account AppID / AppSecret in secrets.local.json (or environment variables). This page only shows whether credentials are configured, never the secret values. Click Refresh after editing.',
        configFile: 'config.json',
        secretsFile: 'secrets.local.json',
        envHint: 'You can also set WECHAT_APPID / WECHAT_APPSECRET.',
        usageTitle: 'How to use it',
        usageBody: 'This plugin bundles the ai-office-wechat skill. In any conversation, tell the agent:',
        usageExample: '“Use the ai-office-wechat skill to write the next issue from the current topic and show me a preview first.”',
        scheduleHint: 'Manage scheduled publishing in Schedules on the left sidebar.',
        skillNote: 'Bundled skill: ai-office-wechat',
        footer: 'Automated WeChat article generation & publishing · v0.1.6'
      }
    };

    const CSS = `
.aiow-root{height:100%;overflow:hidden;display:flex;flex-direction:column;box-sizing:border-box;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;}
.aiow-scroll{flex:1 1 auto;min-height:0;overflow:auto;padding:28px 24px 32px;}
.aiow-inner{max-width:980px;margin:0 auto;}
.aiow-header{display:flex;align-items:center;gap:14px;margin-bottom:18px;}
.aiow-mark{flex:none;width:42px;height:42px;border-radius:12px;display:flex;align-items:center;justify-content:center;color:#fff;background:linear-gradient(135deg,#2563eb,#0ea5e9);font-size:15px;font-weight:800;letter-spacing:-.4px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.22);}
.aiow-heading{min-width:0;}
.aiow-title{margin:0;font-size:22px;line-height:1.3;font-weight:700;letter-spacing:-.2px;}
.aiow-subtitle{margin:4px 0 0;font-size:13px;line-height:1.5;color:var(--dsw-alias-label-secondary);}
.aiow-header .aiow-btn{flex:none;}
.aiow-header-actions{margin-left:auto;display:flex;align-items:center;gap:8px;flex:none;}
.aiow-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border-radius:8px;padding:7px 12px;font-size:13px;line-height:1.3;cursor:pointer;font-family:inherit;}
.aiow-btn:hover{border-color:var(--dsw-alias-border-l2);}
.aiow-btn:disabled{opacity:.55;cursor:default;}
.aiow-btn-small{padding:3px 8px;font-size:11px;border-radius:6px;}
.aiow-btn-primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:#fff;}
.aiow-btn-primary:hover{border-color:var(--dsw-alias-brand-primary);filter:brightness(1.04);}
.aiow-pathbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 12px;margin-bottom:18px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:10px;font-size:12px;color:var(--dsw-alias-label-secondary);}
.aiow-code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere;word-break:break-all;}
.aiow-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:18px;}
.aiow-card{min-width:0;padding:14px 16px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:12px;}
.aiow-card-label{display:flex;align-items:center;font-size:12px;color:var(--dsw-alias-label-secondary);margin-bottom:6px;}
.aiow-card-value{font-size:16px;font-weight:650;line-height:1.45;overflow-wrap:anywhere;}
.aiow-card-hint{margin-top:5px;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere;}
.aiow-dot{flex:none;display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:6px;background:var(--dsw-alias-state-idle-primary);}
.aiow-dot.ok{background:var(--dsw-alias-state-success-primary);}
.aiow-dot.warn{background:var(--dsw-alias-state-warn-primary);}
.aiow-dot.err{background:var(--dsw-alias-state-error-primary);}
.aiow-panel{padding:18px 20px;margin-bottom:16px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:14px;}
.aiow-panel-title{display:flex;align-items:center;gap:8px;margin:0 0 10px;font-size:15px;font-weight:700;line-height:1.4;}
.aiow-panel p{margin:6px 0;font-size:13px;line-height:1.75;color:var(--dsw-alias-label-secondary);}
.aiow-quote{margin:8px 0 4px;padding:9px 12px;border-left:3px solid var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-2);border-radius:0 8px 8px 0;font-size:13px;line-height:1.7;color:var(--dsw-alias-label-primary);}
.aiow-small{font-size:12px;color:var(--dsw-alias-label-secondary);}
.aiow-list{display:flex;flex-direction:column;gap:8px;}
.aiow-row{display:grid;grid-template-columns:100px minmax(0,1fr) auto;gap:12px;align-items:start;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;}
.aiow-row.selected{border-color:var(--dsw-alias-brand-primary);}
.aiow-row-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;}
.aiow-date{padding-top:2px;font-size:12px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;}
.aiow-issue-title{font-size:13px;font-weight:600;line-height:1.55;}
.aiow-issue-sub{margin-top:3px;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere;}
.aiow-badge{display:inline-block;white-space:nowrap;padding:2px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.65;}
.aiow-badge.ok{color:var(--dsw-alias-state-success-primary);}
.aiow-badge.warn{color:var(--dsw-alias-state-warn-primary);}
.aiow-badge.err{color:var(--dsw-alias-state-error-primary);}
.aiow-composer-bar{flex:none;box-sizing:border-box;padding:10px 24px 12px;border-top:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);}
.aiow-composer-inner{display:flex;align-items:flex-end;gap:10px;max-width:980px;margin:0 auto;}
.aiow-composer-input{display:block;flex:1 1 auto;min-width:0;min-height:38px;max-height:130px;box-sizing:border-box;resize:none;field-sizing:content;padding:8px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:1.6;}
.aiow-composer-input:focus{outline:none;border-color:var(--dsw-alias-brand-primary);}
.aiow-composer-send{flex:none;min-height:38px;padding:8px 18px;}
.aiow-composer-error{max-width:980px;margin:6px auto 0 !important;}
.aiow-inline-error{margin:8px 0 0 !important;color:var(--dsw-alias-state-error-primary) !important;}
.aiow-reader-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;}
.aiow-reader-title{min-width:0;font-size:14px;font-weight:650;line-height:1.5;overflow-wrap:anywhere;}
.aiow-article-wrap{max-height:70vh;overflow:auto;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:#eef2f7;}
.aiow-article-wrap a{color:var(--dsw-alias-brand-primary);}
.aiow-review{margin-top:16px;padding-top:14px;border-top:1px solid var(--dsw-alias-border-l1);}
.aiow-review-title{margin:0 0 6px;font-size:14px;font-weight:650;line-height:1.5;}
.aiow-review p{margin:4px 0;font-size:13px;line-height:1.7;color:var(--dsw-alias-label-secondary);}
.aiow-review-check{display:flex;align-items:flex-start;gap:8px;font-size:13px;line-height:1.65;color:var(--dsw-alias-label-primary);cursor:pointer;}
.aiow-review-check input{flex:none;margin:3px 0 0;}
.aiow-review-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px;}
.aiow-review-ok{color:var(--dsw-alias-state-success-primary) !important;}
.aiow-modal-backdrop{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;box-sizing:border-box;padding:20px;background:rgba(15,23,42,.42);}
.aiow-modal{width:min(440px,100%);box-sizing:border-box;padding:20px 22px 22px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);border-radius:14px;box-shadow:0 24px 70px rgba(15,23,42,.28);color:var(--dsw-alias-label-primary);}
.aiow-modal h2{margin:0 0 4px;font-size:16px;line-height:1.4;font-weight:700;}
.aiow-modal p{margin:6px 0;font-size:13px;line-height:1.65;color:var(--dsw-alias-label-secondary);}
.aiow-field{display:block;margin-top:13px;}
.aiow-field-label{display:block;margin-bottom:5px;font-size:12px;font-weight:600;color:var(--dsw-alias-label-primary);}
.aiow-input{display:block;width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:1.5;}
.aiow-input:focus{outline:none;border-color:var(--dsw-alias-brand-primary);}
.aiow-modal-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px;}
.aiow-config-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:9px;}
.aiow-config-key{min-width:100px;font-size:12px;color:var(--dsw-alias-label-secondary);}
.aiow-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;}
.aiow-alert{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;margin-bottom:16px;border:1px solid var(--dsw-alias-state-error-primary);border-radius:10px;font-size:13px;line-height:1.6;color:var(--dsw-alias-state-error-primary);}
.aiow-empty{padding:26px 4px 8px;text-align:center;}
.aiow-empty-title{font-size:16px;font-weight:700;margin-bottom:8px;}
.aiow-empty p{margin:6px auto;max-width:660px;font-size:13px;line-height:1.75;color:var(--dsw-alias-label-secondary);}
.aiow-footer{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:6px;font-size:11px;color:var(--dsw-alias-label-secondary);}
@media (max-width:860px){.aiow-cards{grid-template-columns:repeat(2,minmax(0,1fr));}.aiow-scroll{padding:20px 16px 28px;}.aiow-composer-bar{padding:10px 16px 12px;}}
@media (max-width:680px){.aiow-row{grid-template-columns:1fr;gap:6px;}.aiow-date{padding-top:0;}.aiow-header{flex-wrap:wrap;}.aiow-header .aiow-btn{margin-left:0;}.aiow-scroll{padding:16px 12px 24px;}.aiow-composer-bar{padding:8px 12px 10px;}.aiow-panel{padding:16px;}}
@media (max-width:460px){.aiow-cards{grid-template-columns:1fr;}}
`;

    const STATUS_META = {
      local_ready: ['statusLocalReady', 'warn'],
      draft_uploaded: ['statusDraftUploaded', 'ok'],
      publishing: ['statusPublishing', 'warn'],
      published: ['statusPublished', 'ok'],
      publish_failed: ['statusPublishFailed', 'err'],
      in_progress: ['statusInProgress', 'warn']
    };
    const CATEGORY_KEYS = {
      shizhan: 'categoryShizhan',
      dongtai: 'categoryDongtai',
      gongju: 'categoryGongju'
    };
    const MODE_KEYS = { local: 'modeLocal', draft: 'modeDraft', submit: 'modeSubmit' };

    function SidebarIcon({ size = 20 }) {
      return h(
        'svg',
        {
          viewBox: '0 0 36 36',
          width: size,
          height: size,
          fill: 'none',
          'aria-hidden': 'true',
          style: { display: 'block', flex: 'none' }
        },
        h('path', {
          d: 'M10.5 4.5h10.2l5.8 5.8V28a3 3 0 0 1-3 3H10.5a3 3 0 0 1-3-3V7.5a3 3 0 0 1 3-3Z',
          stroke: 'currentColor',
          strokeWidth: 1.9,
          strokeLinejoin: 'round'
        }),
        h('path', {
          d: 'M20.5 4.8V11h6.1',
          stroke: 'currentColor',
          strokeWidth: 1.9,
          strokeLinejoin: 'round'
        }),
        h('path', {
          d: 'M12.5 16.5h9.5M12.5 21h6.5',
          stroke: 'currentColor',
          strokeWidth: 1.9,
          strokeLinecap: 'round'
        }),
        h('circle', { cx: 25.2, cy: 24.8, r: 5.2, fill: 'var(--dsw-alias-brand-primary)' }),
        h('path', {
          d: 'm22.8 24.8 1.6 1.6 3-3.2',
          stroke: '#fff',
          strokeWidth: 1.8,
          strokeLinecap: 'round',
          strokeLinejoin: 'round'
        })
      );
    }

    function CopyButton({ text, t }) {
      const [done, setDone] = React.useState(false);
      const timerRef = React.useRef(null);
      React.useEffect(() => () => {
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      }, []);
      const onClick = async () => {
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
            setDone(true);
            if (timerRef.current !== null) window.clearTimeout(timerRef.current);
            timerRef.current = window.setTimeout(() => setDone(false), 1500);
          }
        } catch {
          // Clipboard may be unavailable in a non-secure context; keep the UI silent.
        }
      };
      return h('button', { type: 'button', className: 'aiow-btn aiow-btn-small', onClick }, done ? t('copied') : t('copyPath'));
    }

    function Card({ label, value, hint, tone }) {
      const labelChildren = [];
      if (tone) labelChildren.push(h('span', { key: 'dot', className: 'aiow-dot ' + tone }));
      labelChildren.push(label);
      return h(
        'div',
        { className: 'aiow-card' },
        h('div', { className: 'aiow-card-label' }, ...labelChildren),
        h('div', { className: 'aiow-card-value' }, value),
        hint ? h('div', { className: 'aiow-card-hint' }, hint) : null
      );
    }

    function formatIssueTime(value) {
      if (!value) return '';
      return String(value).slice(0, 16).replace('T', ' ');
    }

    function makeWorkbench(t, ctx) {
      return function Workbench() {
        const [snap, setSnap] = React.useState(null);
        const [error, setError] = React.useState('');
        const [loading, setLoading] = React.useState(true);
        const [selectedDate, setSelectedDate] = React.useState(null);
        const [reader, setReader] = React.useState(null);
        const [composeText, setComposeText] = React.useState('');
        const [composeError, setComposeError] = React.useState('');
        const [reviewBusy, setReviewBusy] = React.useState(false);
        const [reviewMessage, setReviewMessage] = React.useState('');
        const [reviewError, setReviewError] = React.useState(false);
        const [reviewMessageDate, setReviewMessageDate] = React.useState(null);
        const [configOpen, setConfigOpen] = React.useState(false);
        const [configAppId, setConfigAppId] = React.useState('');
        const [configSecret, setConfigSecret] = React.useState('');
        const [configBusy, setConfigBusy] = React.useState(false);
        const [configError, setConfigError] = React.useState('');

        const load = React.useCallback(async (silent = false) => {
          if (!silent) setLoading(true);
          try {
            const url = new URL(STATUS_URL_PATH, document.baseURI);
            const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
            let payload = null;
            try { payload = await response.json(); } catch { /* handled below */ }
            if (!response.ok || !payload || payload.ok !== true) {
              throw new Error((payload && payload.error) || `HTTP ${response.status}`);
            }
            setSnap(payload);
            setError('');
          } catch (reason) {
            setError(String((reason && reason.message) || reason || 'unknown error'));
          } finally {
            if (!silent) setLoading(false);
          }
        }, []);

        React.useEffect(() => {
          load();
          const timer = window.setInterval(() => load(true), 30000);
          const onFocus = () => load(true);
          window.addEventListener('focus', onFocus);
          return () => {
            window.clearInterval(timer);
            window.removeEventListener('focus', onFocus);
          };
        }, [load]);

        React.useEffect(() => {
          if (!selectedDate) {
            setReader(null);
            return undefined;
          }
          let cancelled = false;
          setReader({ date: selectedDate, html: '', error: '', loading: true });
          const url = new URL(ARTICLE_URL_PATH, document.baseURI);
          url.searchParams.set('date', selectedDate);
          fetch(url, { credentials: 'same-origin', cache: 'no-store' })
            .then(async (response) => {
              let payload = null;
              try { payload = await response.json(); } catch { /* handled below */ }
              if (!response.ok || !payload || payload.ok !== true) {
                throw new Error((payload && payload.error) || `HTTP ${response.status}`);
              }
              if (!cancelled) setReader({ date: selectedDate, html: payload.html || '', error: '', loading: false });
            })
            .catch((reason) => {
              if (!cancelled) setReader({ date: selectedDate, html: '', error: String((reason && reason.message) || reason || 'unknown error'), loading: false });
            });
          return () => { cancelled = true; };
        }, [selectedDate]);

        React.useEffect(() => {
          setReviewBusy(false);
          setReviewMessage('');
          setReviewError(false);
          setReviewMessageDate(null);
        }, [selectedDate]);

        const postJson = async (route, payload) => {
          const response = await fetch(new URL(route, document.baseURI), {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(payload),
          });
          let data = null;
          try { data = await response.json(); } catch { /* handled below */ }
          if (!data || typeof data !== 'object') {
            return { ok: false, status: 'bad_response', message: `HTTP ${response.status}` };
          }
          return data;
        };

        const approveIssueAction = async (date) => {
          if (!date || reviewBusy) return;
          setReviewBusy(true);
          setReviewError(false);
          setReviewMessage('');
          setReviewMessageDate(date);
          try {
            const approved = await postJson(APPROVE_URL_PATH, { date });
            if (!approved.ok) {
              setReviewError(true);
              setReviewMessage(approved.message || approved.error || t('loadFailed'));
              return;
            }
            setReviewError(false);
            setReviewMessage(t('reviewApprovedDone'));
            await load(true);
          } catch (reason) {
            setReviewError(true);
            setReviewMessage(String((reason && reason.message) || reason || 'unknown error'));
          } finally {
            setReviewBusy(false);
          }
        };

        const publishIssueAction = async (date) => {
          if (!date || reviewBusy) return;
          setReviewBusy(true);
          setReviewError(false);
          setReviewMessage('');
          setReviewMessageDate(date);
          try {
            const sent = await postJson(PUBLISH_URL_PATH, { date });
            if (sent.ok) {
              setReviewError(false);
              setReviewMessage(sent.message || t('reviewConfirmed'));
            } else {
              setReviewError(true);
              setReviewMessage(sent.message || sent.error || t('loadFailed'));
            }
            await load(true);
          } catch (reason) {
            setReviewError(true);
            setReviewMessage(String((reason && reason.message) || reason || 'unknown error'));
          } finally {
            setReviewBusy(false);
          }
        };

        const openConfigDialog = () => {
          setConfigAppId('');
          setConfigSecret('');
          setConfigError('');
          setConfigOpen(true);
        };

        const closeConfigDialog = () => {
          if (!configBusy) setConfigOpen(false);
        };

        const saveCredentialsAction = async () => {
          if (configBusy) return;
          setConfigBusy(true);
          setConfigError('');
          try {
            const saved = await postJson(CREDENTIALS_URL_PATH, { appid: configAppId, secret: configSecret });
            if (!saved.ok) {
              setConfigError(saved.message || saved.error || t('loadFailed'));
              return;
            }
            setConfigOpen(false);
            setConfigAppId('');
            setConfigSecret('');
            await load(true);
          } catch (reason) {
            setConfigError(String((reason && reason.message) || reason || 'unknown error'));
          } finally {
            setConfigBusy(false);
          }
        };

        const buildAgentPrompt = (text) => {
          const lines = ['【来自“自动化公众号文章生成和发布”工作台的任务】'];
          lines.push('请使用 ai-office-wechat 技能（先读取技能里的 SKILL.md），按技能流程完成下面的要求。');
          if (snap && snap.dataDir) lines.push('数据目录：' + snap.dataDir);
          if (snap) {
            const finalized = Array.isArray(snap.issues) ? snap.issues : [];
            const contextIssue = (selectedDate && finalized.find((issue) => issue.date === selectedDate)) || snap.activeIssue || finalized[0] || null;
            if (contextIssue) {
              let state = '待审核';
              if (contextIssue.status === 'in_progress') state = '进行中';
              else if (contextIssue.status === 'draft_uploaded') state = '已进草稿箱';
              else if (contextIssue.status === 'published') state = '已发布';
              else if (contextIssue.status === 'publishing') state = '发布中';
              else if (contextIssue.status === 'publish_failed') state = '发布失败';
              else if (contextIssue.approval && contextIssue.approval.approved) state = '已审核，待发布';
              lines.push(`当前相关文章：${contextIssue.date}《${contextIssue.title || ''}》｜状态：${state}`);
            }
          }
          lines.push('规则：发布前必须由我在工作台点“审核通过”和“发布”；不要运行 publish，不要创建或修改 approval.json。');
          lines.push('', '我的要求：', text);
          return lines.join('\n');
        };

        const sendToChat = () => {
          const text = composeText.trim();
          if (!text) {
            setComposeError(t('composeEmpty'));
            return;
          }
          try {
            if (!ctx || !ctx.uiWorkspace || typeof ctx.uiWorkspace.startSession !== 'function') {
              setComposeError(t('composeUnavailable'));
              return;
            }
            ctx.uiWorkspace.startSession(undefined, { prompt: buildAgentPrompt(text), whenDraftExists: 'append' });
            setComposeError('');
          } catch (reason) {
            setComposeError(String((reason && reason.message) || reason || 'unknown error'));
          }
        };

        const header = h(
          'div',
          { className: 'aiow-header' },
          h('div', { className: 'aiow-mark', 'aria-hidden': 'true' }, 'AI'),
          h(
            'div',
            { className: 'aiow-heading' },
            h('h1', { className: 'aiow-title' }, t('title')),
            h('p', { className: 'aiow-subtitle' }, t('subtitle'))
          ),
          h(
            'div',
            { className: 'aiow-header-actions' },
            h(
              'button',
              {
                type: 'button',
                className: 'aiow-btn' + (snap && snap.credentials && !snap.credentials.configured ? ' aiow-btn-primary' : ''),
                onClick: openConfigDialog,
                disabled: !snap || loading
              },
              t('configure')
            ),
            h('button', { type: 'button', className: 'aiow-btn', onClick: () => load(), disabled: loading }, loading ? t('loading') : t('refresh'))
          )
        );

        const children = [h('style', { key: 'style' }, CSS), header];

        if (!snap) {
          children.push(
            h(
              'div',
              { className: 'aiow-panel', key: 'loading' },
              h('div', { className: 'aiow-empty' }, loading ? t('loading') : t('loadFailed'))
            )
          );
          if (error) {
            children.push(h('div', { className: 'aiow-alert', key: 'error' }, t('loadFailed') + '：' + error, h('button', { type: 'button', className: 'aiow-btn aiow-btn-small', onClick: () => load() }, t('retry'))));
          }
          return h('div', { className: 'aiow-root' }, h('div', { className: 'aiow-inner' }, ...children));
        }

        children.push(
          h(
            'div',
            { className: 'aiow-pathbar', key: 'path' },
            h('span', null, t('dataDir')),
            h('code', { className: 'aiow-code' }, snap.dataDir),
            h(CopyButton, { text: snap.dataDir, t })
          )
        );
        if (error) {
          children.push(h('div', { className: 'aiow-alert', key: 'refresh-error' }, t('loadFailed') + '：' + error, h('button', { type: 'button', className: 'aiow-btn aiow-btn-small', onClick: () => load() }, t('retry'))));
        }

        if (!snap.initialized) {
          children.push(
            h(
              'div',
              { className: 'aiow-panel', key: 'empty' },
              h('div', { className: 'aiow-empty' },
                h('div', { className: 'aiow-empty-title' }, t('emptyTitle')),
                h('p', null, t('emptyBody')),
                h('p', { className: 'aiow-small' }, t('emptyHint'))
              )
            )
          );
        } else {
          const schedule = snap.schedule || {};
          const cfg = snap.config || {};
          const cred = snap.credentials || {};
          const active = snap.activeIssue;
          const days = schedule.intervalDays || 2;
          const tone = cred.configured ? 'ok' : 'warn';
          const credHintKey = cred.source === 'file' ? 'credSourceFile' : cred.source === 'env' ? 'credSourceEnv' : 'credSourceNone';
          const accountName = cfg.accountName || t('accountFallback');

          children.push(
            h(
              'div',
              { className: 'aiow-cards', key: 'cards' },
              h(Card, {
                label: t('nextDue'),
                value: schedule.nextDueDate || '—',
                hint: t('everyDays').replace('{n}', String(days))
              }),
              h(Card, {
                label: t('activeIssue'),
                value: active ? (active.title || active.date) : t('noActiveIssue'),
                hint: active ? `${active.date} · ${t('activeHint')}` : '',
                tone: active ? 'ok' : ''
              }),
              h(Card, {
                label: t('publishMode'),
                value: t(MODE_KEYS[cfg.publishMode] || 'modeDraft'),
                hint: t('modeHint').replace('{name}', accountName)
              }),
              h(Card, {
                label: t('credentials'),
                value: cred.configured ? t('configured') : t('notConfigured'),
                hint: t(credHintKey),
                tone
              })
            )
          );

          const issues = Array.isArray(snap.issues) ? snap.issues : [];
          const issueEntries = [];
          if (active && !issues.some((issue) => issue.date === active.date)) {
            issueEntries.push({ ...active, status: 'in_progress' });
          }
          issueEntries.push(...issues);
          const issueActionButtons = (issue) => {
            if (!(issue.status === 'local_ready' || issue.status === 'publish_failed') || !issue.hasPreview) return [];
            const approved = Boolean(issue.approval && issue.approval.approved);
            const credentialsReady = Boolean(snap.credentials && snap.credentials.configured);
            const buttons = [];
            buttons.push(h(
              'button',
              {
                type: 'button',
                key: 'approve',
                className: 'aiow-btn aiow-btn-small' + (approved ? '' : ' aiow-btn-primary'),
                disabled: reviewBusy || approved,
                title: approved ? t('reviewConfirmed') : issue.approval && issue.approval.stale ? t('reviewStale') : t('reviewIntro'),
                onClick: approved ? undefined : () => approveIssueAction(issue.date)
              },
              approved ? '✓ ' + t('reviewApprovedTag') : t('reviewApprove')
            ));
            buttons.push(h(
              'button',
              {
                type: 'button',
                key: 'publish',
                className: 'aiow-btn aiow-btn-small' + (approved && credentialsReady ? ' aiow-btn-primary' : ''),
                disabled: reviewBusy || !approved || !credentialsReady,
                title: !approved ? t('reviewFirst') : !credentialsReady ? t('credentialsFirst') : t('sendModeHint').replace('{mode}', t(MODE_KEYS[(snap.config && snap.config.publishMode) || 'draft'] || 'modeDraft')),
                onClick: () => publishIssueAction(issue.date)
              },
              t('reviewPublish')
            ));
            return buttons;
          };
          const issueRows = issueEntries.map((issue) => {
            let meta = STATUS_META[issue.status] || ['statusUnknown', ''];
            if (issue.status === 'local_ready') {
              if (issue.approval && issue.approval.approved) meta = ['statusApproved', 'ok'];
              else if (issue.approval && issue.approval.stale) meta = ['statusReviewStale', 'warn'];
              else meta = ['statusAwaitingReview', 'warn'];
            }
            const category = CATEGORY_KEYS[issue.category] ? t(CATEGORY_KEYS[issue.category]) : issue.category;
            const sub = [category, issue.topicId, formatIssueTime(issue.updatedAt)].filter(Boolean).join(' · ');
            const selected = selectedDate === issue.date;
            return h(
              'div',
              { className: 'aiow-row' + (selected ? ' selected' : ''), key: issue.date },
              h('div', { className: 'aiow-date' }, issue.date),
              h('div', null,
                h('div', { className: 'aiow-issue-title' }, issue.title || '—'),
                sub ? h('div', { className: 'aiow-issue-sub' }, sub) : null
              ),
              h(
                'div',
                { className: 'aiow-row-actions' },
                h('span', { className: 'aiow-badge ' + meta[1] }, t(meta[0])),
                issue.hasPreview ? h('button', {
                  type: 'button',
                  className: 'aiow-btn aiow-btn-small',
                  'aria-pressed': selected,
                  onClick: () => setSelectedDate(selected ? null : issue.date)
                }, selected ? t('closeReader') : t('readArticle')) : null,
                ...issueActionButtons(issue)
              )
            );
          });
          const listReviewNotice = reviewMessage && reviewMessageDate && (!selectedDate || selectedDate !== reviewMessageDate)
            ? h('p', {
                className: reviewError ? 'aiow-inline-error' : 'aiow-review-ok',
                role: reviewError ? 'alert' : 'status'
              }, reviewMessage)
            : null;
          children.push(
            h(
              'div',
              { className: 'aiow-panel', key: 'issues' },
              h('h2', { className: 'aiow-panel-title' }, t('issuesTitle')),
              issueRows.length ? h('div', { className: 'aiow-list' }, ...issueRows) : h('p', { className: 'aiow-small' }, t('noIssues')),
              listReviewNotice
            )
          );
          if (selectedDate) {
            const selectedIssue = issueEntries.find((issue) => issue.date === selectedDate);
            const readerNow = reader && reader.date === selectedDate ? reader : null;
            let readerBody;
            if (!readerNow || readerNow.loading) {
              readerBody = h('p', { className: 'aiow-small' }, t('readerLoading'));
            } else if (readerNow.error) {
              readerBody = h('div', { className: 'aiow-alert', style: { marginBottom: 0 } }, t('readerFailed') + '：' + readerNow.error);
            } else {
              readerBody = h('div', { className: 'aiow-article-wrap', dangerouslySetInnerHTML: { __html: readerNow.html } });
            }
            let reviewBody = null;
            if (selectedIssue && selectedIssue.status === 'in_progress') {
              reviewBody = h(
                'div',
                { className: 'aiow-review' },
                h('div', { className: 'aiow-review-title' }, t('reviewTitle')),
                h('p', null, t('reviewAfterFinalize'))
              );
            } else if (selectedIssue && (selectedIssue.status === 'local_ready' || selectedIssue.status === 'publish_failed')) {
              const approved = Boolean(selectedIssue.approval && selectedIssue.approval.approved);
              const stale = Boolean(selectedIssue.approval && selectedIssue.approval.stale);
              const mode = (snap.config && snap.config.publishMode) || 'draft';
              const reviewChildren = [h('div', { className: 'aiow-review-title', key: 'title' }, t('reviewTitle'))];
              if (stale) reviewChildren.push(h('p', { className: 'aiow-inline-error', key: 'stale' }, t('reviewStale')));
              if (approved) {
                reviewChildren.push(h('p', { className: 'aiow-review-ok', key: 'confirmed' }, t('reviewConfirmed')));
                reviewChildren.push(h('p', { key: 'mode' }, t('sendModeHint').replace('{mode}', t(MODE_KEYS[mode] || 'modeDraft'))));
              } else {
                reviewChildren.push(h('p', { key: 'intro' }, t('reviewIntro')));
              }
              if (!(snap.credentials && snap.credentials.configured)) {
                reviewChildren.push(h('p', { className: 'aiow-small', key: 'credential-hint' }, t('credentialsFirst')));
              }
              reviewChildren.push(h('div', { className: 'aiow-review-actions', key: 'actions' }, ...issueActionButtons(selectedIssue)));
              reviewBody = h('div', { className: 'aiow-review' }, ...reviewChildren);
            }
            const readerReviewNotice = reviewMessage && reviewMessageDate === selectedDate
              ? h('p', {
                  className: reviewError ? 'aiow-inline-error' : 'aiow-review-ok',
                  role: reviewError ? 'alert' : 'status'
                }, reviewMessage)
              : null;
            children.push(
              h(
                'div',
                { className: 'aiow-panel aiow-reader', key: 'reader' },
                h(
                  'div',
                  { className: 'aiow-reader-head' },
                  h('div', { className: 'aiow-reader-title' }, t('readerTitle') + (selectedIssue && selectedIssue.title ? ' · ' + selectedIssue.title : '')),
                  h('button', { type: 'button', className: 'aiow-btn aiow-btn-small', onClick: () => setSelectedDate(null) }, t('closeReader'))
                ),
                readerBody,
                reviewBody,
                readerReviewNotice
              )
            );
          }
        }

        children.push(
          h(
            'div',
            { className: 'aiow-footer', key: 'footer' },
            h('span', null, t('footer')),
            h('span', null, t('skillNote'))
          )
        );

        const composerBar = h(
          'div',
          { className: 'aiow-composer-bar', key: 'compose' },
          h(
            'div',
            { className: 'aiow-composer-inner' },
            h('textarea', {
              className: 'aiow-composer-input',
              value: composeText,
              rows: 1,
              placeholder: t('composerPlaceholder'),
              'aria-label': t('composeTitle'),
              title: t('composeHint'),
              onChange: (event) => setComposeText(event.target.value),
              onKeyDown: (event) => {
                if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                  event.preventDefault();
                  sendToChat();
                }
              }
            }),
            h(
              'button',
              { type: 'button', className: 'aiow-btn aiow-btn-primary aiow-composer-send', onClick: sendToChat, disabled: !composeText.trim() },
              t('composeButton')
            )
          ),
          composeError ? h('p', { className: 'aiow-inline-error aiow-composer-error', role: 'alert' }, composeError) : null
        );

        let configDialog = null;
        if (configOpen) {
          const hasSecretFile = Boolean(snap.credentials && snap.credentials.secretsFilePresent);
          configDialog = h(
              'div',
              {
                className: 'aiow-modal-backdrop',
                key: 'config-modal',
                role: 'presentation',
                onClick: (event) => { if (event.target === event.currentTarget) closeConfigDialog(); },
                onKeyDown: (event) => {
                  if (event.key === 'Escape') {
                    event.stopPropagation();
                    closeConfigDialog();
                  }
                }
              },
              h(
                'div',
                { className: 'aiow-modal', role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'aiow-config-title' },
                h('h2', { id: 'aiow-config-title' }, t('configDialogTitle')),
                h('p', null, t('configDialogIntro')),
                h(
                  'form',
                  { onSubmit: (event) => { event.preventDefault(); saveCredentialsAction(); } },
                  h(
                    'label',
                    { className: 'aiow-field' },
                    h('span', { className: 'aiow-field-label' }, t('appIdLabel')),
                    h('input', {
                      className: 'aiow-input',
                      type: 'text',
                      value: configAppId,
                      placeholder: hasSecretFile ? t('keepSavedPlaceholder') : t('appIdPlaceholder'),
                      autoFocus: true,
                      autoComplete: 'off',
                      spellCheck: false,
                      onChange: (event) => setConfigAppId(event.target.value)
                    })
                  ),
                  h(
                    'label',
                    { className: 'aiow-field' },
                    h('span', { className: 'aiow-field-label' }, t('appSecretLabel')),
                    h('input', {
                      className: 'aiow-input',
                      type: 'password',
                      value: configSecret,
                      placeholder: hasSecretFile ? t('keepSecretPlaceholder') : t('secretPlaceholder'),
                      autoComplete: 'new-password',
                      onChange: (event) => setConfigSecret(event.target.value)
                    })
                  ),
                  h('p', { className: 'aiow-small' }, t('configKeepHint')),
                  configError ? h('p', { className: 'aiow-inline-error', role: 'alert' }, configError) : null,
                  h(
                    'div',
                    { className: 'aiow-modal-actions' },
                    h('button', { type: 'button', className: 'aiow-btn', onClick: closeConfigDialog, disabled: configBusy }, t('configCancel')),
                    h('button', { type: 'submit', className: 'aiow-btn aiow-btn-primary', disabled: configBusy }, configBusy ? t('configSaving') : t('configSave'))
                  )
                )
              )
          );
        }

        return h(
          React.Fragment,
          null,
          h(
            'div',
            { className: 'aiow-root' },
            h('div', { className: 'aiow-scroll' }, h('div', { className: 'aiow-inner' }, ...children)),
            composerBar
          ),
          configDialog
        );
      };
    }

    return {
      inject: ['slots', 'locale', 'uiWorkspace'],
      apply(ctx) {
        const removeLocale = ctx.locale.register(NS, DICT);
        ctx.effect(() => removeLocale);
        const t = ctx.locale.bind(NS);
        const Workbench = makeWorkbench(t, ctx);

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register(
          {
            name: 'sidebar.panellist',
            id: 'ai-office-wechat',
            order: 67,
            label: () => t('navLabel')
          },
          SidebarIcon
        ));

        ctx.slots.inject('main', () => ctx.slots.register(
          { name: 'main', key: 'ai-office-wechat' },
          Workbench
        ));
      }
    };
  }
});
