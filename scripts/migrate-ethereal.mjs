/**
 * 将 EtherealZenith 的内容与媒体迁移进 momoblog 的「作品档案」章节。
 *
 * 运行： npx tsx scripts/migrate-ethereal.mjs [--dry-run] [--skip-media]
 *
 * 设计要点：
 *  - 直接 import 源项目的 TS 数据模块，不复制文本，避免内容走样；
 *  - 微信图床 / Figma 缩略图 / 占位图下载到 client/public/heritage/，
 *    原始 URL 完整保留在 source* 字段，下载失败时回退为外链（永不丢内容）；
 *  - 幂等：按素材 URL 生成稳定文件名，重复运行不会重复下载；
 *  - 媒体文件复制（不重新编码），避免 mp3 音质损失；
 *  - 迁移结果写入 data/site.db 的 site_content，同时备份一份 JSON 到 data/。
 */
import { createHash } from "node:crypto";
import { mkdir, copyFile, writeFile, access, readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { importAudio, importImage } from "../server/media.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = resolve(ROOT, "..", "EtherealZenith");
const PUBLIC_HERITAGE = join(ROOT, "client", "public", "heritage");
const DATA_DIR = join(ROOT, "data");
const args = new Set(process.argv.slice(2));
const DRY_RUN = args.has("--dry-run");
const SKIP_MEDIA = args.has("--skip-media");

const log = (...a) => console.log("[migrate]", ...a);
const src = (p) => fileURLToPath(pathToFileURL(join(SOURCE, p)).href);

async function loadSource() {
  // 用 absolute file URL 动态 import，tsx 负责转译源项目的 TS/TSX。
  const base = pathToFileURL(SOURCE + "/").href;
  const names = [
    "design.ts", "dev.ts", "videography.ts", "photography_projects.ts",
    "photography.ts", "music.ts", "home.ts", "education.ts",
    "articles.ts", "contact.ts", "navigation.ts", "portfolioPage.ts", "projects.ts",
  ];
  const mods = {};
  for (const name of names) {
    const url = new URL(`src/data/${name}`, base).href;
    mods[name] = await import(url);
  }
  log("源数据模块加载完成:", Object.keys(mods).length);
  return mods;
}

const stableName = (url, ext) => {
  const hash = createHash("sha256").update(url).digest("hex").slice(0, 16);
  return `${hash}.${ext}`;
};

async function download(url, dest) {
  if (!url || /^data:/.test(url)) return "";
  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; EtherealMigration/1.0)",
      Referer: "https://mp.weixin.qq.com/",
    },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const bytes = await writeFile(dest, buf).then(() => buf.length);
  return bytes;
}

