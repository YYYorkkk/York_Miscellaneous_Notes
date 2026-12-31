/** 正文按汉字和连续的英文字母或数字计数，跳过代码、图片和链接地址。 */
export function countWords(text = ""): number {
  const cleaned = text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
  return cleaned.match(/[\u4e00-\u9fa5]|[a-zA-Z0-9]+/g)?.length ?? 0;
}
