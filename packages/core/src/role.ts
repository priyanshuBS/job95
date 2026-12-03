/** Role classifier: title (+ department) → role_category + role_family. Rules first, ordered. */
import type { RoleCategory } from "./types";

export const ROLE_FAMILIES = [
  "swe",
  "frontend",
  "backend",
  "fullstack",
  "mobile",
  "data",
  "ml",
  "devops",
  "qa",
  "security",
  "embedded",
  "product",
  "design",
  "support",
  "sales_eng",
  "analyst",
  "tech_writer",
  "it_support",
  "implementation",
  "other",
] as const;
export type RoleFamily = (typeof ROLE_FAMILIES)[number];

export const ROLE_FAMILY_LABELS: Record<RoleFamily, string> = {
  swe: "Software Engineering",
  frontend: "Frontend",
  backend: "Backend",
  fullstack: "Full Stack",
  mobile: "Mobile",
  data: "Data Engineering / Science",
  ml: "ML / AI",
  devops: "DevOps / SRE / Cloud",
  qa: "QA / Testing",
  security: "Security",
  embedded: "Embedded / Hardware",
  product: "Product Management",
  design: "Design (UI/UX)",
  support: "Technical Support",
  sales_eng: "Solutions / Sales Engineering",
  analyst: "Analyst",
  tech_writer: "Technical Writing",
  it_support: "IT Support / Admin",
  implementation: "Implementation / Consulting",
  other: "Other",
};

type Rule = { re: RegExp; category: RoleCategory; family: RoleFamily };

/**
 * Ordered: the first matching rule wins. Non-tech exclusions come early so that
 * "Product Marketing Manager" or "Sales Manager" don't fall into tech buckets.
 */
