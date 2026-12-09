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
    title: "长安 · 几何秩序",
    src: "/gallery/placeholder-1.svg",
    location: "西安",
    date: "2026.10",
    camera: "示例展位 01",
    description: "将你的第一张摄影作品放入 public/gallery/ 并替换此处路径即可展出。",
  },
  {
    title: "黄浦 · 天际线",
    src: "/gallery/placeholder-2.svg",
    location: "上海",
    date: "2026.08",
    camera: "示例展位 02",
    description: "支持点击放大全屏预览（Lightbox）与拍摄参数标注。",
  },
  {
    title: "塞上 · 等高线",
    src: "/gallery/placeholder-3.svg",
    location: "银川",
    date: "2026.07",
    camera: "示例展位 03",
    description: "记录行旅光影、田野观察与城市空间切片。",
  },
];
