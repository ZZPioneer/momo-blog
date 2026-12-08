
export interface Song {
  id: string;
  title: string;
  artist: string;
  cover: string; // 本地路径，如 "heritage/covers/cover1.jpg"
  audio: string; // 本地路径，如 "heritage/audio/song1.mp3"
}

/**
 * 🎵 全本地音乐数据库配置说明 / Local Music Database Guide:
 * 
 * 1. 文件存放 (File Storage):
 *    - 请将音频文件放入: /public/heritage/audio/
 *    - 请将封面图片放入: /public/heritage/covers/
 * 
 * 2. 引用方式 (Referencing):
 *    - 必须使用以 "/" 开头的绝对路径（相对于 public 目录）
 */
export const MUSIC_PLAYLIST: Song[] = [
  {
    id: "local-01",
    title: "Pirene's Fountain",
    artist: "Vallès",
    cover: "heritage/covers/01-pirenes-fountain.jpg", // 确保文件名对应
    audio: "heritage/audio/01-pirenes-fountain.mp3"     // 确保文件名对应
  },
  {
    id: "local-02",
    title: "Sleepless nights - lofi hiphop mix pt.2",
    artist: "Mixed Artists",
    cover: "heritage/covers/02-sleepless-nights.jpg", 
    audio: "heritage/audio/02-sleepless-nights.mp3"
  },
  {
    id: "local-03",
    title: "Island",
    artist: "Nujabes/Uyama Hiroto/Haruka Nakamura",
    cover: "heritage/covers/03-island.jpg", // 确保文件名对应
    audio: "heritage/audio/03-island.mp3"     // 确保文件名对应
  },
  {
    id: "local-04",
    title: "the updater",
    artist: "TSUTCHIE",
    cover: "heritage/covers/04-the-updater.jpg", // 确保文件名对应
    audio: "heritage/audio/04-the-updater.mp3"     // 确保文件名对应
  },
];
