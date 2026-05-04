
import Dexie, { type Table } from 'dexie';

export interface Story {
  id?: number;
  theme: string;
  language: string;
  text: string;
  title: string;
  createdAt: number;
}

export class MagicStoryDatabase extends Dexie {
  stories!: Table<Story>;

  constructor() {
    super('MagicStoryDatabase');
    this.version(1).stores({
      stories: '++id, theme, language' // Index by theme and language for fast filtering
    });
  }
}

export const db = new MagicStoryDatabase();
