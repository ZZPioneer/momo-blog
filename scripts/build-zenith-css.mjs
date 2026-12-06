/**
 * 生成档案页（EtherealZenith 原站视觉）所需的作用域化 Tailwind 样式。
 *
 * 原理：用 EtherealZenith 的 Tailwind 配置与入口 CSS 编译出工具类，
 * 再把所有选择器加上 `.zenith-root` 前缀，使其只作用于档案页容器（body 会挂该 class），
 * 最后拼接手工维护的补充样式 zenith-extra.css。
 *
 * 用法：
 *   node scripts/build-zenith-css.mjs
 *   ZENITH_SOURCE="D:/path/to/EtherealZenith" node scripts/build-zenith-css.mjs
 *
 * 依赖：EtherealZenith 仓库内的 node_modules/tailwindcss（或其 CLI），以及本项目 postcss。
 * 若源仓库不存在，脚本会跳过并保留现有 zenith.css（不让构建失败）。
 */
import { access, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ZENITH_SRC = process.env.ZENITH_SOURCE || "D:/H盘备份/EtherealZenith";
const OUT = join(ROOT, "client/src/zenith/zenith.css");
const EXTRA = join(ROOT, "client/src/zenith/zenith-extra.css");
const ZENITH_DIR = join(ROOT, "client/src/zenith");

const TAILWIND_CONFIG = `/** @type {import('tailwindcss').Config} */
export default {
  content: [
    ${JSON.stringify(join(ZENITH_DIR, "**/*.{ts,tsx}").replace(/\\\\/g, "/"))},
  ],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        sans: ['"OPPO Sans"', "Inter", "PingFang SC", "Microsoft YaHei", "sans-serif"],
      },
      colors: { primary: "#000000", secondary: "#666666", bg: "#ffffff", line: "#e5e5e5" },
      boxShadow: {
        pill: "0 4px 20px rgba(0,0,0,0.05)",
        "pill-dark": "0 4px 20px rgba(255,255,255,0.05)",
      },
      animation: {
        "fade-in": "fadeIn 0.8s ease-out forwards",
        liquid: "liquid 3s ease infinite",
        "hourglass-flip": "hourglassFlip 4s cubic-bezier(0.6, 0.05, 0.1, 1) infinite",
        "message-pop": "messagePop 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "message-pop-out": "messagePopOut 0.3s ease-in forwards",
        "fade-out": "fadeOut 0.3s ease-in forwards",
      },
      keyframes: {
        fadeIn: { "0%": { opacity: "0", transform: "translateY(10px)" }, "100%": { opacity: "1", transform: "translateY(0)" } },
        fadeOut: { "0%": { opacity: "1" }, "100%": { opacity: "0" } },
        liquid: {
          "0%": { "background-size": "200% 200%", "background-position": "0% 50%" },
          "50%": { "background-size": "200% 200%", "background-position": "100% 50%" },
          "100%": { "background-size": "200% 200%", "background-position": "0% 50%" },
        },
        hourglassFlip: { "0%, 80%": { transform: "rotate(0deg)" }, "90%, 100%": { transform: "rotate(180deg)" } },
        messagePop: {
          "0%": { opacity: "0", transform: "translateY(-10px) rotateX(-16deg) scale(0.92)", filter: "blur(32px) brightness(0.1)" },
          "100%": { opacity: "1", transform: "translateY(0) rotateX(0deg) scale(1)", filter: "blur(0px) brightness(1)" },
        },
        messagePopOut: {
          "0%": { opacity: "1", transform: "translateY(0) rotateX(0deg) scale(1)", filter: "blur(0px) brightness(1)" },
          "100%": { opacity: "0", transform: "translateY(-10px) rotateX(-16deg) scale(0.92)", filter: "blur(32px) brightness(0.1)" },
        },
      },
    },
  },
  plugins: [],
};
`;

async function exists(p) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

function scopeCss(css) {
  const root = postcss.parse(css);
  root.walkRules((rule) => {
    // @keyframes 内部的选择器不能加前缀
    let parent = rule.parent;
    while (parent) {
      if (parent.type === "atrule" && /keyframes/i.test(parent.name)) return;
      parent = parent.parent;
    }

    rule.selectors = rule.selectors.map((selector) => {
      // 全局页面切换伪元素保持原样，交给浏览器处理
      if (/^::view-transition/.test(selector)) return selector;
      // 原站把背景色写在 body/html 上，这里改为作用于档案容器本身
      if (selector === "body" || selector === "html") return ".zenith-root";
      // `.dark body` -> 容器自身带 dark
      if (/^\.dark body/.test(selector)) return selector.replace(/^\.dark body/, ".zenith-root.dark");
      // preflight 的全局 reset 收敛到容器内
      if (selector === "*" || selector.includes(":after,:before") || selector.includes("::after,::before")) {
        return ".zenith-root,.zenith-root *,.zenith-root *::before,.zenith-root *::after";
      }
      return `.zenith-root ${selector}`;
    });
  });
  return root.toString();
}

async function main() {
  if (!(await exists(ZENITH_SRC))) {
    console.log(`跳过编译：未找到源仓库 ${ZENITH_SRC}，保留现有 zenith.css`);
    return;
  }
  const cli = join(ZENITH_SRC, "node_modules/tailwindcss/lib/cli.js");
  if (!(await exists(cli))) {
    console.log(`跳过编译：${cli} 不存在，请先在源仓库 npm install，或改用现有 zenith.css`);
    return;
  }

  const work = await mkdtemp(join(tmpdir(), "zenith-css-"));
  const configPath = join(work, "tailwind.config.mjs");
  const rawPath = join(work, "raw.css");
  await writeFile(configPath, TAILWIND_CONFIG, "utf8");

  const result = spawnSync(
    process.execPath,
    [cli, "-c", configPath, "-i", join(ZENITH_SRC, "index.css"), "-o", rawPath, "--minify"],
    { encoding: "utf8" },
  );
  if (result.status !== 0) {
    console.error("Tailwind 编译失败：", result.stderr || result.stdout);
    process.exitCode = 1;
    await rm(work, { recursive: true, force: true });
    return;
  }

  const raw = await readFile(rawPath, "utf8");
  const extra = await readFile(EXTRA, "utf8");
  const scoped = scopeCss(raw);
  const output = `${scoped}\n\n${extra}`;
  await writeFile(OUT, output, "utf8");
  await rm(work, { recursive: true, force: true });
  console.log(`已生成 ${OUT}（${output.length} 字节）`);
}

main();
