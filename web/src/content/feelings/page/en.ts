import type { FeelingsPage } from "../../../lib/feelings.ts";

export const page: FeelingsPage = {
  name: "Feelings list",
  search: {
    title: "Feelings List: 90 Emotion Words and What They Mean",
    description: "Can't tell if you're sad, hurt or just tired? Pick from 90 emotion words in 9 groups, each with a plain example. Works like a feelings wheel, plus how to tell guilt from shame and worry from anxiety.",
  },
  title: "Feelings list: find a word for how you feel right now",
  lead: "Start with the closest group, then look inside for a more exact word. It doesn't have to be perfect. “That's about right” is enough.",
  tool: {
    ask: "Which group is closest to how you feel?",
    hint: "Open a group and pick up to {n} words. Tap a word again to undo it.",
    full: "That's the most you can pick. Undo one to choose another.",
    go: "Use these",
    now: "Right now I feel",
    none: "Nothing picked yet. Open a group above and choose the closest word.",
    why: "What happened that made you feel this way?",
    whyHint: "One line is fine, or leave it blank",
    heavy: "Feeling that things won't get better is very hard, and you don't have to carry it alone. Tell someone you trust first. If you're having thoughts of hurting yourself, please contact a help line right away.",
  },
  families: {
    LOW: { about: "Something may be missing, or didn't go the way you hoped.", next: "You don't have to cheer up yet. Write down what's missing, then do one small thing that takes under ten minutes." },
    ANXIOUS: { about: "There may be something ahead you can't be sure of.", next: "Put the worry into one sentence and see what you can do today. Save the rest for a set time." },
    ANGRY: { about: "Someone may have crossed a line, or something isn't fair.", next: "Step away for a few minutes and breathe out slowly. Decide what you want from them before you speak." },
    LONELY: { about: "You may want someone to be there, or to understand.", next: "Send one line to one person. You don't have to explain it all." },
    HURT: { about: "Something you needed may have gone unseen.", next: "Write down what you wished they had done. That line is often the thing you can say to them." },
    ASHAMED: { about: "You may be holding yourself to a measure you feel you missed.", next: "Think of what you'd say to a friend in the same spot, and write that to yourself." },
    TIRED: { about: "You may have held on too long, and need a rest.", next: "Cross out one thing that doesn't have to happen today. Then look at how you've been sleeping and eating." },
    CALM: { about: "It's safe right now, and you can slow down.", next: "Note what helped you settle, so you can use it on a harder day." },
    HAPPY: { about: "This matters to you.", next: "Write down what happened and who was there. You could tell them, too." },
  },
  how: {
    heading: "How to name a feeling when you don't know what you feel",
    list: [
      "Check your body. Tight shoulders, a heavy chest? Do you want to cry, leave, or lie down?",
      "Choose a big group. Is it low, anxious, angry, or worn out?",
      "Look for a closer word. “Angry” could be frustrated, or it could be resentful.",
      "Make it one line: “I feel … because …” It's easier to hear than “You always …”",
    ],
  },
  differ: {
    heading: "Feelings that are easy to mix up",
    pairs: [
      ["Guilt and shame", "Guilt says “I did something bad.” You can apologise or put it right. Shame says “I am bad.” That one needs someone you trust to talk to."],
      ["Worry and anxiety", "Worry is about something specific. Anxiety often has no clear name. If you can write it in one sentence, it's probably a worry, and you can look for a step."],
      ["Jealousy and envy", "Envy is wanting what someone else has. Jealousy is fearing you'll lose what's yours to someone else."],
      ["Lonely and alone", "Being alone can be a choice, and you may feel lighter after it. Lonely is wanting someone there when no one is."],
      ["Tired and unmotivated", "Tired gets better with sleep. If you've rested and still don't want to do even the things you like for two weeks or more, see a doctor."],
    ],
  },
  elsewhere: {
    heading: "Feelings other languages have a word for",
    lead: "Some feelings take a whole sentence in English. Other languages have one word ready.",
    words: [
      ["切ない", "Japanese · setsunai", "Missing someone, tenderness and sadness at once, with a tight chest."],
      ["もやもや", "Japanese · moyamoya", "A fog inside. Something's off, and you can't say what."],
      ["서운하다", "Korean · seounhada", "A small hurt from someone close. Not a big deal, but you'd hoped they would think of you."],
      ["답답하다", "Korean · dapdaphada", "Stuck and stifled, as when no one gets what you're saying."],
      ["委屈", "Chinese · wěiqu", "Blamed for what wasn't your fault, or working hard with nobody noticing."],
      ["心疼", "Chinese · xīnténg", "Your own heart aches because someone you love is having a hard time."],
    ],
  },
  parts: [
    ["Does naming a feeling really help?", "Sometimes. In one study, people looked at upsetting pictures, and those who named what they felt were less upset than those who only looked. Other experiments found that naming a feeling and then trying straight away to see it in a better light made it harder to calm down. So once you have the word, don't rush to change it. Let it be there for a while."],
    ["When nothing fits, or you feel nothing", "That's common, especially after something big or a long busy stretch. If no word fits, start with your body: “tight stomach,” “stinging eyes.” “Numb” is on the list too."],
  ],
  care: "If you've felt low or lost interest in things most of the time for two weeks or more, and it's affecting your sleep, eating, work or studies, talk to a doctor or counselor. If you're having thoughts of hurting yourself, contact a help line right away. This list helps you find words. It can't tell you whether you're ill.",
  faq: [
    ["What's the difference between emotions and feelings?", "In everyday talk, none. If you want to be exact, an emotion is the reaction in your body and mind, and a feeling is how you describe it once you notice. This list doesn't separate them."],
    ["How do you use a feelings wheel?", "The broad groups sit in the middle, and the words get more exact toward the edge. Pick one in the middle and move outward. This page works the same way: open a group, then choose a word."],
    ["Can I feel several things at once?", "Yes. You can be sad and relieved at the same time. Pick up to three here, then ask which one is heaviest."],
    ["Are some emotions bad?", "No. Anxiety tells you there's something to prepare for, and anger tells you a line was crossed. What to watch is how long it stays and what you do with it."],
    ["Can anyone see the words I pick?", "No. They stay on this page and are gone when you leave. They're saved only if you sign in and choose “Save to My notes,” and only you can see them."],
  ],
};
