import { ProjectSource } from '../types';

export const PHOTOGRAPHY_PROJECTS: ProjectSource[] = [
  {
    id: 'sample-1',
    common: {
      category: 'Category Name',
      image: 'heritage/works/29dba35459eb27ba.jpg',
      // bilibiliId: 'BVxxxxxxx' // For video
    },
    zh: {
      title: '示例项目标题',
      subtitle: '示例副标题',
      description: '项目描述占位符。',
      role: '角色',
      tags: ['标签1', '标签2'],
      awards: [],
      concept: "",
      roleDetail: ""
    },
    en: {
      title: 'Example Project Title',
      subtitle: 'Example Subtitle',
      description: 'Project description placeholder.',
      role: 'Role',
      tags: ['Tag 1', 'Tag 2'],
      awards: [],
      concept: "",
      roleDetail: ""
    }
  }
];
