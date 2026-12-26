import type { PracticeText } from "../../lib/practice.ts";

export const practice: PracticeText = {
  hub: {
    name: "Self-help exercises",
    search: {
      title: "6 self-help exercises for anxiety, stress and sleep",
      description: "Pick one and follow along: breathing, 5-4-3-2-1 grounding, muscle relaxation, the cognitive shuffle, worry time and a thought record. A few minutes each, no sign-up needed.",
    },
    title: "When your mind won't settle, try one of these",
    lead: "Start with whatever sounds most like right now. Each takes a few minutes, you don't need an account, and it's fine to stop halfway.",
    note: "These exercises can help you through a rough moment. They don't replace a doctor or a counselor. If you've felt this way for more than two weeks, or it's affecting how you eat, sleep or work, please talk to a professional.",
  },
  labels: {
    round: "Round {n} of {total}",
    done: "That's it",
    doneLine: "However you feel now is fine. Go again if you like, or leave it here.",
    care: "When to stop, and when to get help",
    sources: "Sources",
    copy: "Copy",
    copied: "Copied",
    saveLogin: "Log in to save it to My notes. Copy it first, because it won't be here when you come back.",
  },
  pages: {
    "/practice/breathing": {
      name: "Breathing exercises",
      when: "Your heart is racing or you're tense",
      search: {
        title: "Breathing timer for slow, box and 4-7-8 breathing",
        description: "Follow the circle for 1, 2 or 5 minutes of slow breathing, or try timed rounds of box or 4-7-8 breathing. Pause at any time. Includes steps for belly breathing and when to stop.",
      },
      title: "Breathing exercises: follow the circle",
      lead: "Breathe in as the circle grows and out as it shrinks. If you're new to this, start with slow breathing. There's nothing to hold.",
      how: {
        heading: "Without the screen: belly breathing",
        list: [
          "Sit or lie down. Drop your shoulders and rest one hand on your belly.",
          "Breathe in slowly through your nose and let your belly rise first. Keep your chest fairly still.",
          "Breathe out slowly, a little longer than you breathed in.",
          "Count in your head. If you can't get to 4, count to 3. Comfort matters most.",
          "Start with two minutes. Go up to five if it feels good.",
        ],
      },
      parts: [
        ["Which one should I pick?", "If it's your first time, or your heart is pounding, go with slow breathing. Box breathing suits moments when you want to focus, like before an exam or a meeting. 4-7-8 has a seven-second hold, which feels long at first, so do it sitting or lying down before bed and stop at four rounds. There's no solid evidence that one beats the others. Use the one that feels comfortable."],
        ["Does it work?", "A 2023 paper pooled a number of randomized trials. People who did breathing exercises reported somewhat lower stress, but many of the studies had weaknesses. Think of it as a way to steady yourself, not as treatment."],
      ],
      care: "If you feel dizzy, tingly or tight in the chest, stop and breathe normally. If you have a heart or lung condition, are pregnant or faint easily, skip the two patterns with holds and ask a doctor first. Get medical help right away for chest pain, or if you're short of breath and it isn't easing.",
      faq: [
        ["How often should I do it?", "There's no set number. The NHS suggests at least five minutes at a time and says you'll get the most from it as a daily habit. On a busy day, two minutes is fine."],
        ["Is 4-7-8 breathing dangerous?", "For healthy people it's generally fine. The usual complaint is dizziness, mostly from holding too long or breathing in too hard. Shorten the counts and keep roughly the same ratio. If it still feels bad, switch to slow breathing."],
        ["Should I breathe out through my nose or my mouth?", "Either works. In through the nose and out through the mouth is the most common, and mouth only is fine if your nose is blocked."],
        ["What if it makes me more anxious?", "That happens to some people when they focus on their breath. Open your eyes and try 5-4-3-2-1 grounding instead."],
      ],
    },
    "/practice/grounding": {
      name: "5-4-3-2-1 grounding",
      when: "Panic is building, or things feel unreal",
      search: {
        title: "5-4-3-2-1 grounding technique: try it step by step",
        description: "For anxiety, panic or a memory you can't shake. Find 5 things you see, 4 you can touch, 3 you hear, 2 you smell and 1 you taste. Tap as you go. It takes two or three minutes.",
      },
      title: "5-4-3-2-1 grounding: come back to the room",
      lead: "Look, touch, listen, smell and taste, in that order. Each time you find something around you, tap the button.",
      how: {
        heading: "Without the screen",
        list: [
          "Put both feet on the floor and let out one slow breath.",
          "Name five things you can see. Say them out loud if you can.",
          "Then four things you can touch, three you can hear, two you can smell and one you can taste.",
          "If you lose count, that's fine. Even just looking and touching helps.",
        ],
      },
      parts: [
        ["Why is it called grounding?", "When you're very anxious, your mind runs to the past or to the worst that could happen. Seeing, hearing and touching all happen now, so following them helps bring your attention back. The World Health Organization's stress guide also has exercises for returning your attention to what's around you. The 5-4-3-2-1 count itself is widely shared, but few studies have looked at it on its own."],
        ["When can I use it?", "When your heart is racing, when you can't stop crying, when a bad memory comes back, or when you or the world around you doesn't feel real. You can do it on a train or in class and nobody will notice."],
      ],
      care: "It can carry you through the moment, but it isn't treatment. See a doctor if panic keeps coming back or things often feel unreal. If you want to hurt yourself, leave the exercise for later and reach someone right now.",
      faq: [
        ["Do I have to follow the order?", "No. Skip any step that doesn't work where you are."],
        ["How long does it take?", "Two or three minutes. If you're still anxious, go around again or switch to slow breathing."],
        ["Does it help with a panic attack?", "It can keep you company until it passes. A panic attack usually peaks within minutes and then fades. If it's your first, or you also have chest pain or faint, see a doctor to rule out a physical cause."],
      ],
    },
    "/practice/muscle-relaxation": {
      name: "Muscle relaxation",
      when: "Your body is tight or your shoulders ache",
      search: {
        title: "Progressive muscle relaxation: script with a timer",
        description: "Tense each muscle group for 5 seconds, then let go for 15. Seven areas from hands to feet, in under three minutes. Includes a written script, what to do about cramps and who should ask a doctor first.",
      },
      title: "Progressive muscle relaxation: tense, then let go",
      lead: "Tense each area for 5 seconds, then let go for 15. There are seven, from your hands to your feet, and it takes under three minutes. Sit or lie down.",
      how: {
        heading: "How to make it comfortable",
        list: [
          "About 70 percent of your strength is plenty. It shouldn't hurt.",
          "Keep breathing while you tense. Don't hold your breath.",
          "Let go all at once, then do nothing and notice the difference.",
          "Don't jump up when you finish. Wiggle your fingers and toes, then get up slowly.",
        ],
      },
      parts: [
        ["Why tense first?", "When you've been tense for a long time, you stop noticing it. Tightening and then letting go makes the difference easier to feel, so it's easier to find your way back to relaxed."],
        ["When should I do it?", "Before bed, after a long stretch of sitting, or when you catch yourself clenching your jaw or hunching your shoulders. Relaxation exercises may help with stress and anxiety. For long-term insomnia they aren't enough on their own, and doctors usually recommend cognitive behavioral therapy for insomnia first."],
      ],
      care: "Skip any area that's injured or recently operated on. If you have epilepsy, a heart condition or high blood pressure, ask a doctor first. A few people feel more anxious or have upsetting memories come up during relaxation. If that happens, open your eyes and stop there.",
      faq: [
        ["Is it OK if I fall asleep partway through?", "Yes. If it's bedtime, that's a good result."],
        ["What if I get a cramp in my foot?", "Stop, pull your toes toward you and wait for it to ease. Next time use less effort there, or skip it."],
        ["What if I don't feel anything?", "That's common the first few times. Do just your shoulders and hands, slowly, for a few days and see."],
      ],
    },
    "/practice/cognitive-shuffle": {
      name: "Cognitive shuffle",
      when: "You're in bed and your mind won't stop",
      search: {
        title: "Cognitive shuffle for sleep: try it with random words",
        description: "Can't switch your brain off at night? The screen dims and shows an unrelated word every 8 seconds. Picture it, then let it go. Includes the phone-free method and what the research does and doesn't show.",
      },
      title: "Cognitive shuffle: random words to quiet a busy mind",
      lead: "Press start and the screen goes dark, with a new word every 8 seconds. Picture each one, then let it go when it changes.",
      how: {
        heading: "How to do it without your phone",
        list: [
          "Lie down and pick an ordinary word, like “blanket.”",
          "Take the first letter, B, and picture things that start with it: ball, bridge, banana. Give each one a few seconds.",
          "When you run out, move on to L: ladder, lemon, lamp.",
          "Don't build a story. The pictures don't need to connect.",
          "If you forget where you were, you're drifting off. No need to go back.",
        ],
      },
      parts: [
        ["Why might it help?", "Just before sleep, thoughts naturally break into odd little pieces. The cognitive shuffle, created by Canadian researcher Luc Beaudoin, has you picture unrelated things on purpose. It gives your mind something to do and leaves less room for worries."],
        ["How good is the evidence?", "Still thin. In a 2016 study of 154 university students, people who did it felt less wound up at bedtime, about as much as those who wrote their worries down earlier in the evening. The study had no group that did nothing, so there was no baseline to compare with. It was run by the inventor's own team, and he also has an app based on the method. Treat it as something worth trying."],
      ],
      care: "If you sleep badly several nights a week, it's gone on for weeks and it affects your days, see a doctor. There is a form of cognitive behavioral therapy made for long-term insomnia, with better evidence than relaxation alone.",
      faq: [
        ["What if it wakes me up more?", "You may be trying to find “good” words. Take whatever comes, and slow down. If you're still awake after about twenty minutes, get out of bed and come back when you're sleepy."],
        ["Can I choose my own words?", "Yes. Pick things you can see and touch that carry no feeling. Avoid work, people's names and anything upsetting."],
        ["Won't looking at my phone keep me up?", "It might. Use this page to learn the method, then do it with your eyes closed."],
      ],
    },
    "/practice/worry-time": {
      name: "Worry time",
      when: "One worry keeps leading to the next",
      search: {
        title: "Worry time and the worry tree: sort your worries here",
        description: "Write your worries down one by one. If you can act on it, note the next step. If you can't, leave it for a set worry time. Fill it in on this page, and see how to fit it into your day.",
      },
      title: "Worry time: write it down, then sort it",
      lead: "One worry at a time. If there's something you can do, write the next step. If there isn't, leave it for a set time.",
      how: {
        heading: "How to fit it into your day",
        list: [
          "Set aside 10 to 15 minutes at the same time each day, such as after dinner.",
          "When a worry turns up earlier, jot down a word and tell yourself, “I'll think about that tonight.”",
          "When it's time, go through the list one by one. Choose a next step where you can, and leave the rest.",
          "Stop when the time is up and do something else.",
        ],
      },
      parts: [
        ["How do I tell which ones I can act on?", "Ask two questions. Is this happening now, or is it a “what if”? Is there one specific thing I can do about it today or this week? If both answers are yes, write the next step. Leave the others for now. This way of sorting is known as the worry tree."],
        ["Why not just stop thinking about it?", "The harder you push a thought away, the more it tends to come back. “I'll think about it at seven” is easier to keep than “don't think about it.”"],
      ],
      care: "See a doctor if you've worried almost every day for months, can't stop it, and it's getting in the way of sleep or work. There is treatment that helps.",
      faq: [
        ["What if I can't remember what I was worried about?", "Then finish early. Many worries fade once you set them aside."],
        ["What if the thing I'm worried about really happens?", "Then it's no longer a “what if.” Move it to the ones you can act on and write the smallest first step. If you need help, write down who you'll ask."],
        ["Is right before bed a good time?", "The NHS suggests a short period before bed to write things down. Some people sleep better afterwards, while others get more alert. If that's you, move it to after dinner."],
      ],
    },
    "/practice/thought-record": {
      name: "Thought record",
      when: "The same thought keeps getting worse",
      search: {
        title: "CBT thought record worksheet with step-by-step examples",
        description: "Try a seven-column CBT thought record online. See how to separate facts from guesses after an unanswered message or a tough interview. Fill in and copy your own worksheet without signing up.",
      },
      title: "Thought record: look at it another way in 7 steps",
      lead: "A common exercise in cognitive behavioral therapy (CBT). Think of one specific situation and go box by box. Leave any of them blank.",
      how: {
        heading: "Tips for filling it in",
        list: [
          "One situation at a time. The more specific, the easier it gets.",
          "In box 3, write the thought exactly as it came to you.",
          "Box 6 isn't about forcing a positive spin. “This one went badly, but the last one went fine” is enough.",
          "You may not feel better right away. Read it again tomorrow.",
        ],
      },
      parts: [
        ["A finished example", "What happened: I got a number wrong in Wednesday's meeting. Feelings: my face went hot and I was embarrassed. Thought: everyone thinks I'm bad at my job. Facts for it: someone corrected me on the spot. Facts against it: a colleague asked for my advice afterwards, and last month's report was approved. A balanced view: I got one number wrong and corrected it. That doesn't make me bad at my job. Now: still a little embarrassed, but it stings less."],
        ["Why write both sides?", "If you only list the facts for a thought, it feels truer and truer. If you only list the facts against it, it feels like you're fooling yourself. Put both down, then write one sentence you actually believe."],
      ],
      care: "If writing makes you feel worse, stop and try the grounding exercise. It's better to have a professional with you when you look back at something that hurt you badly. See a doctor if you've felt low for more than two weeks and it affects how you eat or sleep.",
      faq: [
        ["How often should I do it?", "Not every day. When something sticks with you, write about that one thing."],
        ["What if I can't find any facts against the thought?", "How will I see this in a year? What would I say to a friend in the same spot? If nothing comes, leave it blank for now."],
        ["Can anyone else see what I write?", "No. Until you save it, it exists only on this page and is gone when you leave. If you log in, you can save it to My notes, which only you can see."],
        ["Can I show it to my therapist?", "Yes. Tap Copy to send it to yourself or bring it to a session."],
      ],
    },
  },
  breath: {
    duration: "Duration", minute: "{n} min",
    patterns: [["Slow", "In 4, out 6"], ["Box", "4 each, with holds"], ["4-7-8", "In 4, hold 7, out 8"]],
    phases: ["Breathe in", "Hold", "Breathe out", "Hold"],
  },
  ground: {
    found: "Found one",
    skip: "Skip this step",
    steps: [
      ["5 things you can see", "A cup, a window frame, a shadow on the wall. Anything counts"],
      ["4 things you can touch", "Your sleeve, the table, the floor under your feet"],
      ["3 things you can hear", "Traffic far away, a fan, your own breath"],
      ["2 things you can smell", "If there's nothing, try your sleeve or your hands"],
      ["1 thing you can taste", "Take a sip of water, or notice the taste in your mouth"],
    ],
  },
  muscle: {
    tense: "Tense",
    relax: "Let go",
    relaxLine: "Let go, and notice how heavy it feels",
    steps: [
      ["Hands and forearms", "Make two fists"],
      ["Upper arms", "Bend your elbows and tighten your arms"],
      ["Shoulders", "Lift them toward your ears"],
      ["Face", "Shut your eyes tight and wrinkle your nose"],
      ["Belly", "Pull your belly in and keep breathing"],
      ["Thighs", "Straighten your legs and tighten your thighs"],
      ["Feet", "Pull your toes up toward you"],
    ],
  },
  shuffle: {
    hint: "You don't have to remember the words or connect them.",
    stop: "Stop",
    words: [
      "lantern", "strawberry", "umbrella", "footbridge", "kettle", "snail", "sweater", "windmill", "bread", "sailboat", "pine cone", "key", "watermelon", "lamp", "butterfly", "beach",
      "pencil", "cotton candy", "duck", "staircase", "lemon", "mailbox", "carpet", "bamboo", "button", "cloud", "teacup", "seashell", "slide", "pillow", "carrot", "bicycle",
      "feather", "basket", "snowman", "alarm clock", "lily pad", "mittens", "flowerpot", "balloon", "pumpkin", "fishbowl", "backpack", "pancake", "pebble", "kite", "corn", "curtain",
    ],
  },
  thought: {
    examples: [
      { title: "Example · A friend hasn’t replied", answers: [
        "Last night I asked a friend about dinner this weekend. No reply by noon.",
        "Hurt. I kept checking my phone.",
        "She doesn’t want to see me anymore.",
        "She used to reply the same evening.",
        "She invited me out last week and mentioned she was working nights this week.",
        "It’s taking longer than usual. I don’t know why yet. I can check in later.",
        "I’m still wondering, but I can have lunch first.",
      ] },
      { title: "Example · Going blank in an interview", answers: [
        "I paused for several seconds when asked about a project.",
        "Nervous, with sweaty palms.",
        "I blew the whole interview.",
        "I couldn’t recall one figure.",
        "I explained the calculation. The interviewer asked two follow-up questions.",
        "I missed one number and explained the rest. I don’t know the outcome yet.",
        "Still uneasy, but ready to jot down what to review.",
      ] },
    ],
    fields: [
      ["What happened", "When, where, who. Only what you could see"],
      ["How I felt", "Sad, angry, scared. What did your body do?"],
      ["The thought that came up", "For example: I can't do anything right"],
      ["Facts that support it", "Only things that happened, not guesses"],
      ["Facts that don't fit", "Any exceptions? What would a friend say?"],
      ["A more balanced view", "Use both sides. One sentence you believe"],
      ["How I feel now", "Has anything shifted, even a little?"],
    ],
  },
  worry: {
    ask: "What are you worried about?",
    add: "Add",
    full: "Go through these 8 before you add more.",
    can: "I can do something",
    cannot: "Nothing I can do now",
    step: "What's the next step, and when?",
    later: "Leave it for worry time. You can put it down for now.",
    remove: "Remove",
    doList: "I can do something",
    laterList: "Leave for worry time",
  },
};