const RULES: Rule[] = [
  // --- non-tech traps first
  { re: /\b(product\s+marketing|marketing|growth\s+marketer|seo|content\s+(writer|marketing|strategist)|copywriter|social\s+media|brand|communications|pr\s+manager|public\s+relations|events?\s+manager)\b/i, category: "non_tech", family: "other" },
  { re: /\b(recruit(er|ing|ment)|talent\s+(acquisition|partner)|human\s+resources|hr\b|hrbp|people\s+(partner|operations|ops)|payroll|compensation\s+(analyst|partner))\b/i, category: "non_tech", family: "other" },
  { re: /\b(account(ant|ing)|finance|financial|tax|treasury|audit(or)?|controller|fp&a|accounts\s+(payable|receivable)|credit\s+analyst|investment|actuar)/i, category: "non_tech", family: "other" },
  { re: /\b(legal|counsel|attorney|lawyer|paralegal|compliance\s+officer|company\s+secretary)\b/i, category: "non_tech", family: "other" },
  { re: /\b(executive\s+assistant|personal\s+assistant|administrative|admin\s+(assistant|executive)|chief\s+of\s+staff|office\s+coordinator|front\s+desk|travel\s+(desk|coordinator))\b/i, category: "non_tech", family: "other" },
  { re: /\b(process\s+(associate|executive|specialist|expert|trainee)|voice\s+process|non[\s-]?voice|bpo|call\s+cent(er|re)|contact\s+cent(er|re)|customer\s+(care|service)|telecaller|tele[\s-]?sales|back\s+office|data\s+entry)\b/i, category: "non_tech", family: "other" },
  { re: /\b(business\s+development|lead\s+generation|sales|account\s+(executive|manager|director)|inside\s+sales|bdr|sdr|bde|key\s+account|customer\s+success|partnerships?)\b/i, category: "non_tech", family: "other" },
  { re: /\b(chef|cook|driver|delivery\s+(associate|executive|partner)|warehouse|picker|packer|housekeeping|security\s+guard|receptionist|office\s+(manager|assistant|admin)|facilit(y|ies)|nurse|doctor|physician|pharmacist|teacher|tutor)\b/i, category: "non_tech", family: "other" },

  // --- semi-tech (before generic engineer rules)
  { re: /\b(solutions?\s+(engineer|architect|consultant)|sales\s+engineer|pre[\s-]?sales|presales|customer\s+engineer|field\s+engineer|partner\s+engineer|value\s+engineer|technical\s+account\s+manager|\btam\b)/i, category: "semi_tech", family: "sales_eng" },
  { re: /\b(technical\s+(support|success)|support\s+engineer|product\s+support|application\s+support|l[123]\s+support|customer\s+support\s+engineer|escalation\s+engineer|production\s+support)\b/i, category: "semi_tech", family: "support" },
  { re: /\b(technical\s+writer|documentation\s+(engineer|writer)|docs\s+engineer|api\s+writer)\b/i, category: "semi_tech", family: "tech_writer" },
  { re: /\b(it\s+(support|admin|administrator|helpdesk|help\s+desk|technician|operations|specialist|analyst)|desktop\s+support|service\s+desk|helpdesk|system\s+administrator|sysadmin)\b/i, category: "semi_tech", family: "it_support" },
  { re: /\b(implementation|onboarding\s+(engineer|specialist|consultant)|integration\s+(consultant|specialist)|techno[\s-]?functional|functional\s+consultant|sap\s+\w+\s+consultant|erp\s+consultant|salesforce\s+(consultant|admin))\b/i, category: "semi_tech", family: "implementation" },
  { re: /\b(manual\s+(qa|test(er|ing)?)|qa\s+analyst|test\s+analyst)\b/i, category: "semi_tech", family: "qa" },
  { re: /\b(ui|ux|ui\/ux|product|interaction|visual|motion|graphic|web)\s*(\/\s*\w+\s*)?design(er)?\b|\bux\s+(researcher|writer)|\bdesigner\b|\bdesign\s+(lead|manager)\b/i, category: "semi_tech", family: "design" },
  { re: /\b(product\s+(manager|owner|lead|head)|head\s+of\s+product|\bapm\b|\bpm\b|group\s+product|program\s+manager|technical\s+program|tpm|scrum\s+master|delivery\s+manager|project\s+manager)\b/i, category: "semi_tech", family: "product" },
  { re: /\b(data|business|product|bi|business\s+intelligence|reporting|mis|analytics|operations\s+data|insights|risk|fraud|growth)\s+analyst\b|\banalytics\s+(engineer|lead|manager)\b/i, category: "semi_tech", family: "analyst" },

  // --- tech
  { re: /\b(machine\s+learning|\bml\b|mlops|\bai\b|artificial\s+intelligence|deep\s+learning|computer\s+vision|nlp|llm|genai|gen\s*ai|applied\s+scientist|research\s+(scientist|engineer)|perception)\b/i, category: "tech", family: "ml" },
  { re: /\b(data\s+(engineer|scientist|science|architect|platform|infrastructure)|big\s+data|etl|analytics\s+engineer|database\s+(engineer|administrator|developer)|dba)\b/i, category: "tech", family: "data" },
  { re: /\b(devops|dev\s*ops|sre|site\s+reliability|platform\s+engineer|infrastructure|cloud\s+(engineer|architect|ops)|kubernetes|devsecops|release\s+engineer|build\s+engineer|network\s+engineer|systems?\s+engineer)\b/i, category: "tech", family: "devops" },
  { re: /\b(security|appsec|infosec|penetration|pentest|soc\s+analyst|threat|vulnerability|cyber|iam\s+engineer)\b/i, category: "tech", family: "security" },
  { re: /\b(sdet|qa\s+(engineer|automation|lead)|quality\s+(assurance|engineer)|test\s+(engineer|automation)|automation\s+(test|qa|engineer)|software\s+(test|tester))\b/i, category: "tech", family: "qa" },
  { re: /\b(android|ios|mobile|flutter|react\s+native|swift|kotlin)\b/i, category: "tech", family: "mobile" },
  { re: /\b(front[\s-]?end|frontend|ui\s+(engineer|developer)|react(\.js|js)?\s+(developer|engineer)|angular|vue|web\s+developer)\b/i, category: "tech", family: "frontend" },
  { re: /\b(full[\s-]?stack|fullstack|mern|mean\s+stack)\b/i, category: "tech", family: "fullstack" },
  { re: /\b(back[\s-]?end|backend|api\s+(engineer|developer)|java\s+developer|golang|python\s+developer|node(\.js|js)?\s+developer|\.net\s+developer|php\s+developer|ruby|distributed\s+systems)\b/i, category: "tech", family: "backend" },
  { re: /\b(embedded|firmware|hardware|fpga|asic|vlsi|rtl|silicon|circuit|pcb|electrical\s+engineer|robotics)\b/i, category: "tech", family: "embedded" },
  { re: /\b(software|sde|swe|developer|programmer|engineering\s+manager|engineer|tech\s+lead|technical\s+lead|cto|coder|member\s+of\s+technical\s+staff|mts)\b/i, category: "tech", family: "swe" },
];

const STRONG_TECH = /\b(software|engineer|developer|sde|swe|programmer|data\s+scientist|devops|sre)\b/i;

export type RoleResult ={ category: RoleCategory; family: RoleFamily };

export function classifyRole(title: string, department?: string | null): RoleResult {
  const t = title.trim();
  const strongTech = STRONG_TECH.test(t);
  for (const r of RULES) {
    // "Financial Software Engineer", "HR Tech Developer": tech wins over non-tech traps.
    if (r.category === "non_tech" && strongTech) continue;
    if (r.re.test(t)) return { category: r.category, family: r.family };
  }
  // Fall back to the department ("Engineering", "Data", ...).
  const d = (department ?? "").trim();
  if (d) {
    if (/\b(engineering|technology|r&d|platform|infrastructure|(?<!business\s)development)\b/i.test(d))
      return { category: "tech", family: "swe" };
    if (/\b(data|analytics|machine\s+learning|ai)\b/i.test(d)) return { category: "tech", family: "data" };
    if (/\bproduct\b/i.test(d) && !/marketing/i.test(d)) return { category: "semi_tech", family: "product" };
    if (/\bdesign\b/i.test(d)) return { category: "semi_tech", family: "design" };
  }
  return { category: "non_tech", family: "other" };
}
