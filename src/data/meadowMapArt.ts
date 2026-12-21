import type { BeeTier } from '../types';

// Expedition overview panoramas
import mapCloverValley from '../assets/images/map_clover_valley_1797796208300.jpg';
import mapHoneybrookRidge from '../assets/images/map_honeybrook_ridge_1797796211136.jpg';
import mapSunbeamSummit from '../assets/images/map_sunbeam_summit_1797796212087.jpg';

// Dedicated scenic chapter & stage landmark illustrations
import stageDewdropBridge from '../assets/images/stage_dewdrop_bridge_1797808505306.jpg';
import stageSunflowerWindmill from '../assets/images/stage_sunflower_windmill_1797808503908.jpg';
import stageAppleOrchardGazebo from '../assets/images/stage_apple_orchard_gazebo_1797808506839.jpg';
import stageFireflyLanternGlade from '../assets/images/stage_firefly_lantern_glade_1797808507967.jpg';
import stageAmberWaterfall from '../assets/images/stage_amber_waterfall_1797808507235.jpg';
import stageStarlightObservatory from '../assets/images/stage_starlight_observatory_1797808508585.jpg';

// Storybook meadow environments, halls, libraries, and game stages
import meadowHeroBackdrop from '../assets/images/meadow_hero_backdrop_1797311374113.jpg';
import meadowGrandVista from '../assets/images/github_hero_banner_1797624535434.jpg';
import gameVoiceBee from '../assets/images/game_voice_bee_1797799286105.jpg';
import gameLetterScramble from '../assets/images/game_letter_scramble_1797799286786.jpg';
import gameFlashcards from '../assets/images/game_flashcards_1797799288185.jpg';
import gamePatternBuilder from '../assets/images/game_pattern_builder_1797799287321.jpg';
import gameMockBeeStage from '../assets/images/game_mock_bee_stage_1797799287703.jpg';
import gameFamilyBeeNight from '../assets/images/game_family_bee_night_1797799288179.jpg';
import rewardsVaultBanner from '../assets/images/rewards_vault_banner_1797802871625.jpg';
import rewardsFamilyMoments from '../assets/images/rewards_family_moments_1797802872271.jpg';
import rewardsBadgesHall from '../assets/images/rewards_badges_hall_1797802872336.jpg';
import wordbankLibraryBanner from '../assets/images/wordbank_library_banner_1797802873721.jpg';

// Bee medallions, mascot & storybook meadow companion scenes
import badgeOneBeeSprout from '../assets/images/badge_one_bee_sprout_1797311376702.jpg';
import badgeTwoBeeBlossom from '../assets/images/badge_two_bee_blossom_1797311374043.jpg';
import badgeThreeBeeCrown from '../assets/images/badge_three_bee_crown_1797311374541.jpg';
import mascotBarnabyBee from '../assets/images/mascot_barnaby_bee_1797311374723.jpg';
import stickerSunnyMeadowHive from '../assets/images/sticker_sunny_meadow_hive_1797622744501.jpg';
import stickerCloverBunny from '../assets/images/sticker_clover_bunny_1797622740889.jpg';
import stickerSunnyChick from '../assets/images/sticker_sunny_chick_1797622741096.jpg';
import stickerPippinFox from '../assets/images/sticker_pippin_fox_1797622742151.jpg';
import stickerBluebellOwl from '../assets/images/sticker_bluebell_owl_1797622743774.jpg';
import stickerDaisyLamb from '../assets/images/sticker_daisy_lamb_1797622744709.jpg';
import stickerWinterZinnia from '../assets/images/sticker_xmas_zinnia_santa_1797796212296.jpg';
import stickerWinterPippin from '../assets/images/sticker_xmas_pippin_reindeer_1797796213688.jpg';
import stickerWinterSnowyHive from '../assets/images/sticker_xmas_snowy_hive_1797796214090.jpg';

export interface StageThumbnailArt {
  imagePath: string;
  objectPosition: string;
  alt: string;
}

