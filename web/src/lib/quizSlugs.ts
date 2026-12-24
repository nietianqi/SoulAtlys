/** 全部测评的网址名字，构建时先把介绍页准备好。和后端 content/quizzes.json 的顺序一致，测试会核对 */
export const QUIZ_SLUGS = [
  "intimacy", "boundaries", "japan-rhythm", "others-opinions", "stress-sources", "parents-distance", "work-rhythm", "big-five", "career-interest",
  "emotion-habits", "attachment", "conflict-style", "procrastination", "culture-fit", "language-load", "belonging", "cross-culture",
] as const;
