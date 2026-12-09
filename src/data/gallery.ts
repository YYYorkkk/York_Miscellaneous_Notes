export type GalleryItem = {
  title: string;
  /** 图片路径：把照片放到 public/gallery/ 后填 "/gallery/文件名.jpg" */
  src: string;
  /** 可选：明信片背面图片路径，设置后可在灯箱中 3D 翻转查看背面 */
  backSrc?: string;
  location: string;
  date: string;
  camera?: string;
  description: string;
};

/**
 * 展厅作品清单
 * 使用方法：把你的照片放到 public/gallery/ 文件夹，然后在这里添加或替换条目即可。
 */
export const GALLERY_ITEMS: GalleryItem[] = [
  {
    title: "古观音禅寺 · 千年银杏",
    src: "/gallery/DSC01989.jpg",
    backSrc: "/gallery/postcard-back-b.jpg",
    location: "西安",
    date: "2026.11.06",
    camera: "Sony A7C II · 200mm · f/6.3 · 1/400s · ISO 100",
    description: "终南山古观音禅寺的千年银杏，满树金黄与古刹檐角相映。",
  },
  {
    title: "交大兴庆 · 金色梧桐节",
    src: "/gallery/DSC02225.jpg",
    backSrc: "/gallery/postcard-back-a.jpg",
    location: "西安",
    date: "2026.11.25",
    camera: "Sony A7C II · 28mm · f/5.0 · 1/125s · ISO 100",
    description: "西安交通大学兴庆校区秋日梧桐道，落叶铺满整条长街。",
  },
  {
    title: "兴庆宫 · 俯拍",
    src: "/gallery/DSC02317.jpg",
    backSrc: "/gallery/postcard-back-c.jpg",
    location: "西安",
    date: "2026.11.25",
    camera: "Sony A7C II · 200mm · f/5.6 · 1/200s · ISO 100",
    description: "高处俯瞰兴庆宫公园的秋日林木与湖面空间肌理。",
  },
  {
    title: "星海广场",
    src: "/gallery/DSC08736.JPG",
    location: "大连",
    date: "2026.06.25",
    camera: "Sony A7C II · 28mm · f/8.0 · 1/250s · ISO 100",
    description: "夏日的大连星海广场，海风与城市海岸线。",
  },
  {
    title: "福春 · 榕城记忆 01",
    src: "/gallery/DSC00366.jpg",
    backSrc: "/gallery/fuzhou-back-b.jpg",
    location: "福州",
    date: "2024.04.11",
    camera: "Sony A7 · 1/250s · ISO 250",
    description: "全福州只有三颗流苏树，衣锦坊的这颗是其中之一。",
  },
  {
    title: "福春 · 榕城记忆 02",
    src: "/gallery/DSC09142.jpg",
    backSrc: "/gallery/fuzhou-back-d.jpg",
    location: "福州",
    date: "2024.03.18",
    camera: "Sony A7 · 1/125s · ISO 100",
    description: "三月中旬的微风与花影。",
  },
  {
    title: "福春 · 榕城记忆 03",
    src: "/gallery/DSC09029.jpg",
    backSrc: "/gallery/fuzhou-back-a.jpg",
    location: "福州",
    date: "2024.03.16",
    camera: "Sony A7 · 1/250s · ISO 320",
    description: "福州游神,世子回到祠堂,热闹非凡。",
  },
  {
    title: "福春 · 榕城记忆 04",
    src: "/gallery/DSC08311.jpg",
    backSrc: "/gallery/fuzhou-back-c.jpg",
    location: "福州",
    date: "2024.03.08",
    camera: "Sony A7 · 1/250s · ISO 100",
    description: "早春时节,福州的绣球花,琴亭湖公园",
  },
];
