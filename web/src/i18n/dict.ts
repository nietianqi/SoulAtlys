import { createHash } from "node:crypto";
import type { Locale } from "./config";
import { ads } from "./ads";
import { afterPractice } from "./afterPractice";
import { aftertalk } from "./aftertalk";
import { answered } from "./answered";
import { assess } from "./assess";
import { authCopy } from "./auth";
import { care } from "./care";
import { caring } from "./caring";
import { choices } from "./choices";
import { companion } from "./companion";
import { discovery } from "./discovery";
import { growth } from "./growth";
import { help } from "./help";
import { japanCopy } from "./japan";
import { loveCopy } from "./love";
import { missing } from "./missing";
import { myGrowth } from "./myGrowth";
import { notes } from "./notes";
import { operations } from "./operations";
import { pairCopy } from "./pair";
import { passwordCopy } from "./password";
import { patterns } from "./patterns";
import { pause } from "./pause";
import { payment } from "./payment";
import { permits } from "./permits";
import { planCopy } from "./plan";
import { portrait } from "./portrait";
import { quizFlow } from "./quizFlow";
import { quizResult } from "./quizResult";
import { quizShare } from "./quizShare";
import { reading } from "./reading";
import { recapCopy } from "./recap";
import { reviewCopy } from "./review";
import { scenes } from "./scenes";
import { speed } from "./speed";
import { spreads } from "./spreads";
import { stars } from "./stars";
import { study } from "./study";
import { traitCopy } from "./traits";
import { trendCopy } from "./trend";
import { ui } from "./ui";
import { unlock } from "./unlock";
import { visits } from "./visits";

/**
 * 浏览器要用的文字，每种语言合成一个文件，整个网站只下载一次。只在服务端用。
 * 正式构建时，这里引入的文件在网页脚本里会换成空壳（scripts/text-loader.mjs），文字从这个文件里取，见 shelf.ts。
 * 新写的文字文件只要网页脚本会用到，就加到这里；要在一种语言的页面里显示另一种语言的文字，就不能放进来（例如 openers.ts）。
 */
export const dict = { ads, afterPractice, aftertalk, missing, answered, assess, authCopy, care, caring, choices, companion, discovery, growth, help, japanCopy, loveCopy, myGrowth, notes, operations, pairCopy, passwordCopy, patterns, pause, payment, permits, planCopy, portrait, quizFlow, quizResult, quizShare, reading, recapCopy, reviewCopy, scenes, speed, spreads, stars, study, traitCopy, trendCopy, ui, unlock, visits };

const files = new Map<Locale, { name: string; body: string }>();

/** 这种语言的文字文件。文件名带内容的指纹，内容变了名字就变，所以可以让浏览器一直存着 */
export function dictFile(locale: Locale): { name: string; body: string } {
  let file = files.get(locale);
  if (!file) {
    const texts = JSON.stringify(Object.fromEntries(Object.entries(dict).map(([name, all]) => [name, all[locale]])));
    const body = `(self.saTexts??={})[${JSON.stringify(locale)}]=${texts};self.dispatchEvent(new Event("sa-texts"))`;
    file = { name: `${locale}.${createHash("sha256").update(body).digest("hex").slice(0, 12)}.js`, body };
    files.set(locale, file);
  }
  return file;
}
