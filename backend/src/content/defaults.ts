/**
 * 官网内容默认值（自动生成，请勿手改）
 *
 * 来源：yingnuoke-ai-site/src/data/site.ts
 * 重新生成：npm run content:defaults
 *
 * 后台保存的是「覆盖值」，前端把覆盖值深合并到这些默认值上，
 * 所以即使某个板块没填过，官网也不会白屏。
 */
export const SITE_DEFAULTS: Record<string, unknown> = {
  "site.config": {
    "brand": "英诺克",
    "brandShort": "英诺克",
    "logoUrl": "",
    "positioning": "让 AI 在企业里真正跑起来",
    "description": "我们为企业提供 AI 智能体定制开发、企业 AI 培训与 FDE 驻场交付服务，从场景验证到上线运营全程负责。",
    "nav": [
      {
        "label": "首页",
        "to": "/"
      },
      {
        "label": "业务",
        "to": "/services"
      },
      {
        "label": "AI 创作",
        "to": "/creation"
      },
      {
        "label": "案例",
        "to": "/projects"
      },
      {
        "label": "资讯",
        "to": "/news"
      },
      {
        "label": "关于我们",
        "to": "/about"
      },
      {
        "label": "团队",
        "to": "/team"
      }
    ],
    "contact": {
      "phone": "【联系电话】",
      "email": "【联系邮箱】",
      "wechat": "【微信号】",
      "address": "【办公地址】",
      "hours": "【工作时间】"
    },
    "social": [
      {
        "label": "微信公众号",
        "href": "#"
      },
      {
        "label": "知乎",
        "href": "#"
      },
      {
        "label": "脉脉",
        "href": "#"
      }
    ],
    "footer": {
      "copyright": "© 2026 英诺克 保留所有权利",
      "icp": "【ICP 备案号】"
    }
  },
  "site.home": {
    "highlights": [
      {
        "title": "从场景开始",
        "description": "先验证价值，再投入开发。每个项目都从一个可衡量的具体场景切入。"
      },
      {
        "title": "工程可落地",
        "description": "直面老旧系统、数据分散与权限限制，交付能真正上线的方案。"
      },
      {
        "title": "边界清晰",
        "description": "明确人工确认节点与数据使用范围，让自动化建立在可控之上。"
      },
      {
        "title": "能力留下",
        "description": "通过文档、培训与结对开发，把维护能力交还给客户团队。"
      }
    ],
    "processOverview": [
      {
        "step": "01",
        "title": "理解业务",
        "description": "访谈与跟班，找到真正值得解决的问题。"
      },
      {
        "step": "02",
        "title": "验证场景",
        "description": "用最小原型确认可行性与收益预期。"
      },
      {
        "step": "03",
        "title": "落地交付",
        "description": "分阶段开发、集成与试运行，持续校准。"
      },
      {
        "step": "04",
        "title": "移交陪伴",
        "description": "培训团队、交付文档，保留后续支持。"
      }
    ]
  },
  "site.services": [
    {
      "id": "agent",
      "title": "AI 智能体定制开发",
      "shortTitle": "智能体定制",
      "tagline": "把重复劳动交给可管控的智能体",
      "summary": "围绕真实业务流程设计智能体，完成从任务拆解、工具调用到人工确认的闭环，交付可上线、可监控、可迭代的系统。",
      "icon": "bot",
      "gradient": "from-blue-500/25 via-ink-800 to-ink-950",
      "banner": {
        "eyebrow": "业务 01 / AI AGENT",
        "title": "AI 智能体定制开发",
        "description": "不做演示用的玩具。我们从业务动线出发，把智能体嵌入现有系统，明确边界、权限与人工介入点，让它在真实工作里稳定产出。"
      },
      "capabilities": [
        {
          "title": "业务流程拆解",
          "description": "把模糊需求拆成可执行任务链，明确输入、输出与判断节点。",
          "icon": "workflow"
        },
        {
          "title": "企业知识接入",
          "description": "接入内部文档与数据库，通过检索增强让回答有据可查。",
          "icon": "database"
        },
        {
          "title": "系统集成",
          "description": "对接 ERP、CRM、OA 与自研系统，让智能体真正能调用工具。",
          "icon": "blocks"
        },
        {
          "title": "多智能体协同",
          "description": "按角色分工协作，在关键节点保留人工确认与回滚能力。",
          "icon": "users"
        },
        {
          "title": "权限与审计",
          "description": "分级授权、操作留痕、内容过滤，满足企业内部管控要求。",
          "icon": "shield"
        },
        {
          "title": "评估与迭代",
          "description": "建立任务成功率、人工接管率等指标，上线后持续优化。",
          "icon": "chart"
        }
      ],
      "scenarios": [
        {
          "title": "客服与售前问答",
          "description": "基于产品资料与历史工单应答，复杂问题自动转人工。"
        },
        {
          "title": "销售线索处理",
          "description": "自动完成线索清洗、分级、跟进提醒与CRM回填。"
        },
        {
          "title": "内部知识助手",
          "description": "统一检索制度、流程与技术文档，降低跨部门沟通成本。"
        },
        {
          "title": "文档与报表自动化",
          "description": "从多源数据生成日报、周报与合同初稿，人工复核后发出。"
        },
        {
          "title": "运营协同",
          "description": "监控异常、汇总状态、派发任务，辅助运营团队快速响应。"
        }
      ],
      "process": [
        {
          "step": "01",
          "title": "需求梳理",
          "description": "访谈业务与 IT，选定 1–2 个高价值、可衡量的场景。"
        },
        {
          "step": "02",
          "title": "场景验证",
          "description": "用最小原型验证可行性与收益，避免长周期投入。"
        },
        {
          "step": "03",
          "title": "方案设计",
          "description": "确定技术路线、数据接口、权限模型与验收标准。"
        },
        {
          "step": "04",
          "title": "开发集成",
          "description": "分阶段交付，每阶段可演示、可反馈、可调整。"
        },
        {
          "step": "05",
          "title": "试运行与调优",
          "description": "在真实环境跑数据，修正边界情况与错误路径。"
        },
        {
          "step": "06",
          "title": "交付与运维",
          "description": "移交文档与训练材料，提供监控与迭代支持。"
        }
      ],
      "delivery": {
        "cycle": "6–12 周（视场景复杂度）",
        "milestones": [
          "第 1–2 周：场景确认与原型验证",
          "第 3–6 周：开发与系统集成",
          "第 7–10 周：试运行与调优",
          "第 11–12 周：验收与移交"
        ]
      },
      "faqs": [
        {
          "question": "需要先准备哪些材料？",
          "answer": "一份业务流程说明、相关系统账号或接口文档，以及少量真实样本数据即可启动需求梳理。"
        },
        {
          "question": "智能体会不会直接做出错误决策？",
          "answer": "涉及金额、合同、对外回复等高风险动作会设置人工确认节点；智能体只执行授权范围内的操作。"
        },
        {
          "question": "数据安全如何保障？",
          "answer": "支持私有化部署与内网调用，数据不出企业环境；所有调用与修改均留痕可审计。"
        },
        {
          "question": "上线后需要多少人维护？",
          "answer": "通常由业务侧一名负责人维护问答库与规则，技术侧按月度进行模型与效果巡检。"
        },
        {
          "question": "效果不理想怎么办？",
          "answer": "我们按任务成功率与人工接管率持续跟踪，并约定迭代窗口，针对失败样本逐项优化。"
        }
      ],
      "related": [
        "fde",
        "training"
      ],
      "cta": {
        "title": "有一个想先验证的场景？",
        "description": "把业务流程讲给我们听，一起判断它是否适合用智能体解决。",
        "buttonText": "预约场景评估"
      }
    },
    {
      "id": "training",
      "title": "企业 AI 培训",
      "shortTitle": "企业 AI 培训",
      "tagline": "让团队真正用起来，而不只是听过",
      "summary": "按岗位设计课程与实操任务，把 AI 工具用在实际工作流里。培训结束后留下可复用的提示词库、案例库与内部使用规范。",
      "icon": "graduation",
      "gradient": "from-teal-400/25 via-ink-800 to-ink-950",
      "banner": {
        "eyebrow": "业务 02 / AI TRAINING",
        "title": "企业 AI 培训",
        "description": "拒绝空泛的趋势分享。课程围绕岗位真实任务展开，学员带着工作问题来，带着可运行的方法回去，并由内训机制承接后续落地。"
      },
      "capabilities": [
        {
          "title": "分层课程设计",
          "description": "按管理层、业务岗、技术岗设计不同深度的内容与练习。",
          "icon": "layers"
        },
        {
          "title": "岗位实操工作坊",
          "description": "用学员自己的真实任务做练习，当场产出可用结果。",
          "icon": "terminal"
        },
        {
          "title": "提示词与案例库",
          "description": "沉淀经过验证的提示词模板与业务案例，供团队复用。",
          "icon": "book"
        },
        {
          "title": "内部使用规范",
          "description": "明确数据边界、审核要求与工具选型，降低使用风险。",
          "icon": "clipboard"
        },
        {
          "title": "内训师培养",
          "description": "选拔并训练内部讲师，让能力在组织内持续扩散。",
          "icon": "users"
        },
        {
          "title": "效果跟踪",
          "description": "通过任务完成率与访谈反馈评估培训成效，补充复训。",
          "icon": "chart"
        }
      ],
      "scenarios": [
        {
          "title": "全员 AI 素养普及",
          "description": "建立共同认知，统一工具入口与基本使用规范。"
        },
        {
          "title": "业务部门实操",
          "description": "针对市场、销售、客服、财务等岗位设计专项练习。"
        },
        {
          "title": "管理者工作坊",
          "description": "讨论 AI 对业务的影响、团队分工与投入优先级。"
        },
        {
          "title": "研发团队提效",
          "description": "覆盖代码辅助、文档生成、测试与评审协作。"
        },
        {
          "title": "新员工入职培训",
          "description": "把 AI 工具使用纳入入职路径，缩短上手周期。"
        }
      ],
      "process": [
        {
          "step": "01",
          "title": "现状调研",
          "description": "访谈关键岗位，了解工具使用情况与真实痛点。"
        },
        {
          "step": "02",
          "title": "课程设计",
          "description": "按角色确定目标、练习任务与考核方式。"
        },
        {
          "step": "03",
          "title": "材料准备",
          "description": "整理企业专属案例、提示词模板与操作手册。"
        },
        {
          "step": "04",
          "title": "现场授课",
          "description": "讲解与实操交替进行，现场答疑并修正用法。"
        },
        {
          "step": "05",
          "title": "复训与陪跑",
          "description": "跟踪使用情况，安排答疑与进阶工作坊。"
        }
      ],
      "delivery": {
        "cycle": "2–6 周（含调研与复训）",
        "milestones": [
          "第 1 周：调研与课程设计",
          "第 2–3 周：材料准备与试讲",
          "第 4 周：正式授课",
          "第 5–6 周：跟踪与复训"
        ]
      },
      "faqs": [
        {
          "question": "培训对象是零基础可以吗？",
          "answer": "可以。课程从工具基本操作开始，练习任务按岗位分层，零基础学员也能完成。"
        },
        {
          "question": "是否支持线上培训？",
          "answer": "支持线上、线下与混合形式。实操环节会拆成小组，确保每位学员都有动手机会。"
        },
        {
          "question": "会用到公司真实数据吗？",
          "answer": "练习默认使用脱敏样本。如涉及真实数据，需提前确认合规要求与使用范围。"
        },
        {
          "question": "培训后会留下什么？",
          "answer": "交付课件、操作手册、提示词模板库、录播回放与一份可执行的后续推进建议。"
        },
        {
          "question": "如何衡量培训效果？",
          "answer": "通过课前课后任务对比、满意度问卷与一个月后的使用访谈综合评估。"
        }
      ],
      "related": [
        "agent",
        "fde"
      ],
      "cta": {
        "title": "想让团队系统性用起来？",
        "description": "告诉我们团队规模与岗位构成，我们会给出一份分阶段的培训建议。",
        "buttonText": "获取培训方案"
      }
    },
    {
      "id": "fde",
      "title": "FDE 驻场交付",
      "shortTitle": "FDE 驻场交付",
      "tagline": "工程师进现场，把方案跑通再撤出",
      "summary": "面向流程复杂、系统老旧、合规要求高的企业。我们的工程师进入业务现场，与团队一起完成诊断、原型、集成和移交。",
      "icon": "mapPin",
      "gradient": "from-indigo-500/25 via-ink-800 to-ink-950",
      "banner": {
        "eyebrow": "业务 03 / FORWARD DEPLOYED ENGINEER",
        "title": "FDE 驻场交付",
        "description": "有些问题靠远程会议讲不清楚。FDE 模式把工程能力放到业务现场，当天发现问题、当天调整方案，直到系统真正跑在你们的流程里。"
      },
      "capabilities": [
        {
          "title": "现场需求诊断",
          "description": "跟着真实流程走一遍，识别卡点与数据断点。",
          "icon": "search"
        },
        {
          "title": "快速原型",
          "description": "在现场直接做出可演示版本，让讨论有具体对象。",
          "icon": "rocket"
        },
        {
          "title": "数据打通与集成",
          "description": "处理老旧系统、导出文件与权限限制等现实问题。",
          "icon": "blocks"
        },
        {
          "title": "流程与制度配套",
          "description": "同步调整岗位职责、审批节点与操作规范。",
          "icon": "gitBranch"
        },
        {
          "title": "能力移交",
          "description": "通过结对开发与文档，把维护能力交给内部团队。",
          "icon": "handshake"
        },
        {
          "title": "持续技术陪伴",
          "description": "驻场结束后保留定期回访，处理新问题和新需求。",
          "icon": "clock"
        }
      ],
      "scenarios": [
        {
          "title": "流程复杂难以抽象",
          "description": "业务规则依赖经验判断，远程沟通难以还原全貌。"
        },
        {
          "title": "数据分散系统老旧",
          "description": "数据散落在表格与旧系统中，需要先做清洗与打通。"
        },
        {
          "title": "合规与审计要求高",
          "description": "需要在现场确认权限边界、留痕方式与审批流程。"
        },
        {
          "title": "内部缺少落地经验",
          "description": "团队有意愿但缺少方法，需要边做边带。"
        },
        {
          "title": "从 0 到 1 落地",
          "description": "没有现成方案可参照，需要有人长期驻场推动。"
        }
      ],
      "process": [
        {
          "step": "01",
          "title": "进场准备",
          "description": "明确目标、接口人与场地，约定驻场节奏与沟通机制。"
        },
        {
          "step": "02",
          "title": "现场诊断",
          "description": "观察真实流程，梳理数据现状与关键约束。"
        },
        {
          "step": "03",
          "title": "原型验证",
          "description": "一到两周内产出可用原型，与业务人员反复校准。"
        },
        {
          "step": "04",
          "title": "集成落地",
          "description": "打通系统与数据，处理异常路径与权限细节。"
        },
        {
          "step": "05",
          "title": "试运行",
          "description": "在真实业务量下运行，记录问题并逐项修正。"
        },
        {
          "step": "06",
          "title": "移交与撤场",
          "description": "完成文档、培训与交接，留下后续联系人。"
        }
      ],
      "delivery": {
        "cycle": "4–12 周驻场，支持按阶段续约",
        "milestones": [
          "第 1 周：进场与诊断",
          "第 2–3 周：原型验证",
          "第 4–8 周：集成与试运行",
          "第 9–12 周：移交与撤场"
        ]
      },
      "faqs": [
        {
          "question": "驻场需要什么条件？",
          "answer": "需要一处办公工位、业务与 IT 接口人，以及必要的系统访问权限。其余由我方团队准备。"
        },
        {
          "question": "驻场期间产出什么？",
          "answer": "每周有进度小结，阶段结束交付可运行原型、接口文档、问题清单与下一阶段计划。"
        },
        {
          "question": "是否必须全职驻场？",
          "answer": "可以按周或按阶段安排，常见模式为每周三到四天现场、其余时间远程支持。"
        },
        {
          "question": "撤场后如何维护？",
          "answer": "移交前完成结对开发与文档讲解，并约定回访周期；也可转为按月技术支持。"
        },
        {
          "question": "与智能体开发有什么不同？",
          "answer": "智能体开发交付的是系统，FDE 更强调现场协作与流程改造，通常同时包含系统、规范和团队能力。"
        }
      ],
      "related": [
        "agent",
        "training"
      ],
      "cta": {
        "title": "问题复杂，讲不清楚？",
        "description": "让我们到现场看一遍流程，再给出可执行的落地路径。",
        "buttonText": "申请驻场评估"
      }
    }
  ],
  "site.projects": [
    {
      "id": "equipment-knowledge-agent",
      "title": "设备知识智能助手",
      "client": "【客户 A】· 装备制造企业",
      "industry": "制造业",
      "serviceId": "agent",
      "summary": "把散落在手册、工单与微信群里的设备经验，变成一线可查、可追问的知识助手。",
      "gradient": "from-blue-500/25 via-ink-800 to-ink-950",
      "tags": [
        "知识助手",
        "检索增强",
        "私有化部署"
      ],
      "background": "客户有 12 个生产基地，设备维修经验主要依赖老师傅口传。新员工遇到故障时需要在多个系统间翻找手册，平均定位时间长，且同类问题反复出现。原有知识库更新滞后，搜索命中率低。",
      "solution": "我们梳理了 8 类高频故障场景，把设备手册、维修工单与责任人经验整理成结构化知识库，并部署在企业内网。智能体支持按型号、故障现象追问，回答附带原文出处；无法确认的情况自动转交值班工程师。",
      "process": [
        {
          "step": "01",
          "title": "场景梳理",
          "description": "与 3 个基地的维修班组跟班一周，确定 8 类高频问题。"
        },
        {
          "step": "02",
          "title": "知识治理",
          "description": "清洗 4,600 份文档，建立型号与故障的关联索引。"
        },
        {
          "step": "03",
          "title": "原型验证",
          "description": "用 200 条历史工单做回归测试，校准回答准确率。"
        },
        {
          "step": "04",
          "title": "内网部署",
          "description": "接入统一身份认证，按基地与岗位控制可见范围。"
        },
        {
          "step": "05",
          "title": "推广运营",
          "description": "培训各基地种子用户，建立知识贡献与更新机制。"
        }
      ],
      "metrics": [
        {
          "value": "68%",
          "label": "故障定位时间缩短"
        },
        {
          "value": "4,600+",
          "label": "文档纳入知识库"
        },
        {
          "value": "92%",
          "label": "高频问题首答可用率"
        },
        {
          "value": "12",
          "label": "基地完成部署"
        }
      ],
      "testimonial": {
        "quote": "最意外的收获不是答得快，而是老师傅的经验终于被留下来了。新人问问题的方式也变了。",
        "author": "【客户联系人 A】",
        "position": "设备工程部负责人"
      }
    },
    {
      "id": "sales-lead-agent",
      "title": "销售线索跟进智能体",
      "client": "【客户 B】· 连锁零售企业",
      "industry": "零售",
      "serviceId": "agent",
      "summary": "线索从表单到 CRM 再到跟进提醒，全流程自动流转，销售把时间花在真正有价值的沟通上。",
      "gradient": "from-teal-400/25 via-ink-800 to-ink-950",
      "tags": [
        "销售提效",
        "CRM 集成",
        "任务编排"
      ],
      "background": "客户每月从多个渠道获得数千条线索，分配与首次跟进依赖人工整理。高峰期响应延迟明显，部分线索在流转中丢失，管理层缺少统一的转化数据视图。",
      "solution": "我们构建了线索处理智能体：自动清洗重复与无效信息、按区域与产品意向分级、写入 CRM 并生成跟进任务。超出规则范围的情况转人工判断，所有动作留痕。管理层看板按渠道展示响应时长与转化漏斗。",
      "process": [
        {
          "step": "01",
          "title": "链路盘点",
          "description": "梳理 6 个线索来源与现有 CRM 字段结构。"
        },
        {
          "step": "02",
          "title": "规则共建",
          "description": "与销售团队确定分级标准与转人工条件。"
        },
        {
          "step": "03",
          "title": "集成开发",
          "description": "对接表单、企微与 CRM，完成任务自动创建。"
        },
        {
          "step": "04",
          "title": "灰度上线",
          "description": "先在两个区域试运行两周，修正误判规则。"
        },
        {
          "step": "05",
          "title": "全国推广",
          "description": "同步培训与操作规范，按月复盘转化数据。"
        }
      ],
      "metrics": [
        {
          "value": "3.2 倍",
          "label": "首次响应速度提升"
        },
        {
          "value": "41%",
          "label": "线索转化率提升"
        },
        {
          "value": "6",
          "label": "渠道统一接入"
        },
        {
          "value": "0",
          "label": "线索漏跟（上线后）"
        }
      ],
      "testimonial": {
        "quote": "以前每天先花一小时整理线索，现在打开系统就是排好序的任务列表。规则也是我们共同定的，团队接受度高。",
        "author": "【客户联系人 B】",
        "position": "销售运营总监"
      }
    },
    {
      "id": "finance-ai-literacy",
      "title": "全员 AI 素养提升项目",
      "client": "【客户 C】· 区域性金融机构",
      "industry": "金融",
      "serviceId": "training",
      "summary": "面向 600 名员工的通识课程 + 岗位工作坊，建立统一的 AI 使用边界与工具入口。",
      "gradient": "from-indigo-500/25 via-ink-800 to-ink-950",
      "tags": [
        "全员培训",
        "合规边界",
        "内训师"
      ],
      "background": "客户内部已有多人自发使用 AI 工具，但用法分散、工具不统一，部分员工将敏感信息粘贴到公共平台。管理层希望在不阻碍使用的前提下，明确合规边界并提升整体效率。",
      "solution": "我们设计了三层课程：全员通识、岗位实操与管理者工作坊。所有练习使用脱敏样本，配套发布内部工具清单与数据使用规范，并培养 12 名内训师承接后续复训。",
      "process": [
        {
          "step": "01",
          "title": "调研访谈",
          "description": "访谈 24 名员工与 6 名管理者，识别典型用法与风险点。"
        },
        {
          "step": "02",
          "title": "课程开发",
          "description": "按岗位编写 9 个实操任务与配套操作手册。"
        },
        {
          "step": "03",
          "title": "分批授课",
          "description": "完成 18 场培训，覆盖全部 600 名员工。"
        },
        {
          "step": "04",
          "title": "规范发布",
          "description": "输出工具清单与数据使用规范，同步到内网。"
        },
        {
          "step": "05",
          "title": "内训师交接",
          "description": "12 名内训师完成试讲与认证，接手后续复训。"
        }
      ],
      "metrics": [
        {
          "value": "600",
          "label": "员工完成培训"
        },
        {
          "value": "9",
          "label": "岗位实操任务"
        },
        {
          "value": "12",
          "label": "内部讲师认证"
        },
        {
          "value": "4.8/5",
          "label": "课程满意度"
        }
      ],
      "testimonial": {
        "quote": "规范比想象中更容易落地，因为员工在培训里已经知道什么能用、什么不能用。",
        "author": "【客户联系人 C】",
        "position": "人力资源部负责人"
      }
    },
    {
      "id": "rd-ai-workshop",
      "title": "研发团队 AI 协作培训",
      "client": "【客户 D】· 软件企业",
      "industry": "科技",
      "serviceId": "training",
      "summary": "把 AI 编码助手用进真实研发流程，覆盖需求理解、代码编写、测试与评审四个环节。",
      "gradient": "from-blue-500/20 via-ink-800 to-ink-950",
      "tags": [
        "研发提效",
        "实操工作坊",
        "代码评审"
      ],
      "background": "客户研发团队已采购 AI 编码工具，但使用率不足三成。开发者反馈生成结果不稳定，评审环节缺少统一标准，管理者也无法判断投入是否产生收益。",
      "solution": "我们以团队真实代码库为素材设计工作坊，讲解如何给出有效上下文、如何拆分任务、如何审查生成代码。同时输出评审清单与提示词模板库，并通过两周陪跑跟踪采用情况。",
      "process": [
        {
          "step": "01",
          "title": "基线测量",
          "description": "统计培训前的工具使用率与交付周期数据。"
        },
        {
          "step": "02",
          "title": "任务设计",
          "description": "选取 6 个真实研发任务作为练习素材。"
        },
        {
          "step": "03",
          "title": "工作坊实施",
          "description": "分 4 场完成讲解、实操与互评。"
        },
        {
          "step": "04",
          "title": "清单沉淀",
          "description": "输出代码评审清单与提示词模板库。"
        },
        {
          "step": "05",
          "title": "两周陪跑",
          "description": "每周答疑，跟踪采用率与交付周期变化。"
        }
      ],
      "metrics": [
        {
          "value": "82%",
          "label": "工具周活跃率"
        },
        {
          "value": "27%",
          "label": "需求到提测周期缩短"
        },
        {
          "value": "6",
          "label": "真实任务进入课程"
        },
        {
          "value": "4",
          "label": "场次工作坊"
        }
      ],
      "testimonial": {
        "quote": "课程没有讲概念，全程在改我们自己的代码。评审清单现在直接贴在团队文档里。",
        "author": "【客户联系人 D】",
        "position": "研发总监"
      }
    },
    {
      "id": "supply-chain-fde",
      "title": "供应链调度驻场落地",
      "client": "【客户 E】· 消费品企业",
      "industry": "消费品",
      "serviceId": "fde",
      "summary": "工程师在现场八周，打通四个系统的数据，把人工排产变成可解释的辅助决策。",
      "gradient": "from-teal-400/20 via-ink-800 to-ink-950",
      "tags": [
        "驻场交付",
        "系统集成",
        "辅助决策"
      ],
      "background": "客户排产依赖三位资深员工经验，数据在 ERP、MES、Excel 和微信群之间流转。远程方案无法还原现场判断逻辑，此前两轮外部咨询都止于报告。",
      "solution": "FDE 工程师驻场八周，跟随排产班组完整走完两个调度周期，梳理出 37 条规则。随后构建辅助排产工具，输出建议与依据，由班组确认后执行。系统与现有 ERP、MES 打通，所有调整留痕。",
      "process": [
        {
          "step": "01",
          "title": "进场观察",
          "description": "跟随班组两个完整调度周期，记录判断依据。"
        },
        {
          "step": "02",
          "title": "规则梳理",
          "description": "与业务共同确认 37 条排产规则与例外处理。"
        },
        {
          "step": "03",
          "title": "原型验证",
          "description": "用历史订单回测，比对人工与建议结果。"
        },
        {
          "step": "04",
          "title": "系统打通",
          "description": "对接 ERP 与 MES，处理数据口径不一致问题。"
        },
        {
          "step": "05",
          "title": "并行运行",
          "description": "新旧流程并行四周，逐步提升建议采纳比例。"
        },
        {
          "step": "06",
          "title": "移交撤场",
          "description": "完成文档、培训与交接，保留月度回访。"
        }
      ],
      "metrics": [
        {
          "value": "37",
          "label": "业务规则沉淀"
        },
        {
          "value": "31%",
          "label": "排产耗时缩短"
        },
        {
          "value": "86%",
          "label": "建议采纳率"
        },
        {
          "value": "8 周",
          "label": "现场驻场周期"
        }
      ],
      "testimonial": {
        "quote": "他们不是来交报告的，是真的坐在我们旁边把每一个例外情况问清楚了。这才叫落地。",
        "author": "【客户联系人 E】",
        "position": "供应链负责人"
      }
    },
    {
      "id": "contract-review-fde",
      "title": "合同审核流程驻场改造",
      "client": "【客户 F】· 工程服务企业",
      "industry": "专业服务",
      "serviceId": "fde",
      "summary": "在合规前提下，把合同初审从人工逐条阅读变成带依据的风险提示。",
      "gradient": "from-indigo-500/20 via-ink-800 to-ink-950",
      "tags": [
        "驻场交付",
        "合同审核",
        "私有化部署"
      ],
      "background": "客户法务团队每月审核数百份合同，标准条款占用大量时间，真正的风险条款反而被淹没。由于数据敏感，任何外部工具都需在客户内网运行。",
      "solution": "我们驻场梳理了标准条款库与历史风险案例，在内网部署合同初审工具。系统逐条标注偏离标准的条款并给出依据，法务只需复核提示项。所有原始文件不离开内网。",
      "process": [
        {
          "step": "01",
          "title": "合规确认",
          "description": "与法务与安全部门确认数据边界和部署方式。"
        },
        {
          "step": "02",
          "title": "条款梳理",
          "description": "整理 22 类标准条款与 140 个历史风险样本。"
        },
        {
          "step": "03",
          "title": "内网部署",
          "description": "完成私有化部署与权限配置。"
        },
        {
          "step": "04",
          "title": "并行校验",
          "description": "用历史合同比对系统提示与人工结论。"
        },
        {
          "step": "05",
          "title": "培训移交",
          "description": "培训法务团队并交付维护文档。"
        }
      ],
      "metrics": [
        {
          "value": "55%",
          "label": "初审时间缩短"
        },
        {
          "value": "140",
          "label": "风险样本入库"
        },
        {
          "value": "22 类",
          "label": "标准条款覆盖"
        },
        {
          "value": "100%",
          "label": "数据留存内网"
        }
      ],
      "testimonial": {
        "quote": "系统把明显没问题的条款先筛掉，我们终于能把精力放在真正需要判断的地方。",
        "author": "【客户联系人 F】",
        "position": "法务负责人"
      }
    }
  ],
  "site.team": {
    "categories": [
      "全部",
      "管理",
      "技术",
      "交付",
      "运营"
    ],
    "items": [
      {
        "id": "m01",
        "name": "【姓名 01】",
        "role": "创始人 / CEO",
        "bio": "负责公司战略与客户选择，长期关注 AI 在企业中的实际落地路径。",
        "tags": [
          "战略",
          "客户共创"
        ],
        "category": "管理",
        "initial": "01",
        "gradient": "from-blue-500/40 to-indigo-600/20"
      },
      {
        "id": "m02",
        "name": "【姓名 02】",
        "role": "联合创始人 / COO",
        "bio": "负责交付体系与团队运营，确保每个项目有清晰的验收标准。",
        "tags": [
          "交付管理",
          "组织运营"
        ],
        "category": "管理",
        "initial": "02",
        "gradient": "from-teal-400/40 to-cyan-600/20"
      },
      {
        "id": "m03",
        "name": "【姓名 03】",
        "role": "首席 AI 工程师",
        "bio": "负责智能体架构与技术选型，偏好克制、可维护的工程方案。",
        "tags": [
          "智能体架构",
          "模型工程"
        ],
        "category": "技术",
        "initial": "03",
        "gradient": "from-blue-500/40 to-sky-600/20"
      },
      {
        "id": "m04",
        "name": "【姓名 04】",
        "role": "算法负责人",
        "bio": "专注检索增强与效果评估，把模糊的“效果”变成可测量的指标。",
        "tags": [
          "检索增强",
          "评估体系"
        ],
        "category": "技术",
        "initial": "04",
        "gradient": "from-indigo-500/40 to-blue-600/20"
      },
      {
        "id": "m05",
        "name": "【姓名 05】",
        "role": "后端与集成工程师",
        "bio": "处理系统与数据对接中的现实问题，熟悉大型企业遗留环境。",
        "tags": [
          "系统集成",
          "数据工程"
        ],
        "category": "技术",
        "initial": "05",
        "gradient": "from-teal-400/40 to-emerald-600/20"
      },
      {
        "id": "m06",
        "name": "【姓名 06】",
        "role": "FDE 负责人",
        "bio": "常驻客户现场，擅长把复杂业务流程拆解成可执行任务。",
        "tags": [
          "驻场交付",
          "流程诊断"
        ],
        "category": "交付",
        "initial": "06",
        "gradient": "from-cyan-500/40 to-blue-600/20"
      },
      {
        "id": "m07",
        "name": "【姓名 07】",
        "role": "交付工程师",
        "bio": "负责原型开发与试运行支持，习惯用可演示的结果推进讨论。",
        "tags": [
          "原型开发",
          "现场支持"
        ],
        "category": "交付",
        "initial": "07",
        "gradient": "from-sky-500/40 to-indigo-600/20"
      },
      {
        "id": "m08",
        "name": "【姓名 08】",
        "role": "培训与内容负责人",
        "bio": "设计岗位化课程与实操任务，让培训产出能被直接复用。",
        "tags": [
          "课程设计",
          "内训师培养"
        ],
        "category": "运营",
        "initial": "08",
        "gradient": "from-emerald-400/40 to-teal-600/20"
      }
    ]
  },
  "site.about": {
    "intro": {
      "title": "把 AI 从演示带回业务现场",
      "paragraphs": [
        "我们是一家专注企业 AI 落地的技术服务公司。成立至今，我们只做三件事：定制智能体、培训团队、派人到现场把方案跑通。",
        "我们相信，AI 项目的难点不在模型本身，而在于是否理解业务、能否接入现有系统、以及有没有人愿意为最终结果负责。因此我们从场景验证开始，以可运行、可移交的系统结束。",
        "客户覆盖制造、零售、金融、消费品与专业服务等行业。我们保持小规模，确保每个项目都由核心成员直接参与。"
      ]
    },
    "mission": {
      "title": "使命",
      "description": "让 AI 成为企业里可用、可控、可衡量的生产力，而不是一次性的技术展示。"
    },
    "vision": {
      "title": "愿景",
      "description": "成为企业最愿意长期合作的 AI 落地伙伴：懂业务、守边界、对结果负责。"
    },
    "timeline": [
      {
        "year": "2020",
        "title": "团队成立",
        "description": "由几位长期从事企业软件与机器学习工程的成员共同创立。"
      },
      {
        "year": "2021",
        "title": "首个智能体项目上线",
        "description": "为制造企业交付内部知识助手，确立“场景优先”的方法。"
      },
      {
        "year": "2022",
        "title": "建立培训业务",
        "description": "把项目中的方法论沉淀为岗位化课程，服务首批 10 家企业。"
      },
      {
        "year": "2023",
        "title": "推出 FDE 驻场模式",
        "description": "针对复杂流程推出驻场交付，工程师进入客户现场协同工作。"
      },
      {
        "year": "2024",
        "title": "完成行业深耕",
        "description": "累计交付 40+ 项目，覆盖制造、零售、金融与消费品行业。"
      },
      {
        "year": "2026",
        "title": "持续迭代",
        "description": "完善评估体系与私有化部署能力，保持小而精的交付团队。"
      }
    ],
    "capabilities": [
      {
        "title": "业务理解",
        "description": "愿意花时间跟完真实流程，而不是只听需求陈述。",
        "icon": "search"
      },
      {
        "title": "工程实现",
        "description": "从原型到生产环境，处理集成、权限与异常路径。",
        "icon": "code"
      },
      {
        "title": "效果评估",
        "description": "为每个项目定义可测量的指标，并持续优化。",
        "icon": "chart"
      },
      {
        "title": "知识转移",
        "description": "交付文档、培训与结对开发，让团队具备维护能力。",
        "icon": "handshake"
      },
      {
        "title": "合规意识",
        "description": "尊重数据边界，支持私有化部署与操作留痕。",
        "icon": "shield"
      },
      {
        "title": "长期陪伴",
        "description": "项目结束后保留回访与迭代支持，不做一次性交付。",
        "icon": "clock"
      }
    ],
    "stats": [
      {
        "value": "40+",
        "label": "累计交付项目"
      },
      {
        "value": "6",
        "label": "覆盖行业"
      },
      {
        "value": "12",
        "label": "驻场交付案例"
      },
      {
        "value": "92%",
        "label": "客户续约意向"
      }
    ]
  },
  "site.faq": {
    "contact": [
      {
        "question": "一次咨询大概需要多长时间？",
        "answer": "首次沟通约 30 分钟，我们会了解业务现状与大致目标，并判断是否适合继续深入。"
      },
      {
        "question": "你们会先收费吗？",
        "answer": "初步沟通与场景评估不收费。进入方案设计阶段后，我们会先给出范围、周期与报价，确认后再启动。"
      },
      {
        "question": "没有明确需求可以联系吗？",
        "answer": "可以。很多合作始于“我们想用 AI，但不知道从哪开始”。我们会一起梳理候选场景。"
      },
      {
        "question": "支持哪些部署方式？",
        "answer": "支持公有云、企业专有云与内网私有化部署，具体方式依据数据合规要求确定。"
      },
      {
        "question": "项目结束后还能找到你们吗？",
        "answer": "可以。每个项目都会保留对接人与回访周期，也可签订年度技术支持协议。"
      },
      {
        "question": "如何成为合作伙伴？",
        "answer": "欢迎在留言中注明合作意图，我们会安排相关负责人沟通。"
      }
    ]
  },
  "site.creation": {
    "home": {
      "eyebrow": "AI 内容创作",
      "title": "从一段描述到一支成片",
      "description": "把内容生产中重复、耗时的环节交给 AI：图、视频、营销方案、剪辑、配乐、封面与字幕，按需要单独使用或串成一条流水线。",
      "highlights": [
        {
          "title": "按场景优化",
          "description": "每类输出都针对真实用途调整，不是通用模型的原始结果。"
        },
        {
          "title": "可继续编辑",
          "description": "交付的是可复用的素材与工程文件，方便团队继续打磨。"
        },
        {
          "title": "授权清晰",
          "description": "配乐、字体与模板使用可商用资源，减少版权顾虑。"
        },
        {
          "title": "组合使用",
          "description": "七项能力可单独启动，也能串起从创意到成品的完整流程。"
        }
      ]
    },
    "services": [
      {
        "id": "text-to-image",
        "title": "文生图创作",
        "shortTitle": "文转图",
        "icon": "image",
        "gradient": "from-blue-300/40 via-white to-slate-100",
        "tagline": "文字描述直接出产品级视觉",
        "summary": "输入文字描述，面向产品展示、人像写真、广告宣传三类方向生成配图，可指定构图、风格与画面比例。",
        "banner": {
          "eyebrow": "AI 创作 01 / TEXT TO IMAGE",
          "title": "文生图创作",
          "description": "从一句产品描述到一张可用的视觉稿。按产品展示、人像写真、广告宣传三类场景优化，输出适合电商、海报与社媒的构图。"
        },
        "demo": {
          "intro": "填写画面描述并选择方向，预览会按你的输入生成一张示意视觉。",
          "fields": [
            {
              "key": "prompt",
              "label": "画面描述",
              "type": "textarea",
              "placeholder": "例如：一款哑光黑色的便携咖啡机，放在浅色台面上，晨光侧照，极简风格"
            }
          ],
          "choices": [
            {
              "key": "direction",
              "label": "创作方向",
              "items": [
                {
                  "id": "product",
                  "label": "产品展示",
                  "desc": "突出材质与细节"
                },
                {
                  "id": "portrait",
                  "label": "人像写真",
                  "desc": "自然光与构图"
                },
                {
                  "id": "ad",
                  "label": "广告宣传",
                  "desc": "强视觉冲击"
                }
              ]
            },
            {
              "key": "ratio",
              "label": "画面比例",
              "items": [
                {
                  "id": "1:1",
                  "label": "1:1"
                },
                {
                  "id": "4:3",
                  "label": "4:3"
                },
                {
                  "id": "9:16",
                  "label": "9:16"
                }
              ]
            }
          ],
          "resultLabel": "生成预览"
        },
        "capabilities": [
          {
            "title": "产品展示图",
            "description": "保留产品结构、材质与Logo位置，适配电商详情页与详情页主图。",
            "icon": "package"
          },
          {
            "title": "人像写真",
            "description": "自然光、景深与构图控制，适用于品牌人物与形象照。",
            "icon": "person"
          },
          {
            "title": "广告宣传图",
            "description": "强化主体与对比，输出可用于海报与信息流的视觉。",
            "icon": "campaign"
          },
          {
            "title": "多比例输出",
            "description": "同一创意适配横版、方版与竖版，减少重复沟通。",
            "icon": "crop"
          }
        ],
        "scenarios": [
          {
            "title": "电商上新",
            "description": "在没有实拍条件时先产出主图与场景图的参考方向。"
          },
          {
            "title": "广告投放",
            "description": "为不同人群快速生成多版创意做A/B测试。"
          },
          {
            "title": "品牌物料",
            "description": "统一视觉调性，补充手册与官网所需的配图。"
          }
        ],
        "process": [
          {
            "step": "01",
            "title": "明确方向",
            "description": "确定用途、画面主体与输出比例。"
          },
          {
            "step": "02",
            "title": "生成初稿",
            "description": "按描述产出多版候选，挑出可用方向。"
          },
          {
            "step": "03",
            "title": "局部调整",
            "description": "针对构图、配色与文字区域做迭代。"
          },
          {
            "step": "04",
            "title": "交付成品",
            "description": "输出多尺寸文件与使用说明。"
          }
        ],
        "faqs": [
          {
            "question": "可以指定品牌色吗？",
            "answer": "可以。在画面描述中给出色值或参考图，我们会以此为约束生成。"
          },
          {
            "question": "生成图能直接商用吗？",
            "answer": "正式项目会经过人工复核与必要修改后再交付，确保文字与产品细节准确。"
          },
          {
            "question": "一次能出几版？",
            "answer": "常规为每个方向提供 3–5 版候选，按项目约定调整。"
          }
        ],
        "cta": {
          "title": "需要一批产品视觉？",
          "description": "把产品资料发我们，先出几版方向再决定投入。",
          "buttonText": "咨询文生图"
        }
      },
      {
        "id": "text-to-video",
        "title": "文图生视频",
        "shortTitle": "图/文生视频",
        "icon": "movie",
        "gradient": "from-indigo-300/40 via-white to-slate-100",
        "tagline": "参考图或提示词生成短视频",
        "summary": "根据一张参考图或一段文字生成动态视频，时长可在 5 秒到 30 秒之间选择，适合产品动效与社媒短片。",
        "banner": {
          "eyebrow": "AI 创作 02 / IMAGE & TEXT TO VIDEO",
          "title": "图 / 文生视频",
          "description": "让静图动起来，或直接用文字生成一段短片。时长按平台需求选择，最长 30 秒，输出可直接进入后期流程。"
        },
        "demo": {
          "intro": "选择起始方式、填写内容并设定时长，预览区会展示生成进度与成片信息。",
          "fields": [
            {
              "key": "source",
              "label": "参考图或提示词",
              "type": "text",
              "placeholder": "例如：银色耳机在深色背景上缓慢旋转，镜头轻微推近"
            },
            {
              "key": "upload",
              "label": "参考图（可选）",
              "type": "upload",
              "placeholder": "点击选择本地图片"
            }
          ],
          "choices": [
            {
              "key": "duration",
              "label": "视频时长",
              "items": [
                {
                  "id": "5s",
                  "label": "5 秒",
                  "desc": "信息流短片"
                },
                {
                  "id": "10s",
                  "label": "10 秒",
                  "desc": "产品动效"
                },
                {
                  "id": "15s",
                  "label": "15 秒",
                  "desc": "社媒主内容"
                },
                {
                  "id": "30s",
                  "label": "30 秒",
                  "desc": "完整叙事"
                }
              ]
            }
          ],
          "resultLabel": "成片预览"
        },
        "capabilities": [
          {
            "title": "图生视频",
            "description": "以一张产品图或场景图为起点生成自然运动。",
            "icon": "photo"
          },
          {
            "title": "文生视频",
            "description": "直接从文字描述生成镜头与运镜。",
            "icon": "edit"
          },
          {
            "title": "时长可选",
            "description": "5 至 30 秒按平台与预算灵活选择。",
            "icon": "schedule"
          },
          {
            "title": "镜头控制",
            "description": "指定推拉、旋转、平移等基础运镜方式。",
            "icon": "videocam"
          }
        ],
        "scenarios": [
          {
            "title": "产品动效",
            "description": "让静态产品图产生旋转、光影流动等效果。"
          },
          {
            "title": "社媒短片",
            "description": "快速产出适合信息流投放的短视频素材。"
          },
          {
            "title": "概念预演",
            "description": "在实拍前用生成视频验证镜头与节奏。"
          }
        ],
        "process": [
          {
            "step": "01",
            "title": "确定起点",
            "description": "提供参考图或文字描述，选定时长。"
          },
          {
            "step": "02",
            "title": "生成样片",
            "description": "产出候选片段，检查运动是否自然。"
          },
          {
            "step": "03",
            "title": "调整镜头",
            "description": "修正运镜与节奏，补充转场。"
          },
          {
            "step": "04",
            "title": "输出成片",
            "description": "交付指定格式与分辨率的视频文件。"
          }
        ],
        "faqs": [
          {
            "question": "最长支持多少秒？",
            "answer": "单次生成最长 30 秒。更长的片子建议分段生成后剪辑合成。"
          },
          {
            "question": "参考图有什么要求？",
            "answer": "清晰、主体居中的图片效果最好；人物与产品图需确认使用授权。"
          },
          {
            "question": "可以控制镜头运动吗？",
            "answer": "可以指定推近、拉远、平移与旋转，复杂运镜建议在生成后剪辑处理。"
          }
        ],
        "cta": {
          "title": "想让产品图动起来？",
          "description": "发一张参考图给我们，先做一段短样片看效果。",
          "buttonText": "咨询生视频"
        }
      },
      {
        "id": "marketing-plan",
        "title": "企业营销方案",
        "shortTitle": "营销方案",
        "icon": "campaign",
        "gradient": "from-teal-300/40 via-white to-slate-100",
        "tagline": "把产品资料变成图文方案",
        "summary": "输入产品资料、照片、目标人群与投放平台，生成一份包含定位、卖点、内容结构与渠道节奏的图文营销方案。",
        "banner": {
          "eyebrow": "AI 创作 03 / MARKETING PLAN",
          "title": "企业营销方案",
          "description": "不是套模板。我们将产品信息、人群特征与平台规则放在一起，输出能直接讨论和执行的图文方案初稿。"
        },
        "demo": {
          "intro": "填写产品与人群信息，预览区会按输入拼装一份结构化方案框架。",
          "fields": [
            {
              "key": "product",
              "label": "产品名称与简介",
              "type": "textarea",
              "placeholder": "例如：便携咖啡机，主打办公室与差旅场景，重量 480g"
            },
            {
              "key": "selling",
              "label": "核心卖点",
              "type": "text",
              "placeholder": "例如：一键萃取、免清洗、USB 充电"
            },
            {
              "key": "photos",
              "label": "产品照片",
              "type": "upload",
              "placeholder": "点击选择本地图片（可多选）"
            }
          ],
          "choices": [
            {
              "key": "audience",
              "label": "面向人群",
              "items": [
                {
                  "id": "white-collar",
                  "label": "都市白领"
                },
                {
                  "id": "business",
                  "label": "商务差旅"
                },
                {
                  "id": "student",
                  "label": "学生群体"
                },
                {
                  "id": "family",
                  "label": "家庭用户"
                }
              ]
            },
            {
              "key": "platform",
              "label": "投放平台",
              "items": [
                {
                  "id": "xiaohongshu",
                  "label": "小红书"
                },
                {
                  "id": "douyin",
                  "label": "抖音"
                },
                {
                  "id": "wechat",
                  "label": "公众号"
                },
                {
                  "id": "ecommerce",
                  "label": "电商平台"
                }
              ]
            }
          ],
          "resultLabel": "方案框架预览"
        },
        "capabilities": [
          {
            "title": "人群定位",
            "description": "把产品特点与目标人群的日常场景对应起来。",
            "icon": "groups"
          },
          {
            "title": "卖点梳理",
            "description": "区分核心卖点与辅助信息，避免信息堆砌。",
            "icon": "lightbulb"
          },
          {
            "title": "内容结构",
            "description": "按平台习惯给出标题、图文顺序与互动引导。",
            "icon": "article"
          },
          {
            "title": "渠道节奏",
            "description": "排列投放顺序与频次，形成可执行的排期。",
            "icon": "calendar"
          }
        ],
        "scenarios": [
          {
            "title": "新品上市",
            "description": "在短时间确定定位与首批内容方向。"
          },
          {
            "title": "渠道拓展",
            "description": "针对新平台重构已有的产品表达。"
          },
          {
            "title": "活动推广",
            "description": "围绕促销节点规划内容与投放节奏。"
          }
        ],
        "process": [
          {
            "step": "01",
            "title": "收集资料",
            "description": "汇总产品信息、照片与历史投放数据。"
          },
          {
            "step": "02",
            "title": "生成初稿",
            "description": "产出定位、卖点、内容结构与排期。"
          },
          {
            "step": "03",
            "title": "人工校准",
            "description": "结合市场判断修正表达与优先级。"
          },
          {
            "step": "04",
            "title": "交付方案",
            "description": "输出图文方案文档与配套素材清单。"
          }
        ],
        "faqs": [
          {
            "question": "需要准备哪些资料？",
            "answer": "产品说明、照片、目标人群与计划投放的平台即可，资料越具体方案越贴合。"
          },
          {
            "question": "方案能直接用吗？",
            "answer": "生成的是可讨论的初稿，建议结合团队经验校准后再执行。"
          },
          {
            "question": "支持多平台同时规划吗？",
            "answer": "支持。我们会按平台特性分别给出内容结构与节奏建议。"
          }
        ],
        "cta": {
          "title": "准备做一轮推广？",
          "description": "把产品资料发来，先出一份方案框架供团队讨论。",
          "buttonText": "咨询营销方案"
        }
      },
      {
        "id": "video-editing",
        "title": "智能视频剪辑",
        "shortTitle": "视频剪辑",
        "icon": "contentCut",
        "gradient": "from-purple-300/40 via-white to-slate-100",
        "tagline": "给素材和定位，自动出片",
        "summary": "上传视频素材并说明成片定位，系统自行判断画面内容、匹配片段与节奏，产出可继续精修的剪辑版本。",
        "banner": {
          "eyebrow": "AI 创作 04 / SMART VIDEO EDITING",
          "title": "智能视频剪辑",
          "description": "不用手动逐段标记。给出素材与用途，系统识别画面内容、筛选可用片段并按叙事顺序拼接，交付一个可复剪的版本。"
        },
        "demo": {
          "intro": "填写素材说明与成片定位，预览区会展示自动分析出的分镜与素材匹配结果。",
          "fields": [
            {
              "key": "materials",
              "label": "视频素材说明",
              "type": "textarea",
              "placeholder": "例如：三段产品实拍、一段工厂产线、两段用户使用场景"
            },
            {
              "key": "upload",
              "label": "上传视频素材",
              "type": "upload",
              "placeholder": "点击选择本地视频文件"
            }
          ],
          "choices": [
            {
              "key": "purpose",
              "label": "成片定位",
              "items": [
                {
                  "id": "brand",
                  "label": "品牌形象",
                  "desc": "重质感与节奏"
                },
                {
                  "id": "product",
                  "label": "产品推广",
                  "desc": "重卖点呈现"
                },
                {
                  "id": "social",
                  "label": "社媒短内容",
                  "desc": "重前3秒吸引力"
                },
                {
                  "id": "training",
                  "label": "培训记录",
                  "desc": "重信息完整"
                }
              ]
            }
          ],
          "resultLabel": "分镜与素材匹配预览"
        },
        "capabilities": [
          {
            "title": "内容识别",
            "description": "自动判断每个片段拍了什么、是否适合当前定位。",
            "icon": "visibility"
          },
          {
            "title": "素材匹配",
            "description": "按叙事需要挑选与排列片段，减少无效镜头。",
            "icon": "autoAwesome"
          },
          {
            "title": "节奏控制",
            "description": "根据用途调整镜头长度与转场密度。",
            "icon": "speed"
          },
          {
            "title": "可复剪交付",
            "description": "输出带分镜说明的版本，方便人工继续精修。",
            "icon": "layers"
          }
        ],
        "scenarios": [
          {
            "title": "活动回顾",
            "description": "从大量现场素材中快速挑出可用镜头。"
          },
          {
            "title": "产品宣传",
            "description": "把分散的实拍片段组织成一条完整短片。"
          },
          {
            "title": "社媒日更",
            "description": "降低日常内容剪辑的人力投入。"
          }
        ],
        "process": [
          {
            "step": "01",
            "title": "导入素材",
            "description": "上传原始视频并说明成片定位。"
          },
          {
            "step": "02",
            "title": "内容分析",
            "description": "识别画面主体、时长与可用片段。"
          },
          {
            "step": "03",
            "title": "自动组接",
            "description": "按叙事顺序拼接并匹配转场。"
          },
          {
            "step": "04",
            "title": "交付复剪",
            "description": "提供分镜清单与可继续编辑的工程文件。"
          }
        ],
        "faqs": [
          {
            "question": "素材需要提前标注吗？",
            "answer": "不需要。系统会自行判断画面内容，标注过的素材可以提升准确度。"
          },
          {
            "question": "成片能直接发布吗？",
            "answer": "建议经过人工复看，特别是文字、Logo 与人物肖像部分。"
          },
          {
            "question": "支持多长素材？",
            "answer": "常规项目支持数十分钟素材，更长内容建议分段处理。"
          }
        ],
        "cta": {
          "title": "素材堆着没时间剪？",
          "description": "把素材和用途告诉我们，先出一条自动剪辑版看方向。",
          "buttonText": "咨询剪辑"
        }
      },
      {
        "id": "background-music",
        "title": "背景音乐选择",
        "shortTitle": "背景音乐",
        "icon": "audiotrack",
        "gradient": "from-amber-300/40 via-white to-slate-100",
        "tagline": "按内容气质匹配配乐",
        "summary": "根据画面内容与目标情绪，从授权曲库中筛选合适的背景音乐，提供候选片段与混音建议。",
        "banner": {
          "eyebrow": "AI 创作 05 / BACKGROUND MUSIC",
          "title": "背景音乐选择",
          "description": "配乐不该靠碰运气。按画面节奏、品牌气质与发布平台筛选候选曲目，给出可直接试用的片段与音量建议。"
        },
        "demo": {
          "intro": "选择内容气质与使用场景，预览区会列出匹配的音乐候选。",
          "fields": [
            {
              "key": "note",
              "label": "内容补充（可选）",
              "type": "text",
              "placeholder": "例如：企业宣传片，后半段需要上扬"
            }
          ],
          "choices": [
            {
              "key": "mood",
              "label": "内容气质",
              "items": [
                {
                  "id": "calm",
                  "label": "沉稳克制",
                  "desc": "企业与金融"
                },
                {
                  "id": "fresh",
                  "label": "清爽明快",
                  "desc": "消费与生活方式"
                },
                {
                  "id": "warm",
                  "label": "温暖亲和",
                  "desc": "人文与培训"
                },
                {
                  "id": "powerful",
                  "label": "有力上扬",
                  "desc": "发布与招商"
                }
              ]
            },
            {
              "key": "scene",
              "label": "使用场景",
              "items": [
                {
                  "id": "brand",
                  "label": "品牌片"
                },
                {
                  "id": "ad",
                  "label": "广告投放"
                },
                {
                  "id": "social",
                  "label": "社媒短片"
                },
                {
                  "id": "training",
                  "label": "培训课件"
                }
              ]
            }
          ],
          "resultLabel": "音乐候选"
        },
        "capabilities": [
          {
            "title": "气质匹配",
            "description": "按内容情绪筛选曲风与节奏。",
            "icon": "graphicEq"
          },
          {
            "title": "授权曲库",
            "description": "使用可商用曲目，降低版权风险。",
            "icon": "verified"
          },
          {
            "title": "片段试听",
            "description": "提供与画面长度匹配的候选片段。",
            "icon": "playCircle"
          },
          {
            "title": "混音建议",
            "description": "给出人声与音乐的音量比例建议。",
            "icon": "tune"
          }
        ],
        "scenarios": [
          {
            "title": "企业宣传片",
            "description": "找到与品牌调性一致的配乐方向。"
          },
          {
            "title": "广告素材",
            "description": "在前几秒用音乐建立注意力。"
          },
          {
            "title": "培训课件",
            "description": "使用低干扰背景音乐保持专注。"
          }
        ],
        "process": [
          {
            "step": "01",
            "title": "说明内容",
            "description": "提供视频定位、气质与时长。"
          },
          {
            "step": "02",
            "title": "筛选候选",
            "description": "从授权曲库挑选若干片段。"
          },
          {
            "step": "03",
            "title": "试听确认",
            "description": "与画面同步试听，选定方向。"
          },
          {
            "step": "04",
            "title": "交付音频",
            "description": "输出音频文件与混音参数。"
          }
        ],
        "faqs": [
          {
            "question": "音乐有版权吗？",
            "answer": "曲库均为可商用授权曲目，交付时会附上授权说明。"
          },
          {
            "question": "可以按片段定制吗？",
            "answer": "可以指定起落点、淡入淡出与时长，我们会给出适配版本。"
          },
          {
            "question": "能同时给几首候选？",
            "answer": "常规提供 3–5 首不同方向供选择。"
          }
        ],
        "cta": {
          "title": "配乐不好选？",
          "description": "说说视频内容与气质，我们给几首候选试听。",
          "buttonText": "咨询配乐"
        }
      },
      {
        "id": "cover-template",
        "title": "封面模板选择",
        "shortTitle": "封面模板",
        "icon": "dashboard",
        "gradient": "from-rose-300/40 via-white to-slate-100",
        "tagline": "素材生成后直接套封面",
        "summary": "为生成的图片与视频提供封面模板，按平台尺寸自动适配，替换标题与主体素材即可使用。",
        "banner": {
          "eyebrow": "AI 创作 06 / COVER TEMPLATE",
          "title": "封面模板选择",
          "description": "内容做完还差一张封面。按平台与用途挑选模板，替换文字和主图，快速得到统一风格的封面。"
        },
        "demo": {
          "intro": "选择内容类型与平台，预览区会展示适配的封面模板并实时套用标题。",
          "fields": [
            {
              "key": "title",
              "label": "封面标题",
              "type": "text",
              "placeholder": "例如：新品发布｜便携咖啡机"
            }
          ],
          "choices": [
            {
              "key": "type",
              "label": "内容类型",
              "items": [
                {
                  "id": "video",
                  "label": "视频封面"
                },
                {
                  "id": "article",
                  "label": "图文封面"
                },
                {
                  "id": "product",
                  "label": "商品主图"
                }
              ]
            },
            {
              "key": "platform",
              "label": "适配平台",
              "items": [
                {
                  "id": "douyin",
                  "label": "抖音 9:16"
                },
                {
                  "id": "xiaohongshu",
                  "label": "小红书 3:4"
                },
                {
                  "id": "wechat",
                  "label": "公众号 2.35:1"
                },
                {
                  "id": "web",
                  "label": "官网 16:9"
                }
              ]
            }
          ],
          "resultLabel": "封面预览"
        },
        "capabilities": [
          {
            "title": "多平台尺寸",
            "description": "按平台比例自动调整安全区与文字位置。",
            "icon": "aspectRatio"
          },
          {
            "title": "风格统一",
            "description": "模板共享字体与配色，形成一致的品牌观感。",
            "icon": "palette"
          },
          {
            "title": "即时替换",
            "description": "更换标题与主图即可预览成品效果。",
            "icon": "swapHoriz"
          },
          {
            "title": "导出即用",
            "description": "输出符合平台要求的图片格式与尺寸。",
            "icon": "download"
          }
        ],
        "scenarios": [
          {
            "title": "视频发布",
            "description": "为社媒视频快速制作高识别度封面。"
          },
          {
            "title": "文章配图",
            "description": "统一公众号与官网文章的头图风格。"
          },
          {
            "title": "商品上架",
            "description": "批量生成规格一致的商品主图。"
          }
        ],
        "process": [
          {
            "step": "01",
            "title": "选定模板",
            "description": "按内容与平台挑选合适版式。"
          },
          {
            "step": "02",
            "title": "替换内容",
            "description": "填入标题与主图，检查安全区。"
          },
          {
            "step": "03",
            "title": "确认导出",
            "description": "选择尺寸与格式生成文件。"
          }
        ],
        "faqs": [
          {
            "question": "模板可以定制吗？",
            "answer": "可以按品牌规范定制一套专属模板，供团队长期复用。"
          },
          {
            "question": "支持哪些平台尺寸？",
            "answer": "覆盖主流社媒与电商平台的常用比例，特殊尺寸可按需添加。"
          },
          {
            "question": "文字能被截断吗？",
            "answer": "模板设有安全区，超出部分会提示调整，不会直接裁掉。"
          }
        ],
        "cta": {
          "title": "内容做好了缺封面？",
          "description": "告诉我们平台和内容类型，先看几套模板。",
          "buttonText": "咨询封面"
        }
      },
      {
        "id": "auto-subtitle",
        "title": "音频自动字幕",
        "shortTitle": "自动字幕",
        "icon": "closedCaption",
        "gradient": "from-cyan-300/40 via-white to-slate-100",
        "tagline": "音频内容转成时间轴字幕",
        "summary": "上传音频或视频，自动识别语音内容并生成带时间轴的字幕文件，可导出常见字幕格式供后期使用。",
        "banner": {
          "eyebrow": "AI 创作 07 / AUTO SUBTITLE",
          "title": "音频自动字幕",
          "description": "把讲话内容变成可编辑的字幕。自动断句、标注时间轴，输出后可直接在剪辑软件里导入使用。"
        },
        "demo": {
          "intro": "选择音频语言与字幕样式，预览区会展示转写出的时间轴字幕示例。",
          "fields": [
            {
              "key": "upload",
              "label": "上传音频或视频",
              "type": "upload",
              "placeholder": "点击选择本地音频或视频文件"
            }
          ],
          "choices": [
            {
              "key": "language",
              "label": "音频语言",
              "items": [
                {
                  "id": "zh",
                  "label": "中文普通话"
                },
                {
                  "id": "en",
                  "label": "英语"
                },
                {
                  "id": "mixed",
                  "label": "中英混说"
                }
              ]
            },
            {
              "key": "style",
              "label": "字幕样式",
              "items": [
                {
                  "id": "clean",
                  "label": "简洁单行"
                },
                {
                  "id": "two-line",
                  "label": "双行大字"
                },
                {
                  "id": "highlight",
                  "label": "关键词高亮"
                }
              ]
            }
          ],
          "resultLabel": "时间轴字幕预览"
        },
        "capabilities": [
          {
            "title": "语音识别",
            "description": "识别普通话、英语及常见混说场景。",
            "icon": "mic"
          },
          {
            "title": "自动断句",
            "description": "按语义与停顿切分字幕，避免长句难读。",
            "icon": "formatLineSpacing"
          },
          {
            "title": "时间轴标注",
            "description": "逐句给出起止时间，便于后期对齐。",
            "icon": "schedule"
          },
          {
            "title": "多格式导出",
            "description": "输出常见字幕文件，兼容主流剪辑软件。",
            "icon": "description"
          }
        ],
        "scenarios": [
          {
            "title": "培训录像",
            "description": "为课程视频补充字幕，方便回看。"
          },
          {
            "title": "采访整理",
            "description": "从录音快速得到可检索的文字稿。"
          },
          {
            "title": "社媒视频",
            "description": "生成适配静音观看的字幕版本。"
          }
        ],
        "process": [
          {
            "step": "01",
            "title": "上传音频",
            "description": "选择音频或视频文件，标注语言。"
          },
          {
            "step": "02",
            "title": "自动转写",
            "description": "识别语音并生成带时间轴的字幕。"
          },
          {
            "step": "03",
            "title": "人工校对",
            "description": "修正专有名词与断句位置。"
          },
          {
            "step": "04",
            "title": "导出字幕",
            "description": "交付字幕文件与可编辑文本。"
          }
        ],
        "faqs": [
          {
            "question": "识别准确率如何？",
            "answer": "清晰录音下普通话与英语准确率较高，嘈杂环境建议先做降噪。"
          },
          {
            "question": "支持方言吗？",
            "answer": "常规支持普通话与英语，方言需先确认可行性。"
          },
          {
            "question": "导出什么格式？",
            "answer": "可导出常见字幕格式与纯文本稿，按你的后期软件选择。"
          }
        ],
        "cta": {
          "title": "有一段录音要转字幕？",
          "description": "发一段样音给我们，先看看转写效果。",
          "buttonText": "咨询字幕"
        }
      }
    ]
  }
};
