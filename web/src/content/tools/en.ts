import type { ToolGuides } from "../../lib/tools.ts";

export const guides: ToolGuides = {
  faq: "Common questions",
  more: "Read next",
  pages: {
    "/tarot/daily": {
      title: "How the daily tarot card works",
      lead: "Pick a theme, draw one card, read what it means, and take one question into your day. It takes a minute or two, it's free, and there's no sign-up.",
      parts: [
        ["How to draw", "Decide what you'd like to look at: love, people, work or yourself. You can also skip this. Then draw one card from the full deck of 78. Your theme doesn't change which card comes up, only the angle you read it from."],
        ["Upright and reversed", "The daily card always comes up upright, so it's easy to read even if you're new to tarot. To see what a card means reversed, open it in the Tarot guide. Every card page covers both."],
        ["How many cards a day", "One card a day, refreshed at midnight Tokyo time. Open the page again before then and you'll see the same card. The idea is to spend time with one card instead of redrawing until you like the answer."],
        ["When a scary-looking card shows up", "Death usually points to a chapter closing, and the Tower to an arrangement that needs rebuilding. Neither one announces bad news. Read the keywords first, then ask which part of today they fit."],
      ],
      faq: [
        ["Do I need an account?", "No. If you do sign in, you can keep each day's card in your own calendar and look back later."],
        ["Can I ask about something specific?", "The daily card is best for how today feels. For a specific situation, use “Ask a question”: one card per situation, and it doesn't use up your daily card."],
        ["Is it accurate?", "The card is random, so it can't predict what will happen. What it can do is point you at something you hadn't noticed."],
        ["Can it tell me what someone else is thinking?", "No. A card can help you sort out your own feelings. To know someone else's, you'd have to ask them."],
      ],
    },
    "/lot": {
      title: "How to read your omikuji slip",
      lead: "Draw one slip a day. Read the verse first, then its notes on wishes, people, work and love. It's free and there's no sign-up.",
      parts: [
        ["Where the slips come from", "Omikuji are the paper fortunes people draw at shrines and temples in Japan. The 48 slips here are our own. The first 24 are named after the 24 solar terms of the traditional East Asian calendar, and the rest after its 72 micro-seasons, one for each term. That's why you'll meet spring thunder, peach blossom and first ice."],
        ["How to read one", "Start with the verse and notice which image makes you pause. Then read the plain explanation, and last the line you care about most. Each slip ends with one small step for today. Doing that step is enough."],
        ["Omikuji or love slip", "Both use the same slip for the day. Omikuji covers wishes, people, work and study, going out and lost items. Love slip asks where things stand for you now, then gives you a question and a small step."],
      ],
      list: ["All 48 slips by name", "One full slip as an example, then the full list."],
      faq: [
        ["Are there lucky and unlucky slips?", "No. These slips aren't ranked. Each one is a reminder, so there's no slip to worry about."],
        ["How often can I draw?", "Once a day, refreshed at midnight Tokyo time. You'll see the same slip until then, and there are no paid redraws."],
        ["Is this from a real shrine or temple?", "No. It's an original online version for fun and reflection, and it doesn't represent any shrine or temple."],
      ],
    },
    "/numerology": {
      title: "How to calculate your life path number",
      lead: "Add up every digit of your birth date, and keep adding until one digit is left. That's your life path number. If you reach 11, 22 or 33 on the way, stop there. Those three are read on their own.",
      parts: [
        ["Two worked examples", "Born on August 14, 1992: {a}, so the life path number is 7. Born on January 3, 1978: {b}. It stops at 11 and isn't reduced to 2."],
        ["Why 11, 22 and 33 stay as they are", "They're called master numbers, and by tradition they aren't reduced. They're often read as a stronger 2, 4 and 6: more sensitive, or drawn to something bigger."],
        ["How to use the result", "Treat it as a mirror. Which lines sound like you, and which don't? There's no scientific evidence that a birth date shapes personality, so please don't use it to choose people, jobs or anything important."],
      ],
      list: ["Life path numbers 1 to 9, 11, 22 and 33", "Find your own first, then look up the people close to you."],
      faq: [
        ["Is it safe to enter my birthday?", "The calculation runs on your device, and we only receive the final number. Your birthday is saved only if you sign in and tick “Remember my birthday”, and you can delete it at any time."],
        ["Why did another site give me a different number?", "There's more than one method. Some reduce the year, month and day separately before adding them, which can change the result around master numbers. Here, all the digits are added at once."],
        ["Can my life path number change?", "No. It only uses your date of birth. Your name, birth time and birthplace make no difference."],
      ],
    },
    "/match": {
      title: "How to read a zodiac match",
      lead: "Choose two signs to see where your pace fits and where you may get stuck. There's no score, and no pair is called a bad match.",
      parts: [
        ["It looks at two things", "The first is the element (fire, earth, air or water): what each of you cares about. The second is the mode (cardinal, fixed or mutable): how each of you gets things done. Put the two sides together and you get a picture of how you get along."],
        ["The 12 signs by element", "Fire: Aries, Leo, Sagittarius. Earth: Taurus, Virgo, Capricorn. Air: Gemini, Libra, Aquarius. Water: Cancer, Scorpio, Pisces."],
        ["What you'll get", "Your shared rhythm, what you bring each other, where you may get stuck, something to try, and one line you could say out loud. Partner, friend, coworker or family: the reading stays the same and only the suggested quiz changes."],
      ],
      list: ["The ten element pairs", "Order doesn't matter. Fire and earth is the same pair as earth and fire."],
      faq: [
        ["What if I don't know their sign?", "If you know the month and day they were born, you can look it up on the 12 signs page. You don't need the year."],
        ["Which signs are most compatible?", "We don't rank them. Within the same pairing, some people get on well and some don't. It's more useful to know where the two of you tend to misread each other."],
        ["What if a birthday falls between two signs?", "The moment the Sun changes sign shifts by a few hours from year to year. For someone born on that day, you need the time and place of birth to be sure."],
      ],
    },
    "/chart": {
      title: "How to find your rising, moon and Venus signs",
      lead: "Enter your birth date, local birth time and birthplace, then tap “Calculate chart” to see your rising sign and all ten planets with their signs and houses. It's free, there's no sign-up, and the maths runs on your device, so your birth data isn't uploaded.",
      parts: [
        ["What is a rising sign?", "It's the sign that was coming up over the eastern horizon at the moment you were born. It changes about every two hours, so you need your birthplace and your birth time, to within a few minutes if you can."],
        ["Start with your big three", "Your sun sign is about who you want to be, your moon sign about feelings and safety, and your rising sign about the first impression you give. Next, look at Venus for what you love and how you show it, and Mars for how you act and how you get angry."],
        ["If you don't know your birth time", "Use 12:00 noon. Your sun, Venus and Mars signs will usually still be right. The moon moves more than ten degrees a day, so it could be off by one sign. Skip the rising sign, the midheaven and the houses."],
        ["How to read a synastry chart", "Tick “Compare two charts” and enter both people. You'll get a list of the major aspects between the two. Start with the sun, moon and Venus. Conjunctions, trines and sextiles tend to be where things feel easy. Squares and oppositions are where you may need more words. They don't mean you're a bad match. Ask before you enter someone else's birth data."],
        ["How accurate are the positions?", "We compared our planet positions with NASA Jet Propulsion Laboratory's ephemeris: ten bodies at four different times, all within one arcminute. The rising sign and midheaven were checked separately against the local horizon and meridian."],
      ],
      faq: [
        ["Why are my houses different from another site's?", "We use equal houses: 30 degrees each, starting from your rising degree. Many sites use Placidus, where houses vary in size. The signs and degrees should match. Only the way the houses are divided is different."],
        ["What if my city isn't listed?", "Choose “Custom” and enter the latitude, longitude and time zone, or pick the nearest city in the same time zone. One degree of longitude shifts your rising degree by about one degree."],
        ["Do I need to adjust for daylight saving time?", "No. Enter the time the clock showed when you were born. Past daylight saving changes for each place are handled for you."],
        ["Is astrology accurate?", "Where the planets were is astronomy. There's no solid scientific evidence that those positions tell you about personality or the future. Treat the chart as a set of questions about yourself."],
      ],
    },
    "/wheel": {
      title: "What should I eat? Let the wheel decide",
      lead: "Tap “What to eat” to fill in six options, then spin once to pick one. You can also type 2 to 6 of your own. It's made for small things: where to go, which task to do first, whether to go out at all.",
      parts: [
        ["Spin it", "Choose a ready-made set or type your own, up to 12 characters each, and spin. You can edit the ready-made ones and remove anything you don't like. When it stops, notice your first reaction. Relieved, or a little let down?"],
        ["Yes or no wheel", "Stuck between going and not going? Tap “Yes or no”. The third option is “Later”. It won't make the decision for you, but it helps you notice which answer you were hoping for."],
        ["Not liking the result is an answer too", "If your heart sinks when the wheel stops, you were already leaning toward another option. No need to spin again. Go with the one you wanted."],
        ["What not to leave to a wheel", "Relationships, work, money and health: the cost of getting these wrong isn't equal. Write down what each option gives you and what it costs, then talk it over with someone you trust."],
      ],
      faq: [
        ["Does every option have the same chance?", "Yes. Each spin uses your browser's secure random numbers and has nothing to do with the last result."],
        ["Can anyone see what I type?", "Your options stay on this page, aren't uploaded, and disappear when you leave. A result is saved only if you choose to write it in your notes."],
        ["Is there a limit on spins?", "No. But if you want a third spin on the same question, you probably already know what you want."],
      ],
    },
    "/astro-dice": {
      title: "How to read astrology dice",
      lead: "There are three 12-sided dice. The planet or node says what, the sign says how, and the house says where in your life. Read them in that order, as one sentence.",
      parts: [
        ["An example", "Say you roll Mercury, Taurus and the 7th house. Mercury is communication, Taurus is slowing down, and the 7th house is partnerships. Together: when you talk with your partner, take it slowly."],
        ["Good questions to ask", "“How could I handle this?” is easier to read than “Will it work out?” For example: How can I work with my colleague this week? Which of these two things should I do first?"],
        ["When it doesn't make sense", "Look at the planet first and ask how it relates to your situation. Then add the other two. If the three words still don't connect, come back to it tomorrow."],
      ],
      list: ["Astrology dice symbols and meanings", "All 36 faces. The house die shows the numbers 1 to 12."],
      faq: [
        ["Can I roll more than once?", "There's no limit. For any one situation, though, a single roll is clearer than ten."],
        ["Do I need to know astrology?", "No. After you roll, you'll see what each of the three faces means and get a question to think about."],
        ["What are ☊ and ☋?", "The North Node and South Node. They aren't planets. They're the two points where the Moon's path crosses the Sun's path in the sky. North points to something new worth practising, South to a habit you already know well."],
      ],
    },
    "/lenormand": {
      title: "How to read Lenormand cards",
      lead: "A Lenormand deck has 36 cards, and each one shows a single everyday thing: a ship, a letter, a key. You read a few together, like a short sentence.",
      parts: [
        ["How the draw works here", "You draw one pair a day. The first card is today's theme and the second is a hint. Use the first to see what it's about, and the second to see what you might do."],
        ["Putting two cards together", "Treat the first card as the subject and the second as its description. Letter plus Sun can be read as happy news. Ship plus Mountain can be read as a delay on the way, so leave some extra time."],
        ["How it differs from tarot", "Tarot has 78 cards and is often used for feelings and the stage of life you're in. Lenormand is more down to earth: news, trips, homes, agreements. The name comes from the French fortune-teller Marie Anne Lenormand, and the images from a German parlour game made around 1800."],
      ],
      list: ["All 36 Lenormand card meanings", "Open a card for its symbol and how to read it in love and in work."],
      faq: [
        ["How often can I draw?", "One pair a day, refreshed at midnight Tokyo time. You'll see the same pair until then. It's free, with no sign-up."],
        ["Are there bad cards?", "Coffin, Scythe and Cross look grim, but they stand for endings, cutting something off and carrying a load. They don't announce bad news. Ask what they suggest you put down or deal with."],
        ["Does the order matter?", "Yes. The first card sets the theme and the second adds to it. Swap them and the meaning changes."],
      ],
    },
    "/answer-book": {
      title: "How to use the answer book",
      lead: "Hold a question in your mind and open a page. The line you land on is your answer for now. It's free, there's no sign-up, and you don't type your question.",
      parts: [
        ["How to ask", "Make the question specific, like “Should I ask them to meet up this week?” Think about one thing at a time, and open a page when you're ready."],
        ["What to do with the line", "The book holds 200 lines, such as “Ask someone you trust.” It doesn't know what you asked. What helps is your reaction as you read. If it feels right, try a small step. If it feels wrong, you may already have another answer in mind."],
        ["How many times a day", "Three times a day, refreshed at midnight Tokyo time. You won't get the same line twice in one day. Once per question is plenty."],
      ],
      faq: [
        ["Are the answers accurate?", "Each one is a random line. It can't predict the future, and it shouldn't make an important decision for you."],
        ["Do you store my question?", "No. You never type it, so we never receive it. If you want to keep it, write it in your notes, which only you can see."],
        ["Is this the printed book?", "No. All 200 lines were written for this site and have no connection with any published book."],
      ],
    },
  },
};
