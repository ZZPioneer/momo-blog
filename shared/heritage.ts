import { z } from "zod";

/**
 * EtherealZenith 作品档案章节的数据模型。
 *
 * 设计约束：
 * 1. 整块内容挂在 HomeContent.heritage 下且可选，旧站点数据无需迁移即可通过校验；
 * 2. 双语字段以 { zh, en } 并存，档案页自行切换语言；
 * 3. 原始外链/原文保留在 source 字段，迁移脚本永不丢弃源数据；
 * 4. 归档媒体使用 /heritage/ 静态前缀，与 momoblog 的 mediaId 体系互不干扰。
 */
const localized = z.object({
  zh: z.string(),
  en: z.string(),
});

export const heritageWorkSchema = z.object({
  id: z.string(),
  category: z.string(),
  image: z.string(),
  sourceImage: z.string(),
  gallery: z.array(z.string()).default([]),
  sourceGallery: z.array(z.string()).default([]),
  figmaUrl: z.string().default(""),
  websiteUrl: z.string().default(""),
  githubUrl: z.string().default(""),
  videoUrl: z.string().default(""),
  bilibiliId: z.string().default(""),
  externalLink: z.string().default(""),
  icon: z.string().default(""),
  title: localized,
  subtitle: localized,
  description: localized,
  role: localized,
  tags: z.array(z.string()).default([]),
  concept: localized.optional(),
  roleDetail: localized.optional(),
  awards: z.array(z.string()).default([]),
});
export type HeritageWork = z.infer<typeof heritageWorkSchema>;

export const heritageArticleSchema = z.object({
  id: z.string(),
  category: z.string(),
  link: z.string(),
  coverImage: z.string(),
  sourceCover: z.string(),
  date: z.string().default(""),
  title: localized,
});
export type HeritageArticle = z.infer<typeof heritageArticleSchema>;

export const heritageExperienceSchema = z.object({
  id: z.string(),
  year: z.string(),
  type: z.enum(["education", "work"]),
  title: localized,
  institution: localized,
  description: localized,
});
export type HeritageExperience = z.infer<typeof heritageExperienceSchema>;

export const heritageHonorSchema = z.object({
  scholarships: z.array(z.string()),
  titles: z.array(z.string()),
  competitions: z.array(
    z.object({ level: z.string(), awards: z.array(z.string()) }),
  ),
});
export type HeritageHonor = z.infer<typeof heritageHonorSchema>;

export const heritagePhotoSchema = z.object({
  id: z.string(),
  title: z.string(),
  cover: z.string(),
  photos: z.array(
    z.object({ image: z.string(), source: z.string() }),
  ),
});
export type HeritagePhoto = z.infer<typeof heritagePhotoSchema>;

export const heritageTrackSchema = z.object({
  id: z.string(),
  title: z.string(),
  artist: z.string(),
  audio: z.string(),
  cover: z.string(),
});
export type HeritageTrack = z.infer<typeof heritageTrackSchema>;

export const heritageSchema = z.object({
  enabled: z.boolean().default(true),
  importedAt: z.string(),
  sourceProject: z.string(),
  hero: z.object({
    intro: localized,
    selectedWorks: localized,
    years: localized,
    pageTitle: localized,
    pageDescription: localized,
    items: z.array(
      z.object({
        text: z.string(),
        annotation: z.string(),
        category: z.string().nullable(),
      }),
    ),
  }),
  contacts: z.array(z.object({ label: z.string(), value: z.string(), url: z.string() })),
  navigationLabels: z.record(z.string(), z.string()),
  articleLabels: z.record(z.string(), localized),
  categoryLabels: z.record(z.string(), localized),
  works: z.array(heritageWorkSchema),
  articles: z.array(heritageArticleSchema),
  experiences: z.array(heritageExperienceSchema),
  honors: z.object({ zh: heritageHonorSchema, en: heritageHonorSchema }),
  photos: z.array(heritagePhotoSchema),
  tracks: z.array(heritageTrackSchema),
});
export type Heritage = z.infer<typeof heritageSchema>;

export const EMPTY_HERITAGE: Heritage = {
  enabled: false,
  importedAt: "",
  sourceProject: "",
  hero: {
    intro: { zh: "", en: "" },
    selectedWorks: { zh: "", en: "" },
    years: { zh: "", en: "" },
    pageTitle: { zh: "", en: "" },
    pageDescription: { zh: "", en: "" },
    items: [],
  },
  contacts: [],
  navigationLabels: {},
  articleLabels: {},
  categoryLabels: {},
  works: [],
  articles: [],
  experiences: [],
  honors: {
    zh: { scholarships: [], titles: [], competitions: [] },
    en: { scholarships: [], titles: [], competitions: [] },
  },
  photos: [],
  tracks: [],
};
