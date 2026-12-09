export type GalleryItem = {
  title: string;
  /** 图片路径：把照片放到 public/gallery/ 后填 "/gallery/文件名.jpg" */
  src: string;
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
    location: "西安",
    date: "2026.11.06",
    camera: "Sony A7C II · 28-200mm F2.8-5.6",
    description: "终南山古观音禅寺的千年银杏，满树金黄与古刹檐角相映。",
  },
  {
    title: "交大兴庆 · 金色梧桐节",
    src: "/gallery/DSC02225.jpg",
    location: "西安",
    date: "2026.11.25",
    camera: "Sony A7C II · 28-200mm F2.8-5.6",
    description: "西安交通大学兴庆校区秋日梧桐道，落叶铺满整条长街。",
  },
  {
    title: "兴庆宫 · 俯拍",
    src: "/gallery/DSC02317.jpg",
    location: "西安",
    date: "2026.11.25",
    camera: "Sony A7C II · 28-200mm F2.8-5.6",
    description: "高处俯瞰兴庆宫公园的秋日林木与湖面空间肌理。",
  },
];
