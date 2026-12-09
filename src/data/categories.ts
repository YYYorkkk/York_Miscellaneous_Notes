export type CategoryConfig = {
  name: string;
  color: string;
  desc: string;
};

/**
 * 文章分类与专属淡雅配色（可在文章 Frontmatter 的 category 字段中填写）
 */
export const CATEGORIES: CategoryConfig[] = [
  { name: "杂记", color: "#c28d53", desc: "日常碎片、生活随笔与即时记录" },
  { name: "行旅", color: "#5e9b82", desc: "城市漫步、旅途见闻与足迹" },
  { name: "思考", color: "#8278a8", desc: "读书观影、社会观察与感悟" },
  { name: "技术", color: "#507ea8", desc: "代码、工具折腾与方法实践" },
];

export const DEFAULT_CATEGORY: CategoryConfig = {
  name: "未分类",
  color: "#64748b",
  desc: "其他记录",
};

export function getCategoryConfig(name?: string): CategoryConfig {
  if (!name) return DEFAULT_CATEGORY;
  return (
    CATEGORIES.find(c => c.name === name.trim()) ?? {
      name: name.trim(),
      color: "#64748b",
      desc: "",
    }
  );
}
