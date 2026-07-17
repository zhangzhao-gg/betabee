/**
 * [INPUT]: 依赖抓取后的真实页面事实与用户提交上下文
 * [OUTPUT]: 对外提供 analyzeInDemo，生成明确标记为 Demo 的确定性报告
 * [POS]: services 的无密钥降级适配器，保证演示闭环但不冒充真实模型推理
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

const yesNo = (condition) => condition ? "yes" : "maybe";
const hasAny = (text, words) => words.some((word) => text.toLowerCase().includes(word.toLowerCase()));

function persona(base, page, index) {
  const priceFound = page.prices.length > 0 || hasAny(page.text, ["pricing", "price", "价格", "免费", "$", "¥"]);
  const proofFound = hasAny(page.text, ["case study", "testimonial", "customer", "案例", "客户", "评价"]);
  const signupFound = hasAny(page.actions.join(" "), ["start", "try", "sign", "开始", "体验", "注册"]);
  return { id: `demo-${index + 1}`, name: base.name, type: base.type, identity: base.identity, need: base.need, experience: base.experience, focus: base.focus, expectation: base.expectation, concern: base.concern, understanding: `我认为这是${page.title}，主要面向${base.identity}解决相关需求。`, problemFit: base.fit, interest: page.headings[index % Math.max(page.headings.length, 1)] || page.description || "产品的核心承诺", confusion: base.confusion({ priceFound, proofFound }), continueIntent: "maybe", signupIntent: yesNo(signupFound && proofFound), payIntent: yesNo(priceFound && proofFound), quote: base.quote({ priceFound, proofFound }), suggestion: base.suggestion };
}

const BASE_PERSONAS = [
  { name: "林一", type: "第一次接触者", identity: "第一次使用此类工具的新用户", need: "快速判断产品是否与我有关", experience: "没有同类产品经验", focus: "一句话价值和上手成本", expectation: "十秒内看懂能得到什么", concern: "术语太多，实际结果不清楚", fit: "可能有帮助，但需要更直白的使用场景", confusion: () => "页面讲了能力，但输入和结果之间的关系还不够直观", quote: () => "我大概知道它做什么，但还想先看一个完整例子。", suggestion: "在首屏加入输入—结果的真实对照" },
  { name: "周策", type: "专业用户", identity: "使用过多个竞品的产品经理", need: "判断差异化和专业深度", experience: "熟悉同类工作流", focus: "能力边界、流程和差异", expectation: "看到独特机制而不是通用承诺", concern: "功能可能只是已有方案的包装", fit: "方向匹配，但差异化证据不足", confusion: () => "没有清晰说明与现有替代方案相比强在哪里", quote: () => "我能理解方向，但还看不到一个让我迁移的理由。", suggestion: "增加竞品差异表和能力边界说明" },
  { name: "陈宁", type: "价格敏感用户", identity: "预算有限的独立创作者", need: "用可控成本解决高频问题", experience: "会主动比较免费额度", focus: "定价、额度和投入产出比", expectation: "使用前知道成本", concern: "后续成本不可预测", fit: "如果能节省时间就愿意尝试", confusion: ({ priceFound }) => priceFound ? "价格出现了，但不同档位适合谁还不清晰" : "我没有找到清楚的价格或免费额度", quote: ({ priceFound }) => priceFound ? "我看到了价格，但还需要知道一份结果值不值。" : "不知道成本之前，我不会投入时间注册。", suggestion: "提前展示免费额度与典型使用成本" },
  { name: "吴快", type: "低耐心用户", identity: "在多个产品间快速筛选的访客", need: "马上确认产品价值", experience: "通常只浏览首屏", focus: "标题、结果和主要按钮", expectation: "一个明确行动入口", concern: "信息密度高却没有结论", fit: "只有首屏足够明确才会继续", confusion: () => "多个信息点在争夺注意力，最重要的行动不够突出", quote: () => "如果三屏之后还没看到结果，我已经离开了。", suggestion: "把首屏收束为一个承诺、一个证据和一个按钮" },
  { name: "许真", type: "AI 怀疑者", identity: "关注证据与数据安全的团队负责人", need: "降低采用新工具的风险", experience: "见过大量夸大的 AI 产品", focus: "案例、隐私和失败边界", expectation: "承诺有证据支撑", concern: "生成质量、数据用途和可靠性", fit: "问题真实，但信任门槛较高", confusion: ({ proofFound }) => proofFound ? "案例存在，但样本和方法还可以更透明" : "没有看到足够的案例或可信证据", quote: ({ proofFound }) => proofFound ? "案例让我愿意多看，但我还会检查数据说明。" : "先证明结果，再让我提交数据。", suggestion: "增加真实案例、隐私说明和能力限制" },
  { name: "何需", type: "高意向用户", identity: "正在寻找解决方案的早期团队创始人", need: "尽快得到可执行结果", experience: "需求明确，愿意尝试新工具", focus: "交付物、速度和下一步", expectation: "立即开始并看到示例报告", concern: "分析是否足够具体", fit: "产品方向与当前需求高度匹配", confusion: () => "想知道最终报告的具体颗粒度和耗时", quote: () => "这正是我现在需要的，但请先给我看最终会拿到什么。", suggestion: "在行动按钮旁展示报告示例与预计耗时" }
];

export function analyzeInDemo(page, input) {
  const personas = BASE_PERSONAS.map((base, index) => persona(base, page, index));
  const productName = input.productName || page.title.split(/[|–—-]/)[0].trim() || page.hostname;
  const hasPrice = page.prices.length > 0 || hasAny(page.text, ["pricing", "价格", "免费"]);
  const hasProof = hasAny(page.text, ["case", "testimonial", "案例", "客户"]);
  const clarityScore = Math.min(88, 48 + Math.min(page.headings.length, 8) * 3 + (page.description ? 8 : 0) + (page.actions.length ? 6 : 0) + (hasPrice ? 4 : 0) + (hasProof ? 5 : 0));
  return { product: { name: productName, category: "基于公开页面判断的数字产品", oneLiner: page.description || `${productName} 通过页面展示的能力帮助目标用户完成核心任务。`, targetAudience: [input.targetAudience || "页面所描述的目标用户", "正在比较同类方案的访客"], primaryAction: page.actions[0] || "继续了解产品" }, clarityScore, summary: `Demo 分析读取了 ${page.title} 的公开页面。定位具备基础可理解性，但真实案例、差异化和行动预期仍决定用户是否继续。`, personas, strengths: [page.description ? "页面提供了明确的产品描述" : "页面标题能够建立初步认知", page.actions.length ? `存在清晰行动入口：“${page.actions[0]}”` : "核心内容可被公开读取", page.headings[0] ? `核心表达具有记忆点：“${page.headings[0]}”` : "页面围绕单一产品展开"], confusions: ["陌生用户仍需要从承诺看到具体结果", hasPrice ? "价格价值对应关系仍可更明确" : "没有发现明确的价格或免费额度", hasProof ? "现有证据还需要解释方法和边界" : "没有发现足够的案例或用户证据"], dropoffReasons: ["首屏价值没有与具体使用场景绑定", "用户在投入时间前看不到完整结果示例", "怀疑型用户缺少信任材料"], missingInformation: [hasPrice ? "各档位最适合的用户类型" : "价格与免费体验范围", hasProof ? "案例的方法与可复现细节" : "真实案例或样例报告", "数据如何读取、保存与删除"], priorities: [{ title: "用结果重写首屏", reason: "用户需要先看到得到什么，而不是先理解技术", action: "加入一个真实输入—输出对照，并让主标题描述结果", impact: "high" }, { title: "补齐信任证据", reason: "专业与怀疑型用户不会只接受抽象承诺", action: "展示完整案例、分析方法和明确能力边界", impact: "high" }, { title: "降低首次行动风险", reason: "价格和数据顾虑会阻止用户开始", action: "在主按钮旁说明耗时、免费范围与数据处理方式", impact: "medium" }] };
}
