import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Code2,
  ExternalLink,
  Mail,
  MapPin,
  Music2,
  Pause,
  Play,
} from "lucide-react";
import { useSite } from "../store";
import { withBase } from "../base";
import { SafeImage } from "./Common";
import type {
  Heritage,
  HeritageWork,
} from "../../../shared/model";

type Lang = "zh" | "en";
const LANG_KEY = "momoblog:heritage-lang";

function useHeritageLang() {
  const [lang, setLang] = useState<Lang>(() => {
    const saved = localStorage.getItem(LANG_KEY);
    return saved === "en" ? "en" : "zh";
  });
  useEffect(() => localStorage.setItem(LANG_KEY, lang), [lang]);
  return { lang, toggle: () => setLang((l) => (l === "zh" ? "en" : "zh")) };
}

const tr = (v: { zh: string; en: string } | undefined, lang: Lang) =>
  v?.[lang] || v?.zh || v?.en || "";

const staticUrl = (path: string) =>
  path.startsWith("/heritage/") ? withBase(path) : path;

/** 档案页：EtherealZenith 的内容与视觉，寄宿在 momoblog 主题系统内。 */
export function HeritagePage() {
  const { content } = useSite();
  const heritage = content?.heritage as Heritage | undefined;
  const { lang, toggle } = useHeritageLang();
  const [filter, setFilter] = useState("All");
  const [selected, setSelected] = useState<HeritageWork | null>(null);
  const [photoGroup, setPhotoGroup] = useState(0);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState("");

  useEffect(() => {
    return () => {
      audio?.pause();
    };
  }, [audio]);

  const categories = useMemo(() => {
    const used = new Set((heritage?.works || []).map((w) => w.category));
    return ["All", ...Array.from(used)];
  }, [heritage]);

  if (!heritage || !heritage.enabled) {
    return (
      <section className="heritage-page">
        <div className="heritage-hero">
          <span className="heritage-eyebrow">ETHEREAL ZENITH</span>
          <h1>
            {lang === "zh" ? "作品档案" : "Archive"}
            <span>.</span>
          </h1>
          <p>
            {lang === "zh"
              ? "原站点内容尚未导入。请在服务端运行迁移脚本后刷新。"
              : "Archive content has not been imported yet."}
          </p>
        </div>
      </section>
    );
  }

  const catLabel = (key: string) => {
    const label = heritage.categoryLabels[key];
    return label ? tr(label, lang) : key;
  };
  const visibleWorks = heritage.works.filter(
    (w) => filter === "All" || w.category === filter,
  );
  const group = heritage.photos[photoGroup];
  const toggleTrack = (id: string, src: string) => {
    if (playing === id) {
      audio?.pause();
      setPlaying("");
      return;
    }
    if (audio) audio.pause();
    const next = new Audio(staticUrl(src));
    next.play().catch(() => {});
    setAudio(next);
    setPlaying(id);
  };

  return (
    <section className="heritage-page">
      <div className="heritage-topline">
        <span className="heritage-eyebrow">
          <i />
          ETHEREAL ZENITH · ARCHIVE
        </span>
        <button
          className="heritage-lang"
          onClick={toggle}
          aria-label="切换档案语言 / Switch language"
        >
          {lang === "zh" ? "EN" : "中文"}
        </button>
      </div>

      <header className="heritage-hero">
        <div className="heritage-hero-main">
          <h1>
            {tr(heritage.hero.pageTitle, lang) || "Ethereal Zenith"}
            <span>.</span>
          </h1>
          <p className="heritage-intro">{tr(heritage.hero.intro, lang)}</p>
          <p className="heritage-years">{tr(heritage.hero.years, lang)}</p>
        </div>
        <div className="heritage-hero-side">
          {heritage.hero.items.map((item, i) => (
            <button
              key={i}
              className={item.category && item.category === filter ? "active" : ""}
              onClick={() => item.category && setFilter(item.category)}
            >
              <span>{item.text}</span>
              <small>{item.annotation}</small>
            </button>
          ))}
        </div>
      </header>

      <div className="heritage-section-title">
        <h2>{tr(heritage.hero.selectedWorks, lang)}</h2>
        <div className="heritage-filters">
          {categories.map((key) => (
            <button
              key={key}
              className={filter === key ? "active" : ""}
              onClick={() => setFilter(key)}
              aria-pressed={filter === key}
            >
              {catLabel(key)}
            </button>
          ))}
        </div>
      </div>

      <div className="heritage-grid">
        {visibleWorks.map((work, i) => (
          <article
            key={`${work.id}-${i}`}
            className={`heritage-work${work.image ? "" : " no-image"}`}
          >
            <button
              className="heritage-work-cover"
              onClick={() => setSelected(work)}
              aria-label={`查看 ${tr(work.title, lang)}`}
            >
              {work.image ? (
                <SafeImage src={staticUrl(work.image)} alt={tr(work.title, lang)} />
              ) : (
                <div className="heritage-work-placeholder">
                  <span>{tr(work.title, lang)}</span>
                  <i>✳</i>
                </div>
              )}
              <span className="heritage-work-index">
                {String(i + 1).padStart(2, "0")}
              </span>
            </button>
            <div className="heritage-work-meta">
              <span className="heritage-tag">
                {catLabel(work.category)}
                {(work.id === "sample-1" || work.title.zh.includes("示例")) && (
                  <em className="heritage-demo-tag">
                    {lang === "zh" ? "示例" : "demo"}
                  </em>
                )}
              </span>
              <h3>
                <button onClick={() => setSelected(work)}>
                  {tr(work.title, lang)}
                </button>
              </h3>
              <p>{tr(work.subtitle, lang)}</p>
              <div className="heritage-work-links">
                {work.websiteUrl && (
                  <a href={work.websiteUrl} target="_blank" rel="noreferrer">
                    {lang === "zh" ? "预览" : "Live"} <ArrowUpRight size={13} />
                  </a>
                )}
                {work.githubUrl && (
                  <a href={work.githubUrl} target="_blank" rel="noreferrer">
                    GitHub <ArrowUpRight size={13} />
                  </a>
                )}
                {work.figmaUrl && (
                  <a href={work.figmaUrl} target="_blank" rel="noreferrer">
                    Figma <ArrowUpRight size={13} />
                  </a>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>

      {heritage.photos.length > 0 && group && (
        <section className="heritage-block">
          <div className="heritage-section-title">
            <h2>{lang === "zh" ? "影像记录" : "Photography"}</h2>
            <div className="heritage-filters">
              {heritage.photos.map((g, i) => (
                <button
                  key={g.id}
                  className={photoGroup === i ? "active" : ""}
                  onClick={() => {
                    setPhotoGroup(i);
                    setPhotoIndex(0);
                  }}
                >
                  {g.title}
                </button>
              ))}
            </div>
          </div>
          <div className="heritage-photo-stage">
            <button
              className="heritage-photo-nav"
              onClick={() =>
                setPhotoIndex((i) => (i - 1 + group.photos.length) % group.photos.length)
              }
              aria-label="上一张"
            >
              ‹
            </button>
            <figure>
              <SafeImage
                src={staticUrl(group.photos[photoIndex]?.image || "")}
                alt={`${group.title} ${photoIndex + 1}`}
              />
              <figcaption>
                {group.title} · {photoIndex + 1} / {group.photos.length}
              </figcaption>
            </figure>
            <button
              className="heritage-photo-nav"
              onClick={() => setPhotoIndex((i) => (i + 1) % group.photos.length)}
              aria-label="下一张"
            >
              ›
            </button>
          </div>
          <div className="heritage-photo-strip">
            {group.photos.map((p, i) => (
              <button
                key={i}
                className={photoIndex === i ? "active" : ""}
                onClick={() => setPhotoIndex(i)}
                aria-label={`第 ${i + 1} 张`}
              >
                <SafeImage src={staticUrl(p.image)} alt="" />
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="heritage-block heritage-timeline">
        <div className="heritage-section-title">
          <h2>{lang === "zh" ? "走过的路" : "Journey"}</h2>
        </div>
        <div className="heritage-timeline-list">
          {heritage.experiences.map((e) => (
            <article key={e.id}>
              <span className="heritage-year">{e.year}</span>
              <div>
                <h3>{tr(e.title, lang)}</h3>
                <p className="heritage-institution">{tr(e.institution, lang)}</p>
                <p>{tr(e.description, lang)}</p>
              </div>
            </article>
          ))}
        </div>
        <div className="heritage-honors">
          {["scholarships", "titles", "competitions"].map((key) => {
            const zh = heritage.honors.zh[key as "scholarships"];
            const en = heritage.honors.en[key as "scholarships"];
            const items = lang === "zh" ? zh : en;
            const heading = {
              scholarships: lang === "zh" ? "奖学金" : "Scholarships",
              titles: lang === "zh" ? "荣誉称号" : "Honors",
              competitions: lang === "zh" ? "竞赛奖项" : "Competitions",
            }[key];
            return (
              <div key={key}>
                <h4>{heading}</h4>
                <ul>
                  {items.map((item, i) => {
                    const comp = item as { level?: string; awards?: string[] };
                    return comp.awards ? (
                      <li key={i}>
                        <strong>{comp.level}</strong>
                        {comp.awards.map((a, j) => (
                          <span key={j}>{a}</span>
                        ))}
                      </li>
                    ) : (
                      <li key={i}>{item as string}</li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {heritage.articles.length > 0 && (
        <section className="heritage-block">
          <div className="heritage-section-title">
            <h2>
              {heritage.articleLabels.title
                ? tr(heritage.articleLabels.title, lang)
                : lang === "zh" ? "文章" : "Articles"}
            </h2>
          </div>
          <div className="heritage-articles">
            {heritage.articles.map((a) => (
              <a key={a.id} href={a.link} target="_blank" rel="noreferrer">
                <SafeImage src={staticUrl(a.coverImage)} alt={tr(a.title, lang)} />
                <div>
                  <span>
                    {heritage.articleLabels[a.category]
                      ? tr(heritage.articleLabels[a.category], lang)
                      : a.category}
                    {a.date && ` · ${a.date}`}
                  </span>
                  <h3>{tr(a.title, lang)}</h3>
                  <ExternalLink size={15} />
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {heritage.tracks.length > 0 && (
        <section className="heritage-block">
          <div className="heritage-section-title">
            <h2>{lang === "zh" ? "循环里的歌" : "On repeat"}</h2>
          </div>
          <div className="heritage-tracks">
            {heritage.tracks.map((t) => (
              <button
                key={t.id}
                className={playing === t.id ? "playing" : ""}
                onClick={() => toggleTrack(t.id, t.audio)}
              >
                <span className="heritage-track-icon">
                  {playing === t.id ? <Pause size={16} /> : <Play size={16} />}
                </span>
                <div>
                  <strong>{t.title}</strong>
                  <small>{t.artist}</small>
                </div>
                <Music2 size={15} />
              </button>
            ))}
          </div>
        </section>
      )}

      <footer className="heritage-footer">
        <div>
          {heritage.contacts.map((c, i) => (
            <a key={i} href={c.url || undefined} target={c.url ? "_blank" : undefined} rel="noreferrer">
              {c.label === "GitHub" ? <Code2 size={14} /> :
               c.label.includes("邮箱") || c.label === "Email" ? <Mail size={14} /> :
               c.label === "BASE" ? <MapPin size={14} /> : null}
              <span>{c.label}</span>
              <strong>{c.value}</strong>
            </a>
          ))}
        </div>
        <p>{heritage.sourceProject}</p>
      </footer>

      {selected && (
        <div className="heritage-modal" onClick={() => setSelected(null)}>
          <article onClick={(e) => e.stopPropagation()}>
            <button
              className="heritage-modal-close"
              onClick={() => setSelected(null)}
              aria-label="关闭"
            >
              ×
            </button>
            <div className="heritage-modal-cover">
              <SafeImage src={staticUrl(selected.image)} alt={tr(selected.title, lang)} />
            </div>
            <div className="heritage-modal-body">
              <span className="heritage-tag">{catLabel(selected.category)}</span>
              <h2>{tr(selected.title, lang)}</h2>
              <p className="heritage-modal-subtitle">{tr(selected.subtitle, lang)}</p>
              <p className="heritage-modal-role">{tr(selected.role, lang)}</p>
              <p>{tr(selected.description, lang)}</p>
              {tr(selected.concept, lang) && (
                <p>{tr(selected.concept, lang)}</p>
              )}
              {tr(selected.roleDetail, lang) && (
                <p className="heritage-modal-detail">{tr(selected.roleDetail, lang)}</p>
              )}
              {selected.awards.length > 0 && (
                <ul className="heritage-modal-awards">
                  {selected.awards.map((a, i) => <li key={i}>{a}</li>)}
                </ul>
              )}
              {selected.tags.length > 0 && (
                <div className="heritage-modal-tags">
                  {selected.tags.map((tag, i) => <span key={i}>{tag}</span>)}
                </div>
              )}
              <div className="heritage-work-links">
                {selected.websiteUrl && <a href={selected.websiteUrl} target="_blank" rel="noreferrer">Live <ArrowUpRight size={13} /></a>}
                {selected.githubUrl && <a href={selected.githubUrl} target="_blank" rel="noreferrer">GitHub <ArrowUpRight size={13} /></a>}
                {selected.figmaUrl && <a href={selected.figmaUrl} target="_blank" rel="noreferrer">Figma <ArrowUpRight size={13} /></a>}
                {selected.videoUrl && <a href={selected.videoUrl} target="_blank" rel="noreferrer">Video <ArrowUpRight size={13} /></a>}
              </div>
              {selected.gallery.length > 0 && (
                <div className="heritage-modal-gallery">
                  {selected.gallery.map((g, i) => (
                    <SafeImage key={i} src={staticUrl(g)} alt="" />
                  ))}
                </div>
              )}
            </div>
          </article>
        </div>
      )}
    </section>
  );
}
