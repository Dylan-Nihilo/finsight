export function extractCompanyName(filename: string): string {
  const name = filename.replace(/\.pdf$/i, "");
  const match = name.match(/^(.+?)(?:\d{4}|年度|annual)/i);
  return match ? match[1] : name;
}
