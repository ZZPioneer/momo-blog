/**
 * 把本地数据库中已迁移的 EtherealZenith 内容导出为版本化种子文件，
 * 供 CI（无本地数据库）构建 GitHub Pages 时使用。
 *
 * 用法：node scripts/export-archive-seed.mjs
 * 产物：server/seeds/archive.json
 *
 * 说明：素材统一使用相对路径（heritage/...），既能在根路径部署，也能在
 * /<repo>/ 子路径部署下正确解析；音频/封面走 mediaUrl 的静态路径直通。
 */
import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(".");
const dbPath = join(root, "data", "site.db");
if (!existsSync(dbPath)) {
  console.error("未找到 data/site.db，请先运行迁移脚本");
  process.exit(1);
}

const rel = (p) => (typeof p === "string" ? p.replace(/^\//, "") : p);
const relDeep = (v) => {
  if (Array.isArray(v)) return v.map(relDeep);
  if (v && typeof v === "object")
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, relDeep(x)]));
  if (typeof v === "string") return rel(v);
  return v;
};

const db = new DatabaseSync(dbPath);
const row = db.prepare("SELECT data FROM site_content WHERE id=1").get();
const content = JSON.parse(row.data);
const heritage = content.heritage;
if (!heritage?.enabled) {
  console.error("数据库中没有档案内容，请先运行 scripts/migrate-ethereal.mjs");
  process.exit(1);
}

const heritageOut = relDeep(heritage);

// 主站内容里来自 EtherealZenith 的条目（项目/文章），素材路径同样转为相对路径
const projects = (content.projects || [])
  .filter((p) => p.source === "EtherealZenith" || String(p.id).startsWith("ez-"))
  .map(relDeep);
const articles = (content.articles || [])
  .filter((a) => a.source === "EtherealZenith" || String(a.id).startsWith("ez-"))
  .map(relDeep);

// 曲目改用静态素材路径：audioId/coverId 指向 heritage/ 下的文件，
// mediaUrl 对其直通（不经过 /api/media），静态站也能播放。
const tracks = (heritage.tracks || []).map((t) => {
  const audio = rel(t.audio);
  const cover = t.cover ? rel(t.cover) : "";
  return {
    id: `ez-${t.id}`,
    title: t.title,
    artist: t.artist,
    audioId: audio,
    coverId: cover || null,
    demo: false,
    source: "EtherealZenith",
    ...(t.lyrics ? { lyrics: t.lyrics } : {}),
  };
});

const seed = {
  _comment:
    "由 scripts/export-archive-seed.mjs 生成，内容来自 EtherealZenith 迁移结果；请勿手工编辑。",
  generatedAt: new Date().toISOString(),
  heritage: heritageOut,
  projects,
  articles,
  tracks,
};

const outDir = join(root, "server", "seeds");
mkdirSync(outDir, { recursive: true });
const outFile = join(outDir, "archive.json");
writeFileSync(outFile, JSON.stringify(seed, null, 2));

const photos = heritageOut.photos.flatMap((g) => g.photos).length;
console.log(
  `已导出 ${outFile}\n档案：作品 ${heritageOut.works.length}、照片 ${photos}、曲目 ${heritageOut.tracks.length}、经历 ${heritageOut.experiences.length}\n并入主内容：项目 ${projects.length}、文章 ${articles.length}、曲目 ${tracks.length}`,
);
