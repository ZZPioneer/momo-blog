/*
 * 构建 GitHub Pages 静态演示站：
 * 1) 编译服务端，用临时数据目录起一次真实服务，取出示例内容与素材；
 * 2) 把媒体 id 改写为 "demo:" 前缀的静态路径，快照写入 client/public/demo/；
 * 3) 以子路径 base 构建前端，并生成 404.html 兜底直达链接。
 */
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

const run = promisify(execFile);
const root = resolve(".");
const demoDir = join(root, "client/public/demo");
const tempData = join(root, "pages-demo-data");
// 注意：Express 的 send 默认忽略点目录，临时目录名不能以 "." 开头，否则素材一律 404。
const port = 4399;
const origin = `http://127.0.0.1:${port}`;
const MEDIA_KEYS = new Set([
  "avatarId",
  "coverId",
  "mediaId",
  "imageId",
  "audioId",
]);
const EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/mpeg": "mp3",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
};

const base = (() => {
  if (process.env.PAGES_BASE) return process.env.PAGES_BASE;
  const repo = process.env.GITHUB_REPOSITORY?.split("/")[1];
  // 用户站点（xxx.github.io）发布在根路径，项目站点发布在 /<repo>/ 子路径。
  if (!repo) return "/momo-blog/";
  return repo.endsWith(".github.io") ? "/" : `/${repo}/`;
})();

function wait(ms) {
  return new Promise((done) => setTimeout(done, ms));
}

async function waitForServer(timeout = 30_000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${origin}/api/home`);
      if (res.ok) return;
    } catch {
      // 服务尚未就绪，继续轮询
    }
    await wait(300);
  }
  throw new Error("临时演示服务未能在限定时间内启动");
}

// 静态素材（heritage/... 或已改写的 demo:...）不需要从服务端下载。
const isStaticMedia = (id) => id.startsWith("demo:") || id.includes("/");

function collectMediaIds(value, ids = new Set()) {
  if (Array.isArray(value)) {
    for (const item of value) collectMediaIds(item, ids);
  } else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      if (MEDIA_KEYS.has(key) && typeof item === "string") {
        if (!isStaticMedia(item)) ids.add(item);
      } else collectMediaIds(item, ids);
    }
  }
  return ids;
}

function rewriteMediaIds(value, map) {
  if (Array.isArray(value)) return value.map((v) => rewriteMediaIds(v, map));
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        MEDIA_KEYS.has(key) && typeof item === "string"
          ? (map.get(item) ?? item)
          : rewriteMediaIds(item, map),
      ]),
    );
  return value;
}

async function snapshot() {
  await rm(demoDir, { recursive: true, force: true });
  await rm(tempData, { recursive: true, force: true });
  await mkdir(join(demoDir, "media"), { recursive: true });

  // 复制当前站点的真实数据（含 EtherealZenith 档案章节），让演示站内容一致。
  // 不含 .auth-secret / setup-token，演示站固定为未登录状态。
  const liveDb = join(root, "data", "site.db");
  const liveUploads = join(root, "data", "uploads");
  try {
    // DEMO_IGNORE_LIVE=1 用于模拟 CI（无本地数据库），验证种子内容是否完整。
    if (process.env.DEMO_IGNORE_LIVE === "1") throw new Error("已按 DEMO_IGNORE_LIVE 跳过本地数据");
    await cp(liveDb, join(tempData, "site.db"));
    await cp(liveUploads, join(tempData, "uploads"), { recursive: true });
    // 站点的 site.db 可能还有 WAL 未落盘内容，直接读出 site_content 再写入临时库，
    // 保证演示快照拿到的是迁移后的最新数据（含作品档案）。
    const live = new DatabaseSync(liveDb);
    const temp = new DatabaseSync(join(tempData, "site.db"));
    const row = live.prepare("SELECT revision,data FROM site_content WHERE id=1").get();
    if (row) {
      temp.prepare("INSERT OR REPLACE INTO site_content(id,revision,data) VALUES(1,?,?)")
        .run(row.revision, row.data);
    }
    // 同步媒体表：档案曲目等通过 mediaId 引用，演示站需能解析到静态素材。
    temp.prepare("DELETE FROM media").run();
    const mediaRows = live.prepare("SELECT * FROM media").all();
    const insertMedia = temp.prepare(
      "INSERT INTO media(id,kind,filename,thumb,mime,width,height,duration,created_at) VALUES(?,?,?,?,?,?,?,?,?)",
    );
    for (const m of mediaRows) {
      insertMedia.run(m.id, m.kind, m.filename, m.thumb, m.mime, m.width, m.height, m.duration, m.created_at);
    }
    live.close();
    temp.close();
    console.log("已复用当前站点数据与素材（含作品档案）");
  } catch (e) {
    console.log("当前站点数据不可用，使用种子数据：", e.message);
  }

  await run(
    process.execPath,
    ["node_modules/typescript/bin/tsc", "-p", "tsconfig.server.json"],
    { cwd: root },
  );

  const server = spawn(process.execPath, ["dist/server/index.js"], {
    cwd: root,
    env: {
      ...process.env,
      DATA_DIR: tempData,
      PORT: String(port),
      HOST: "127.0.0.1",
      APP_URL: origin,
      SETUP_TOKEN: "demo-build-only",
    },
    stdio: "inherit",
  });

  try {
    await waitForServer();
    const home = await (await fetch(`${origin}/api/home`)).json();
    const state = await (await fetch(`${origin}/api/state`)).json();

    const ids = collectMediaIds(home.content);
    const map = new Map();
    for (const id of ids) {
      const res = await fetch(`${origin}/api/media/${encodeURIComponent(id)}`);
      if (!res.ok)
        throw new Error(
          `示例素材下载失败：${id} (${res.status}) ${await res.text()}`,
        );
      const type = res.headers.get("content-type")?.split(";")[0] ?? "";
      const ext = EXTENSIONS[type];
      if (!ext) throw new Error(`未知的素材类型：${id} (${type})`);
      const name = `${id}.${ext}`;
      await writeFile(
        join(demoDir, "media", name),
        Buffer.from(await res.arrayBuffer()),
      );
      map.set(id, `demo:/demo/media/${name}`);
    }

    home.content = rewriteMediaIds(home.content, map);
    // 演示站不允许登录与编辑，固定为「已初始化、未登录」，避免出现创建管理员入口。
    state.auth = { initialized: true, authenticated: false };
    await Promise.all([
      writeFile(join(demoDir, "home.json"), JSON.stringify(home)),
      writeFile(join(demoDir, "state.json"), JSON.stringify(state)),
    ]);
    console.log(
      `演示快照完成：${home.content.projects.length} 个项目、${home.content.photos.length} 张照片、${map.size} 个素材。`,
    );
  } finally {
    server.kill();
    await wait(400);
    await rm(tempData, { recursive: true, force: true });
  }
}

await snapshot();
await run(process.execPath, ["node_modules/vite/bin/vite.js", "build"], {
  cwd: root,
  env: {
    ...process.env,
    PAGES_BASE: base,
    VITE_STATIC_DEMO: "1",
  },
});
await cp(join(root, "dist/client/index.html"), join(root, "dist/client/404.html"));
await rm(join(root, "client/public/demo"), { recursive: true, force: true });
console.log(`GitHub Pages 演示站构建完成：${base}（输出目录 dist/client）`);
