
export type Language = 'zh' | 'en';

export enum Category {
  ALL = 'All',
  VIDEO = 'Videography',
  DESIGN = 'Graphics & UI',
  PHOTO = 'Photography',
  DEV = 'Development',
  ARTICLE = 'Article'
}

export enum ArticleCategory {
  DIT = 'DiT', // 数媒与课程
  LUNA = 'LUNA', // 影像相关
  TALK = '瞎叨be叨', // 杂记
  AFTER8 = 'After8', // 聊艺术
  SERENITY = '山海疗养院' // 游记
}

export interface Article {
  id: string;
  title: string;
  category: ArticleCategory;
  link: string; // WeChat Official Account Link
  coverImage?: string; // Optional, will fallback if not provided
  date?: string;
  // 源数据分层结构（见 constants.ts 的拍平逻辑）
  common?: Record<string, any> & { category?: ArticleCategory; date?: string };
  zh?: Record<string, any> & { title?: string };
  en?: Record<string, any> & { title?: string };
}

/**
 * 源数据形态：原站 data/*.ts 用 { id, common, zh, en } 的分层结构存放，
 * constants.ts 再把它拍平成组件消费的 Project。这些字段在拍平后的对象上不存在，
 * 因此全部可选，仅用于让源数据文件通过严格类型检查。
 */
export interface ProjectSource {
  id: string;
  common: Record<string, any>;
  zh: Record<string, any> & { title?: string };
  en: Record<string, any> & { title?: string };
}

export interface Project extends Partial<ProjectSource> {
  id: string;
  title: string;
  subtitle: string;
  category: Category;
  description: string;
  role: string;
  image: string; // URL placeholder (Cover/Thumbnail)
  videoUrl?: string; // URL to .mp4 file
  bilibiliId?: string; // Bilibili Video ID (e.g. BV1xx...)
  figmaUrl?: string; // Figma File URL
  gallery?: string[]; // Additional images (URLs)
  externalLink?: string; // External link (e.g. Bilibili, Behance)
  tags: string[];
  // New detailed fields
  concept?: string;
  roleDetail?: string;
  awards?: string[]; // Array of award strings
  
  // Special field for placeholder UI
  bilingualTitle?: {
    zh: string;
    en: string;
  };

  websiteUrl?: string; // Online preview URL
  githubUrl?: string; // GitHub repository URL
  icon?: string; // Icon name for Dev projects
}

export interface Experience {
  id: string;
  year: string;
  title: string;
  institution: string;
  description: string;
  type: 'education' | 'work';
}

export interface Skill {
  name: string;
  level: number; // 0-100
  icon?: string;
}

export interface CompetitionGroup {
  level: string;
  awards: string[];
}

export interface HonorsData {
  scholarships: string[];
  titles: string[];
  competitions: CompetitionGroup[];
}
