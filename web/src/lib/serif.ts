import { Noto_Serif_SC } from "next/font/google";

/** 标题用的衬线字体。中文字体切成两百来片，光是声明就有 67 KB，所以单独放一个文件，由 SerifFont 在首屏显示之后再取 */
export const serif = Noto_Serif_SC({ weight: ["600", "700"], subsets: ["latin"], display: "swap", preload: false });