/** 下载到公共目录，返回站点内 URL；失败则保留原始 URL。 */
async function localize(url, subdir, ext = "jpg") {
  if (!url) return { local: "", source: "" };
  if (url.startsWith("/heritage/")) return { local: url, source: url };
  if (!/^https?:\/\//.test(url)) return { local: url, source: url };
  const filename = stableName(url, ext);
  const rel = `/heritage/${subdir}/${filename}`;
  const dest = join(PUBLIC_HERITAGE, subdir, filename);
  let exists = false;
  try {
    await access(dest);
    exists = true;
  } catch { /* 未下载过 */ }
  if (!DRY_RUN && !SKIP_MEDIA) {
    if (exists) {
      log("复用已存在素材:", rel);
    } else {
      try {
        const size = await download(url, dest);
        log("下载素材:", rel, `${(size / 1024).toFixed(1)}KB`);
        exists = true;
      } catch (e) {
        log("下载失败，保留原链接:", url.slice(0, 80), e.message);
        return { local: url, source: url };
      }
    }
  }
  // --skip-media 时复用已下载的本地文件，避免把已本地化内容改回外链。
  return { local: exists ? rel : url, source: url };
}

/** 从源项目 public 目录复制本地媒体（音频/封面），保留原文件名。 */
async function copyLocal(publicPath, subdir) {
  if (!publicPath || typeof publicPath !== "string") return "";
  const clean = publicPath.replace(/^\//, "");
  const from = join(SOURCE, "public", clean);
  const filename = clean.split("/").pop();
  const dest = join(PUBLIC_HERITAGE, subdir, filename);
  const rel = `/heritage/${subdir}/${filename}`;
  let exists = false;
  try {
    await access(dest);
    exists = true;
  } catch { /* 未复制过 */ }
  if (exists) return rel;
  if (DRY_RUN || SKIP_MEDIA) return rel;
  try {
    await copyFile(from, dest);
    log("复制本地素材:", rel);
    return rel;
  } catch (e) {
    log("复制失败:", from, e.message);
    return "";
  }
}

function pickLang(entry, lang) {
  return { ...(entry.common || {}), ...(entry[lang] || {}) };
}

function text(v) {
  return typeof v === "string" ? v : "";
}

async function buildHeritage(mods) {
  const {
    "design.ts": design, "dev.ts": dev, "videography.ts": video,
    "photography_projects.ts": photoProjects, "photography.ts": gallery,
    "music.ts": music, "home.ts": home, "education.ts": education,
    "articles.ts": articles, "contact.ts": contact, "navigation.ts": nav,
    "portfolioPage.ts": portfolio, "projects.ts": projects,
  } = mods;

  const works = [];
  const allWorkGroups = [
    ["Graphics & UI", design.DESIGN_DATA],
    ["Development", dev.DEV_DATA],
    ["Videography", video.VIDEOGRAPHY_DATA],
    ["Photography", photoProjects.PHOTOGRAPHY_PROJECTS],
  ];
  for (const [fallbackCategory, list] of allWorkGroups) {
    for (const item of list) {
      const zh = pickLang(item, "zh"), en = pickLang(item, "en");
      const imageUrl = text(zh.image || en.image);
      const img = await localize(imageUrl, "works", "jpg");
      const galleryUrls = (zh.gallery || en.gallery || []).map(text);
      const galleryLocal = [];
      for (const g of galleryUrls) {
        const r = await localize(g, "works", "jpg");
        galleryLocal.push(r);
      }
      works.push({
        id: item.id,
        category: text(zh.category || en.category) || fallbackCategory,
        image: img.local,
        sourceImage: img.source,
        gallery: galleryLocal.map((g) => g.local),
        sourceGallery: galleryLocal.map((g) => g.source),
        figmaUrl: text(zh.figmaUrl || en.figmaUrl),
        websiteUrl: text(zh.websiteUrl || en.websiteUrl),
        githubUrl: text(zh.githubUrl || en.githubUrl),
        videoUrl: text(zh.videoUrl || en.videoUrl),
        bilibiliId: text(zh.bilibiliId || en.bilibiliId),
        externalLink: text(zh.externalLink || en.externalLink),
        icon: text(zh.icon || en.icon),
        title: { zh: text(zh.title), en: text(en.title) },
        subtitle: { zh: text(zh.subtitle), en: text(en.subtitle) },
        description: { zh: text(zh.description), en: text(en.description) },
        role: { zh: text(zh.role), en: text(en.role) },
        tags: (zh.tags || en.tags || []).map(text),
        concept: { zh: text(zh.concept), en: text(en.concept) },
        roleDetail: { zh: text(zh.roleDetail), en: text(en.roleDetail) },
        awards: (zh.awards || en.awards || []).map(text),
      });
    }
  }
  log("作品条目:", works.length);

  const heritageArticles = [];
  for (const item of articles.ARTICLE_DATA) {
    const zh = pickLang(item, "zh"), en = pickLang(item, "en");
    const cover = await localize(text(zh.coverImage), "articles", "jpg");
    heritageArticles.push({
      id: item.id,
      category: text(zh.category),
      link: text(zh.link),
      coverImage: cover.local,
      sourceCover: cover.source,
      date: text(zh.date),
      title: { zh: text(zh.title), en: text(en.title) },
    });
  }

  const photoGroups = [];
  for (const [gid, urls] of Object.entries(gallery.PHOTOGRAPHY_GALLERY || {})) {
    const project = (photoProjects.PHOTOGRAPHY_PROJECTS || []).find((p) => p.id === gid);
    const zh = project ? pickLang(project, "zh") : {};
    const photos = [];
    for (const url of urls) {
      const r = await localize(url, "photos", "jpg");
      photos.push(r);
    }
    photoGroups.push({
      id: gid,
      title: text(zh.title) || `摄影集 ${gid}`,
      cover: photos[0]?.local || "",
      photos: photos.map((p, i) => ({ image: p.local, source: p.source, index: i })),
    });
  }
  log("摄影组:", photoGroups.length, "照片:", photoGroups.reduce((n, g) => n + g.photos.length, 0));

  const tracks = [];
  for (const song of music.MUSIC_PLAYLIST || []) {
    tracks.push({
      id: song.id,
      title: text(song.title),
      artist: text(song.artist),
      audio: (await copyLocal(song.audio, "audio")) || text(song.audio),
      cover: (await copyLocal(song.cover, "covers")) || text(song.cover),
    });
  }
  log("曲目:", tracks.length);

  const zhEdu = education.EDUCATION_DATA.zh, enEdu = education.EDUCATION_DATA.en;
  const experiences = (zhEdu.experiences || []).map((e, i) => {
    const en = enEdu.experiences?.[i] || {};
    return {
      id: text(e.id) || `e${i}`,
      year: text(e.year),
      type: e.type === "work" ? "work" : "education",
      title: { zh: text(e.title), en: text(en.title) },
      institution: { zh: text(e.institution), en: text(en.institution) },
      description: { zh: text(e.description), en: text(en.description) },
    };
  });

  const honorGroup = (h) => ({
    scholarships: (h.scholarships || []).map(text),
    titles: (h.titles || []).map(text),
    competitions: (h.competitions || []).map((c) => ({
      level: text(c.level),
      awards: (c.awards || []).map(text),
    })),
  });

  const zhHome = home.HOME_DATA.zh, enHome = home.HOME_DATA.en;
  const zhPortfolio = portfolio.PORTFOLIO_PAGE_DATA?.zh || {};
  const enPortfolio = portfolio.PORTFOLIO_PAGE_DATA?.en || {};
  const zhContact = contact.CONTACT_DATA?.zh || {};
  const c = (key) => text(zhContact[key]);
  const socials = zhContact.socials || {};
  const contacts = [
    { label: "BASE", value: c("locationValue"), url: "" },
    {
      label: c("emailMeLabel") || "Email",
      value: c("email"),
      url: c("email") ? `mailto:${c("email")}` : "",
    },
    { label: "WeChat", value: text(socials.wechat), url: "" },
    { label: "GitHub", value: "EtherealZenith", url: "https://github.com/EtherealZenith" },
    { label: "小红书", value: text(socials.xiaohongshu), url: "" },
    { label: "Bilibili", value: text(socials.bilibili), url: "" },
  ].filter((x) => x.value);

  // 分类/文章标签来自源项目 constants.ts 的双语映射，直接读取避免走样。
  let categoryLabels = {}, articleLabels = {};
  try {
    const constants = await import(new URL("constants.ts", pathToFileURL(SOURCE + "/")).href);
    for (const [k, v] of Object.entries(constants.CATEGORY_LABELS?.zh || {})) {
      categoryLabels[k] = { zh: text(v), en: text(constants.CATEGORY_LABELS?.en?.[k]) };
    }
    for (const [k, v] of Object.entries(constants.ARTICLE_LABELS?.zh || {})) {
      articleLabels[k] = { zh: text(v), en: text(constants.ARTICLE_LABELS?.en?.[k]) };
    }
    log("从 constants.ts 读取标签:", Object.keys(categoryLabels).length, "个作品分类 /",
      Object.keys(articleLabels).length, "个文章分类");
  } catch (e) {
    log("标签读取失败，使用默认值:", e.message);
  }

  return {
    enabled: true,
    importedAt: new Date().toISOString(),
    sourceProject: "EtherealZenith (github.com/ZZPioneer/EtherealZenith)",
    hero: {
      intro: { zh: zhHome.intro, en: enHome.intro },
      selectedWorks: { zh: zhHome.selectedWorks, en: enHome.selectedWorks },
      years: { zh: zhHome.years, en: enHome.years },
      pageTitle: { zh: zhPortfolio.title || "作品档案", en: enPortfolio.title || "Archive" },
      pageDescription: {
        zh: zhPortfolio.description || "",
        en: enPortfolio.description || "",
      },
      items: (zhHome.heroItems || []).map((item, i) => ({
        text: text(item.text),
        annotation: text(item.annotation),
        category: item.category ?? null,
      })),
    },
    contacts,
    navigationLabels: Object.fromEntries(
      Object.entries(nav.NAV_ITEMS?.zh || {}).map(([k, v]) => [k, text(v.label)]),
    ),
    articleLabels,
    categoryLabels,
    works,
    articles: heritageArticles,
    experiences,
    honors: { zh: honorGroup(zhEdu.honors), en: honorGroup(enEdu.honors) },
    photos: photoGroups,
    tracks,
  };
}

/**
 * 把档案曲目导入 momoblog 媒体表，得到标准 mediaId。
 * 静态副本留在 public/heritage 作为永不丢失的原始备份，播放器走 /api/media。
 */
async function importTracksToMedia(db, heritage) {
  const uploads = join(DATA_DIR, "uploads");
  const imported = [];
  for (const t of heritage.tracks) {
    if (!t.audio.startsWith("/heritage/")) continue;
    const audioPath = join(ROOT, "client", "public", t.audio);
    const audioName = t.audio.split("/").pop();
    // 幂等：同一文件已入库时复用 mediaId，避免重复导入。
    const existing = db.prepare("SELECT id FROM media WHERE filename=?").get(audioName);
    if (existing) {
      const coverName = t.cover.split("/").pop();
      const existingCover = coverName
        ? db.prepare("SELECT id FROM media WHERE filename=?").get(coverName)
        : null;
      imported.push({
        ...t,
        audioId: String(existing.id),
        coverId: existingCover ? String(existingCover.id) : null,
      });
      log("复用已入库曲目:", t.title);
      continue;
    }
    let audioId = "";
    let coverId = null;
    try {
      audioId = await importAudio(db, uploads, audioPath);
      if (t.cover.startsWith("/heritage/")) {
        try {
          coverId = await importImage(db, uploads, join(ROOT, "client", "public", t.cover));
        } catch (e) {
          log("封面导入失败，使用默认:", t.cover, e.message);
        }
      }
      imported.push({ ...t, audioId, coverId });
      log("曲目入库:", t.title, audioId);
    } catch (e) {
      log("曲目导入失败，档案页仍保留:", t.title, e.message);
    }
  }
  return imported;
}

/** 把档案作品/文章/音乐的核心条目并入 momoblog 主内容，保持各页与播放器可见。 */
function mergeIntoMainContent(content, heritage, importedTracks) {
  const result = structuredClone(content);
  const existingIds = new Set(result.projects.map((p) => p.id));
  const added = [];
  for (const w of heritage.works) {
    // 源项目中 videography/photography_projects 仍是占位示例，不并入主内容。
    if (w.id === "sample-1" || w.title.zh.includes("示例")) continue;
    const id = `ez-${w.id}`;
    if (existingIds.has(id)) continue;
    result.projects.push({
      id,
      title: w.title.zh || w.title.en,
      summary: w.subtitle.zh || w.description.zh.slice(0, 80),
      description: [w.description.zh, w.concept?.zh, w.roleDetail?.zh]
        .filter(Boolean).join("\n\n"),
      coverId: null,
      url: w.websiteUrl || w.githubUrl || w.figmaUrl || w.externalLink || "",
    });
    existingIds.add(id);
    added.push(id);
  }
  const articleIds = new Set(result.articles.map((a) => a.id));
  for (const a of heritage.articles) {
    const id = `ez-${a.id}`;
    if (articleIds.has(id)) continue;
    // 占位示例文章不并入主内容（但档案页仍完整保留原文）。
    if (a.link.includes("yourname") || a.title.zh.includes("示例")) continue;
    result.articles.push({
      id,
      title: a.title.zh,
      summary: "",
      body: "",
      date: a.date || "2026-01-01",
      coverId: null,
      url: a.link,
      tags: ["EtherealZenith", a.category],
    });
    articleIds.add(id);
  }
  const trackIds = new Set(result.tracks.map((t) => t.id));
  for (const t of importedTracks) {
    const id = `ez-${t.id}`;
    if (trackIds.has(id)) continue;
    result.tracks.push({
      id,
      title: t.title,
      artist: t.artist,
      audioId: t.audioId,
      coverId: t.coverId,
      demo: false,
      source: "EtherealZenith",
    });
    trackIds.add(id);
  }
  result.heritage = heritage;
  log("并入主内容: 项目 +", added.length, "文章 +", heritage.articles.length);
  return result;
}

async function main() {
  for (const dir of ["", "works", "articles", "photos", "audio", "covers"]) {
    await mkdir(join(PUBLIC_HERITAGE, dir), { recursive: true });
  }
  await mkdir(DATA_DIR, { recursive: true });
  const mods = await loadSource();
  const heritage = await buildHeritage(mods);

  const dbPath = join(DATA_DIR, "site.db");
  const db = new DatabaseSync(dbPath);
  const row = db.prepare("SELECT revision,data FROM site_content WHERE id=1").get();
  if (!row) throw new Error("站点内容未初始化，请先启动一次 momoblog");
  const content = JSON.parse(row.data);
  const importedTracks = DRY_RUN ? [] : await importTracksToMedia(db, heritage);
  const merged = mergeIntoMainContent(content, heritage, importedTracks);

  const snapshot = join(DATA_DIR, "heritage-migration-snapshot.json");
  await writeFile(snapshot, JSON.stringify({ revision: row.revision, content: merged }, null, 2));
  log("内容快照:", snapshot);

  if (DRY_RUN) {
    log("dry-run：跳过写库");
    db.close();
    return;
  }

  db.prepare("UPDATE site_content SET data=?, revision=revision+1 WHERE id=1")
    .run(JSON.stringify(merged));
  db.close();
  log("写入完成，heritage 章节:", heritage.works.length, "作品 /",
    heritage.experiences.length, "经历 /", heritage.photos.length, "摄影集 /",
    heritage.tracks.length, "曲目");
}

main().catch((e) => {
  console.error("[migrate] 失败:", e);
  process.exit(1);
});