export interface ChapterMapLandmark {
  chapterNumber: 1 | 2 | 3 | 4 | 5;
  /** Pin X/Y percentage on the full 16:9 illustrated expedition panorama. */
  pinX: number;
  pinY: number;
  /** Dedicated chapter banner illustration & focal position. */
  bannerImagePath: string;
  bannerPosition: string;
  /** 5 completely unique thumbnail scenes (stages 1..5) for this chapter. */
  stageThumbnails: [
    StageThumbnailArt,
    StageThumbnailArt,
    StageThumbnailArt,
    StageThumbnailArt,
    StageThumbnailArt,
  ];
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

/**
 * Every 25-stage Bee expedition assigns 25 completely distinct storybook illustrations
 * (zero duplicate stage images anywhere within a chapter or across an entire Bee's 25 stages).
 */
export const EXPEDITION_MAP_ART: Record<BeeTier, ExpeditionMapArt> = {
  one_bee: {
    imagePath: mapCloverValley,
    alt: 'Illustrated storybook map of Clover Valley showing Dewdrop Meadow, Sunflower Lane, Apple Blossom Orchard, Pebble Brook, and Golden Marigold Pavilion',
    trailPathD: 'M 140 370 C 210 340, 290 280, 380 245 S 520 205, 610 225 S 690 365, 745 385 S 845 275, 880 210',
    landmarks: [
      {
        chapterNumber: 1,
        pinX: 14,
        pinY: 66,
        bannerImagePath: meadowHeroBackdrop,
        bannerPosition: '50% 58%',
        stageThumbnails: [
          { imagePath: meadowHeroBackdrop, objectPosition: '50% 55%', alt: 'Morning Dewdrop Path across sunlit green meadow hills' },
          { imagePath: stickerDaisyLamb, objectPosition: '50% 42%', alt: 'Dandelion Breeze meadow with gentle daisy lamb' },
          { imagePath: stickerCloverBunny, objectPosition: '50% 42%', alt: 'Clover Stepping Stones guarded by a smiling meadow bunny' },
          { imagePath: stickerSunnyChick, objectPosition: '50% 45%', alt: 'Ladybug Garden Gate visited by a cheerful sunny chick' },
          { imagePath: badgeOneBeeSprout, objectPosition: '50% 50%', alt: 'Dewdrop Meadow Boss golden sprout crest' },
        ],
      },
      {
        chapterNumber: 2,
        pinX: 38,
        pinY: 44,
        bannerImagePath: stageSunflowerWindmill,
        bannerPosition: '50% 52%',
        stageThumbnails: [
          { imagePath: stageSunflowerWindmill, objectPosition: '50% 50%', alt: 'Golden Petal Walk winding through sunlit sunflowers to the hilltop windmill' },
          { imagePath: stickerSunnyMeadowHive, objectPosition: '50% 45%', alt: 'Honeybee Rest Stop beside the cozy golden hive' },
          { imagePath: stageDewdropBridge, objectPosition: '50% 52%', alt: 'Buttercup Footbridge arching over a clear meadow brook' },
          { imagePath: mascotBarnabyBee, objectPosition: '50% 45%', alt: 'Sunbeam Windmill welcome with Barnaby Bee' },
          { imagePath: gameVoiceBee, objectPosition: '50% 48%', alt: 'Sunflower Lane Boss open-air speaking podium' },
        ],
      },
      {
        chapterNumber: 3,
        pinX: 61,
        pinY: 40,
        bannerImagePath: stageAppleOrchardGazebo,
        bannerPosition: '50% 50%',
        stageThumbnails: [
          { imagePath: stageAppleOrchardGazebo, objectPosition: '50% 50%', alt: 'Orchard Blossom Trail through pink and white apple trees' },
          { imagePath: gameLetterScramble, objectPosition: '50% 50%', alt: 'Cider Mill Crossing wooden letter tiles bench' },
          { imagePath: gamePatternBuilder, objectPosition: '50% 50%', alt: 'Twin-Leaf Canopy spelling pattern workshop' },
          { imagePath: rewardsFamilyMoments, objectPosition: '50% 48%', alt: 'Sweet Pear Gazebo sunny picnic clearing' },
          { imagePath: stickerPippinFox, objectPosition: '50% 42%', alt: 'Blossom Orchard Boss hosted by Pippin Fox' },
        ],
      },
      {
        chapterNumber: 4,
        pinX: 74,
        pinY: 69,
        bannerImagePath: stageAmberWaterfall,
        bannerPosition: '50% 52%',
        stageThumbnails: [
          { imagePath: stageAmberWaterfall, objectPosition: '50% 52%', alt: 'Pebble Creek Bend shimmering cascades and mossy stones' },
          { imagePath: stickerBluebellOwl, objectPosition: '50% 42%', alt: 'Quiet Willow Bank perched with Bluebell Owl' },
          { imagePath: gameFlashcards, objectPosition: '50% 50%', alt: 'Dragonfly Stepping Log outdoor study cards table' },
          { imagePath: wordbankLibraryBanner, objectPosition: '50% 48%', alt: 'Fern Hollow Clearing sunlit meadow reading nook' },
          { imagePath: stageFireflyLanternGlade, objectPosition: '50% 52%', alt: 'Clover Brook Boss glowing twilight lantern bridge' },
        ],
      },
      {
        chapterNumber: 5,
        pinX: 88,
        pinY: 37,
        bannerImagePath: mapCloverValley,
        bannerPosition: '84% 42%',
        stageThumbnails: [
          { imagePath: meadowGrandVista, objectPosition: '50% 50%', alt: 'Festival Ribbon Arch overlooking the grand meadow' },
          { imagePath: gameFamilyBeeNight, objectPosition: '50% 50%', alt: 'Lantern Meadow Walk glowing evening celebration' },
          { imagePath: rewardsBadgesHall, objectPosition: '50% 50%', alt: 'Marigold Pavilion hall of golden badges' },
          { imagePath: gameMockBeeStage, objectPosition: '50% 48%', alt: 'Jubilee Rehearsal Stage spotlight microphone' },
          { imagePath: rewardsVaultBanner, objectPosition: '50% 50%', alt: 'Clover Meadow Grand Boss treasure pavilion' },
        ],
      },
    ],
  },
  two_bee: {
    imagePath: mapHoneybrookRidge,
    alt: 'Illustrated storybook map of Honeybrook Ridge showing Willow Creek Crossing, Pinecone Switchback, Firefly Lantern Glade, Amber Cascade, and Golden Honeycomb Rotunda',
    trailPathD: 'M 190 400 C 260 360, 310 295, 370 270 S 475 185, 535 160 S 660 285, 750 325 S 835 205, 880 145',
    landmarks: [
      {
        chapterNumber: 1,
        pinX: 19,
        pinY: 71,
        bannerImagePath: stageDewdropBridge,
        bannerPosition: '50% 52%',
        stageThumbnails: [
          { imagePath: stageDewdropBridge, objectPosition: '50% 52%', alt: 'Willow Creek Footbridge spanning the clear stream' },
          { imagePath: stickerCloverBunny, objectPosition: '50% 42%', alt: 'Clover Bank Trail meadow crossing' },
          { imagePath: stageAppleOrchardGazebo, objectPosition: '50% 50%', alt: 'Blossom Creek Gazebo along the water' },
          { imagePath: gameLetterScramble, objectPosition: '50% 50%', alt: 'Timber Tile Bench at Willow Creek' },
          { imagePath: badgeTwoBeeBlossom, objectPosition: '50% 50%', alt: 'Willow Creek Boss golden blossom insignia' },
        ],
      },
      {
        chapterNumber: 2,
        pinX: 37,
        pinY: 48,
        bannerImagePath: stageSunflowerWindmill,
        bannerPosition: '50% 46%',
        stageThumbnails: [
          { imagePath: stickerPippinFox, objectPosition: '50% 42%', alt: 'Pinecone Switchback trail with Pippin Fox' },
          { imagePath: stageSunflowerWindmill, objectPosition: '50% 50%', alt: 'Windy Ridge Mill rising above sunny hills' },
          { imagePath: gamePatternBuilder, objectPosition: '50% 50%', alt: 'Prefix & Suffix Timber Workshop' },
          { imagePath: stickerWinterSnowyHive, objectPosition: '50% 48%', alt: 'Pinecone Pass cozy hillside timber hive' },
          { imagePath: stickerBluebellOwl, objectPosition: '50% 42%', alt: 'Pinecone Switchback Boss watched by Bluebell Owl' },
        ],
      },
      {
        chapterNumber: 3,
        pinX: 54,
        pinY: 28,
        bannerImagePath: stageFireflyLanternGlade,
        bannerPosition: '50% 50%',
        stageThumbnails: [
          { imagePath: stageFireflyLanternGlade, objectPosition: '50% 50%', alt: 'Firefly Lantern Glade glowing twilight trail' },
          { imagePath: gameFamilyBeeNight, objectPosition: '50% 50%', alt: 'Moonflower Clearing warm lantern gathering' },
          { imagePath: gameFlashcards, objectPosition: '50% 50%', alt: 'Soft C & G Lantern Study Desk' },
          { imagePath: stickerWinterPippin, objectPosition: '50% 44%', alt: 'Starry Pine Bend forest companion' },
          { imagePath: stageStarlightObservatory, objectPosition: '50% 50%', alt: 'Firefly Glade Boss glowing hilltop dome' },
        ],
      },
      {
        chapterNumber: 4,
        pinX: 75,
        pinY: 58,
        bannerImagePath: stageAmberWaterfall,
        bannerPosition: '50% 50%',
        stageThumbnails: [
          { imagePath: stageAmberWaterfall, objectPosition: '50% 52%', alt: 'Amber Cascade Trail golden limestone falls' },
          { imagePath: wordbankLibraryBanner, objectPosition: '50% 48%', alt: 'Classical Roots Library pavilion' },
          { imagePath: stickerDaisyLamb, objectPosition: '50% 42%', alt: 'Alpine Fern Meadow sunny glade' },
          { imagePath: gameVoiceBee, objectPosition: '50% 48%', alt: 'Echo Falls Pronouncer Stage' },
          { imagePath: mapHoneybrookRidge, objectPosition: '75% 58%', alt: 'Amber Cascade Boss overlooking Honeybrook Ridge' },
        ],
      },
      {
        chapterNumber: 5,
        pinX: 88,
        pinY: 26,
        bannerImagePath: rewardsBadgesHall,
        bannerPosition: '50% 50%',
        stageThumbnails: [
          { imagePath: stickerSunnyMeadowHive, objectPosition: '50% 45%', alt: 'Golden Hive Approach sunlit honeycomb arch' },
          { imagePath: rewardsFamilyMoments, objectPosition: '50% 48%', alt: 'Honeycomb Terrace celebration lawn' },
          { imagePath: rewardsBadgesHall, objectPosition: '50% 50%', alt: 'Rotunda of Two Bee Honors' },
          { imagePath: gameMockBeeStage, objectPosition: '50% 48%', alt: 'Championship Warm-up Stage' },
          { imagePath: rewardsVaultBanner, objectPosition: '50% 50%', alt: 'Golden Hive Grand Boss lantern treasure chamber' },
        ],
      },
    ],
  },
  three_bee: {
    imagePath: mapSunbeamSummit,
    alt: 'Illustrated storybook map of Sunbeam Summit showing Cloudberry Foothills, Echo Canyon Arch, Starlight Observatory, Royal Nectar Terrace, and Crown of the Meadow Summit',
    trailPathD: 'M 165 420 C 265 415, 340 405, 415 375 S 420 250, 465 200 S 665 295, 765 265 S 760 140, 745 96',
    landmarks: [
      {
        chapterNumber: 1,
        pinX: 16,
        pinY: 75,
        bannerImagePath: meadowGrandVista,
        bannerPosition: '50% 50%',
        stageThumbnails: [
          { imagePath: meadowGrandVista, objectPosition: '50% 50%', alt: 'Cloudberry Foothills alpine meadow rise' },
          { imagePath: stageDewdropBridge, objectPosition: '50% 52%', alt: 'Mountain Brook Crossing stone and timber footbridge' },
          { imagePath: stickerWinterSnowyHive, objectPosition: '50% 48%', alt: 'Frosty Cloudberry Lodge high-altitude hive' },
          { imagePath: stickerWinterPippin, objectPosition: '50% 44%', alt: 'Foothills Lookout trail guide' },
          { imagePath: stageAppleOrchardGazebo, objectPosition: '50% 50%', alt: 'Cloudberry Foothills Boss blossom summit gazebo' },
        ],
      },
      {
        chapterNumber: 2,
        pinX: 41,
        pinY: 67,
        bannerImagePath: stageAmberWaterfall,
        bannerPosition: '50% 48%',
        stageThumbnails: [
          { imagePath: stageAmberWaterfall, objectPosition: '50% 50%', alt: 'Echo Canyon Falls golden rock cascades' },
          { imagePath: gamePatternBuilder, objectPosition: '50% 50%', alt: 'Canyon Archway Pattern Forge' },
          { imagePath: gameLetterScramble, objectPosition: '50% 50%', alt: 'Quartz Stone Tile Switchback' },
          { imagePath: stageSunflowerWindmill, objectPosition: '50% 50%', alt: 'Sunlit Ridge Overlook golden valley view' },
          { imagePath: stickerBluebellOwl, objectPosition: '50% 42%', alt: 'Echo Canyon Boss sage owl perch' },
        ],
      },
      {
        chapterNumber: 3,
        pinX: 46,
        pinY: 35,
        bannerImagePath: stageStarlightObservatory,
        bannerPosition: '50% 50%',
        stageThumbnails: [
          { imagePath: stageStarlightObservatory, objectPosition: '50% 50%', alt: 'Starlight Observatory brass dome at twilight' },
          { imagePath: stageFireflyLanternGlade, objectPosition: '50% 50%', alt: 'Celestial Lantern Walk starry pine ascent' },
          { imagePath: wordbankLibraryBanner, objectPosition: '50% 48%', alt: 'Scholarly Roots Archive sunlit gallery' },
          { imagePath: gameFlashcards, objectPosition: '50% 50%', alt: 'Constellation Study Desk flashcard loft' },
          { imagePath: gameFamilyBeeNight, objectPosition: '50% 50%', alt: 'Starlight Observatory Boss midnight lantern dome' },
        ],
      },
      {
        chapterNumber: 4,
        pinX: 77,
        pinY: 47,
        bannerImagePath: wordbankLibraryBanner,
        bannerPosition: '50% 50%',
        stageThumbnails: [
          { imagePath: meadowHeroBackdrop, objectPosition: '50% 55%', alt: 'Royal Nectar Terrace sweeping golden promenade' },
          { imagePath: stickerWinterZinnia, objectPosition: '50% 44%', alt: 'International Loanword Pavilion festive host' },
          { imagePath: rewardsFamilyMoments, objectPosition: '50% 48%', alt: 'Grand Courtyard Garden sunlit banquet' },
          { imagePath: gameVoiceBee, objectPosition: '50% 48%', alt: 'Terrace Pronouncer Podium' },
          { imagePath: mascotBarnabyBee, objectPosition: '50% 45%', alt: 'Royal Nectar Boss Barnaby royal escort' },
        ],
      },
      {
        chapterNumber: 5,
        pinX: 74,
        pinY: 17,
        bannerImagePath: mapSunbeamSummit,
        bannerPosition: '74% 22%',
        stageThumbnails: [
          { imagePath: mapSunbeamSummit, objectPosition: '74% 20%', alt: 'Summit Cloud Steps ascending to the peak' },
          { imagePath: rewardsBadgesHall, objectPosition: '50% 50%', alt: 'Hall of Meadow Champions gallery' },
          { imagePath: gameMockBeeStage, objectPosition: '50% 48%', alt: 'Championship Finale Microphone Stage' },
          { imagePath: rewardsVaultBanner, objectPosition: '50% 50%', alt: 'Royal Vault of Laurels' },
          { imagePath: badgeThreeBeeCrown, objectPosition: '50% 50%', alt: 'Crown of the Meadow Grand Finale royal crown' },
        ],
      },
    ],
  },
};

export function getStageMapCrop(
  tier: BeeTier,
  chapterNumber: number,
  stageInChapter: number
): StageThumbnailArt {
  const art = EXPEDITION_MAP_ART[tier];
  const chIdx = Math.max(0, Math.min(4, chapterNumber - 1));
  const stIdx = Math.max(0, Math.min(4, stageInChapter - 1));
  return art.landmarks[chIdx].stageThumbnails[stIdx];
}
