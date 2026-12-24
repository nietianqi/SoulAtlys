/**
 * 暖心陪伴者基础培训的五个情景和合适的做法。和服务端 CompanionService.TRAINING 一致（i18n/community.test.ts 会核对），
 * 题目和说明的文字在 i18n/companion.ts。
 */
export const TRAINING = { LISTEN: "B", ADVICE: "C", DANGER: "A", CONTACT: "C", LIMIT: "B" } as const;
export type Scene = keyof typeof TRAINING;
export type Choice = "A" | "B" | "C";
export const SCENES = Object.keys(TRAINING) as Scene[];
export const CHOICES: Choice[] = ["A", "B", "C"];
