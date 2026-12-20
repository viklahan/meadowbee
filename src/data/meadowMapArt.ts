import type { BeeTier } from '../types';

export interface ChapterMapLandmark {
  chapterNumber: 1 | 2 | 3 | 4 | 5;
  /** Pin X/Y percentage on the full 16:9 illustrated expedition panorama. */
  pinX: number;
  pinY: number;
  /** CSS object-position focal point for the chapter banner crop. */
  bannerPosition: string;
  /** 5 distinct scenic crop focal points (stages 1..5) walking through this chapter's terrain. */
  stagePositions: [string, string, string, string, string];
}

export interface ExpeditionMapArt {
  imagePath: string;
  alt: string;
  /** SVG cubic path connecting chapters 1..5 in 0..1000 x 0..562 viewBox coordinates. */
  trailPathD: string;
  landmarks: [
    ChapterMapLandmark,
    ChapterMapLandmark,
    ChapterMapLandmark,
    ChapterMapLandmark,
    ChapterMapLandmark,
  ];
}

export const EXPEDITION_MAP_ART: Record<BeeTier, ExpeditionMapArt> = {
  one_bee: {
    imagePath: '/src/assets/images/map_clover_valley_1797796208300.jpg',
    alt: 'Illustrated storybook map of Clover Valley showing Dewdrop Meadow, Sunflower Lane, Apple Blossom Orchard, Pebble Brook, and Golden Marigold Pavilion',
    trailPathD: 'M 140 370 C 210 340, 290 280, 380 245 S 520 205, 610 225 S 690 365, 745 385 S 845 275, 880 210',
    landmarks: [
      {
        chapterNumber: 1,
        pinX: 14,
        pinY: 66,
        bannerPosition: '12% 58%',
        stagePositions: ['8% 32%', '12% 52%', '16% 74%', '22% 58%', '26% 36%'],
      },
      {
        chapterNumber: 2,
        pinX: 38,
        pinY: 44,
        bannerPosition: '37% 46%',
        stagePositions: ['30% 62%', '34% 48%', '38% 36%', '42% 54%', '45% 40%'],
      },
      {
        chapterNumber: 3,
        pinX: 61,
        pinY: 40,
        bannerPosition: '60% 40%',
        stagePositions: ['52% 46%', '56% 36%', '60% 34%', '64% 46%', '67% 36%'],
      },
      {
        chapterNumber: 4,
        pinX: 74,
        pinY: 69,
        bannerPosition: '72% 72%',
        stagePositions: ['58% 72%', '64% 76%', '70% 66%', '76% 62%', '79% 74%'],
      },
      {
        chapterNumber: 5,
        pinX: 88,
        pinY: 37,
        bannerPosition: '88% 42%',
        stagePositions: ['80% 56%', '84% 46%', '88% 36%', '92% 48%', '89% 28%'],
      },
    ],
  },
  two_bee: {
    imagePath: '/src/assets/images/map_honeybrook_ridge_1797796211136.jpg',
    alt: 'Illustrated storybook map of Honeybrook Ridge showing Willow Creek Crossing, Pinecone Switchback, Firefly Lantern Glade, Amber Cascade, and Golden Honeycomb Rotunda',
    trailPathD: 'M 190 400 C 260 360, 310 295, 370 270 S 475 185, 535 160 S 660 285, 750 325 S 835 205, 880 145',
    landmarks: [
      {
        chapterNumber: 1,
        pinX: 19,
        pinY: 71,
        bannerPosition: '18% 68%',
        stagePositions: ['10% 42%', '14% 58%', '19% 74%', '24% 64%', '28% 52%'],
      },
      {
        chapterNumber: 2,
        pinX: 37,
        pinY: 48,
        bannerPosition: '38% 50%',
        stagePositions: ['31% 34%', '35% 48%', '39% 62%', '43% 44%', '46% 56%'],
      },
      {
        chapterNumber: 3,
        pinX: 54,
        pinY: 28,
        bannerPosition: '54% 26%',
        stagePositions: ['46% 24%', '51% 32%', '55% 22%', '60% 30%', '63% 24%'],
      },
      {
        chapterNumber: 4,
        pinX: 75,
        pinY: 58,
        bannerPosition: '75% 58%',
        stagePositions: ['66% 52%', '71% 62%', '75% 54%', '81% 68%', '84% 56%'],
      },
      {
        chapterNumber: 5,
        pinX: 88,
        pinY: 26,
        bannerPosition: '88% 26%',
        stagePositions: ['79% 38%', '83% 30%', '87% 24%', '91% 32%', '89% 20%'],
      },
    ],
  },
  three_bee: {
    imagePath: '/src/assets/images/map_sunbeam_summit_1797796212087.jpg',
    alt: 'Illustrated storybook map of Sunbeam Summit showing Cloudberry Foothills, Echo Canyon Arch, Starlight Observatory, Royal Nectar Terrace, and Crown of the Meadow Summit',
    trailPathD: 'M 165 420 C 265 415, 340 405, 415 375 S 420 250, 465 200 S 665 295, 765 265 S 760 140, 745 96',
    landmarks: [
      {
        chapterNumber: 1,
        pinX: 16,
        pinY: 75,
        bannerPosition: '16% 74%',
        stagePositions: ['10% 76%', '15% 68%', '21% 78%', '26% 64%', '30% 72%'],
      },
      {
        chapterNumber: 2,
        pinX: 41,
        pinY: 67,
        bannerPosition: '41% 68%',
        stagePositions: ['34% 72%', '39% 64%', '44% 74%', '49% 62%', '54% 70%'],
      },
      {
        chapterNumber: 3,
        pinX: 46,
        pinY: 35,
        bannerPosition: '47% 34%',
        stagePositions: ['38% 36%', '43% 32%', '48% 34%', '53% 40%', '57% 34%'],
      },
      {
        chapterNumber: 4,
        pinX: 77,
        pinY: 47,
        bannerPosition: '77% 48%',
        stagePositions: ['66% 52%', '72% 46%', '78% 48%', '84% 46%', '88% 52%'],
      },
      {
        chapterNumber: 5,
        pinX: 74,
        pinY: 17,
        bannerPosition: '74% 18%',
        stagePositions: ['64% 26%', '69% 22%', '74% 16%', '79% 20%', '75% 14%'],
      },
    ],
  },
};

export function getStageMapCrop(
  tier: BeeTier,
  chapterNumber: number,
  stageInChapter: number
): { imagePath: string; objectPosition: string; alt: string } {
  const art = EXPEDITION_MAP_ART[tier];
  const chIdx = Math.max(0, Math.min(4, chapterNumber - 1));
  const stIdx = Math.max(0, Math.min(4, stageInChapter - 1));
  return {
    imagePath: art.imagePath,
    objectPosition: art.landmarks[chIdx].stagePositions[stIdx],
    alt: art.alt,
  };
}
