export const APP_NAME = "FinSight";
export const APP_SUBTITLE = "财报智能问答";
export const APP_DESCRIPTION = "基于年报原文检索，回答附带来源页码";

// Question templates — {company} gets replaced with actual document company names
export const QUESTION_TEMPLATES = [
  "{company}的营业收入和净利润是多少？",
  "{company}的主要业务构成是怎样的？",
  "{company}的研发投入情况如何？",
] as const;

export function generateSuggestions(companyNames: string[]): string[] {
  if (companyNames.length === 0) {
    return [
      "这些公司的营业收入分别是多少？",
      "哪家公司的净利润增长最快？",
      "各公司的研发投入占比如何？",
    ];
  }
  return QUESTION_TEMPLATES.map((tpl, i) => {
    const company = companyNames[i % companyNames.length];
    return tpl.replace("{company}", company);
  });
}

export const HEALTH_CHECK_INTERVAL = 3000;

export const BREAKPOINTS = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  "2xl": 1920,
} as const;

export const SIDEBAR_WIDTH = {
  desktop: 280,
  compact: 260,
} as const;

export const CHAT_MAX_WIDTH = {
  wide: 720,
  compact: 680,
} as const;
