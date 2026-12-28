import type { Legal } from "./types";

const en: Legal = {
  ui: {
    draft: "This is a draft for internal testing. Items marked \"To be completed\" are not decided yet. A professional will review this page before the public launch.",
    effective: "Effective date: {effective}",
    pending: "To be completed: {name}",
    facts: {
      operator: "operator name",
      address: "operator address",
      email: "contact email",
      effective: "effective date",
      court: "court with jurisdiction",
      hosting: "server location, hosting provider and how long backups are kept",
    },
    languages: "Other languages",
    closed: "Not open at the moment: {names}. The parts below that mention them apply once they open.",
    names: { companions: "Companions", study: "the Life in Japan report" },
  },
  terms: {
    title: "Terms of Service",
    description: "The conditions for using SoulAtlys: accounts, what divination and self-checks are, booking rules and community rules.",
    lead: ["These terms set out your rights and responsibilities, and ours, when you use SoulAtlys. Please read them together with the [Privacy Policy](/privacy-policy)."],
    sections: [
      {
        id: "about",
        title: "1. Who provides the service",
        body: [
          "SoulAtlys is operated by {operator} (\"we\" or \"us\").",
          "When you sign in for the first time, your account is created only after you agree to these terms and the Privacy Policy. You can use some divination and self-checks without signing in, and these terms apply then too.",
        ],
      },
      {
        id: "beta",
        title: "2. Internal testing",
        body: [
          "The site is in internal testing. Features, content and prices may change, and the service may be interrupted.",
          "These features open in stages. Until one opens, the site has no entry for it or tells you it is not available:",
          ["Payment for bookings, Growth membership and one-time purchases", "AI follow-up", "Ads provided by Google", "Voice and video calls"],
          "Please keep your own copy of anything important. After signing in, you can export your data from the [Privacy center](/privacy).",
        ],
      },
      {
        id: "account",
        title: "3. Age and accounts",
        body: [
          "You must be at least 18 years old. The site does not check ages at present. By creating an account, you confirm that you meet this requirement.",
          "Register with an email address you can receive mail at. When the sign-in page shows a Google or Apple button, you can also sign in with those.",
          "Codes and passwords are for you alone. Do not share them. Setting a password is optional. After 5 wrong attempts in a row, password sign-in for that email pauses for 15 minutes, and you can still sign in with a code.",
          "If you find that someone else is using your account, change your password, which signs out your other devices, and contact us.",
        ],
      },
      {
        id: "nature",
        title: "4. What divination and self-checks are",
        body: [
          "Divination (tarot, Lenormand, zodiac, daily slips, birth charts and so on) is for entertainment and for sorting out your thoughts. It cannot predict the future, and we do not promise that it is accurate.",
          "Self-checks help you observe yourself. They are not a psychological diagnosis or a medical screening. Some questions were written or translated by us and have not been validated on a sample. The “Two of Us” relationship test only shows where your habits are alike or different. It does not judge whether you suit each other.",
          "Please do not base medical, legal, financial or other major decisions on these results.",
        ],
      },
      {
        id: "urgent",
        title: "5. Emergencies",
        body: [
          "SoulAtlys is not an emergency or crisis service. We do not promise that anyone will see what you write in time.",
          "If you or someone near you is in danger, call 119 (ambulance, fire) or 110 (police) in Japan, or your local emergency services elsewhere. You can also open [Urgent help](/help).",
          "The system checks some text against a fixed list of words and shows help resources when it finds words about suicide or self-harm. The list cannot catch every situation, so please do not rely on it.",
        ],
      },
      {
        id: "talk",
        title: "6. Booking a listener or counselor",
        body: [
          "Talking with a listener is not counseling or therapy. Counseling is provided by counselors, whose qualifications and verification details are shown on their profile pages.",
          "Prices and session lengths are as shown on the booking page. After you choose a time, it is held for you for up to 10 minutes. Cancellations and refunds work as follows:",
          [
            "24 hours or more before the start: you can cancel for a full refund, or reschedule",
            "Less than 24 hours before the start: you can reschedule once but not cancel. If the listener or counselor has no other time within 7 days, you can cancel for a full refund",
            "The listener or counselor does not attend, or the platform fails: full refund once confirmed",
            "You do not attend: no refund once confirmed",
            "The session is shorter than booked: a refund in proportion to the missing minutes",
          ],
          "Joining late does not extend the end time.",
        ],
      },
      {
        id: "paid",
        title: "7. Paid content and unlocking with an ad",
        body: [
          "The daily card, basic self-check results, your own history and Urgent help are free. Tarot spreads, AI follow-up and in-depth self-check reports need to be unlocked. You can make a one-time payment, watch an ad, or subscribe to Growth membership.",
          [
            "One-time payment: you pay once and it does not renew. How many uses you get and how long they last are shown before you pay",
            "Refunds for one-time payments: if you have not used the item and paid within the last 7 days, you can request a full refund yourself on the Growth membership page",
            "Watching an ad: the item unlocks only if you finish the ad. The number of ads you can watch per day is limited",
            "Growth membership: renews every month. You can cancel renewal at any time on the Growth membership page and keep access until the end of the period you paid for",
          ],
          "Paying cannot be used to redraw the day's card, and it does not change any draw or self-check result. Advertisers are responsible for their ads. An ad appearing here does not mean that we recommend it.",
        ],
      },
      {
        id: "community",
        title: "8. Community rules",
        body: [
          "Please follow these rules when you post in the community:",
          ["Do not leave contact details, external links or payment details", "Do not offer readings for others or advertise services", "Do not pretend to be a counselor or another person", "Do not reveal other people's identity or private life, and do not harass anyone"],
          "The system checks posts automatically. Posts that may break the rules stay hidden until a moderator reviews them. Moderators can reject, suspend or remove content, and the notification tells you why.",
          "Vent posts made between 22:00 and 5:00 Tokyo time go to a moderator first if they contain words about suicide or self-harm.",
          "If you are worried about someone's safety, use \"I'm worried about their safety\" and on-duty support staff will look at it first. We cannot provide emergency rescue. If someone's life may be in danger, call 119 or 110 first.",
          "Companions are ordinary users who have completed basic training and a review. They are not counselors, their replies are free, and they do not replace professional help.",
          "You can report content and block other users. Posts and replies are the personal views of users. They are not our views and do not replace professional advice.",
        ],
      },
      {
        id: "content",
        title: "9. What you write",
        body: [
          "What you write belongs to you. You allow us to store, display and process it as far as needed to provide the service.",
          "Anyone can see public posts and replies in the community, including visitors who are not signed in. Please post only content you have the right to publish.",
        ],
      },
      {
        id: "prohibited",
        title: "10. What you must not do",
        body: [["Use someone else's email or account", "Get around sign-in, usage or review limits", "Attack or disrupt the site, or collect its content in bulk", "Use the site for illegal activity, or to harm or deceive others"]],
      },
      {
        id: "leave",
        title: "11. Leaving and closing your account",
        body: [
          "You can stop using the site at any time, and you can close your account in the [Privacy center](/privacy). Closure takes effect at once and cannot be undone, and any unused one-time purchases are lost. The [Privacy Policy](/privacy-policy) lists what is deleted and what is kept.",
          "Listener and counselor accounts cannot be closed by their owners. Please contact us first so that we can settle schedules and payments.",
          "If you break these terms, we may take down the content concerned or stop providing the service to you.",
        ],
      },
      {
        id: "liability",
        title: "12. Limits of our responsibility",
        body: [
          "We do not promise that the service will be uninterrupted or free of errors, or that divination, self-checks, community content or sessions will help you.",
          "These terms do not affect any responsibility that the law does not allow us to exclude or limit, including for damage caused by our intent or gross negligence.",
        ],
      },
      {
        id: "changes",
        title: "13. Changes to these terms",
        body: ["We publish changed terms on this page and update the effective date at the top. The site has no automatic notice of changes at present, so please check this page."],
      },
      {
        id: "law",
        title: "14. Governing law",
        body: ["These terms are governed by the laws of Japan. The court with jurisdiction over disputes is: {court}."],
      },
      {
        id: "contact",
        title: "15. Contact",
        body: [{ rows: [["Operator", "{operator}"], ["Address", "{address}"], ["Email", "{email}"]] }],
      },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    description: "What data SoulAtlys collects, what it is used for, who handles it, and how to view, export and delete it.",
    lead: [
      "This policy explains what data SoulAtlys collects, what it is used for, who can come into contact with it, and how you can view, export and delete it. The main points:",
      [
        "You can use some divination and self-checks without signing in. The server then stores only counts and results under a random device ID",
        "On the site, only you can see your notes, the things you asked about, your moods and your self-check history, after signing in. They are not given to listeners or counselors. The “Two of Us” relationship test is the exception: once you both agree, you can each see the other's general results",
        "The site shows ads provided by Google. They load only when you tap \"Watch an ad\" or open one of the pages with a fixed ad. See section 6. The site has no third-party analytics tools. We only count daily totals ourselves, see section 2",
        "In the [Privacy center](/privacy) you can export or clear your data, or close your account",
      ],
    ],
    sections: [
      {
        id: "who",
        title: "1. Who is responsible for your data",
        body: [
          "The operator below (\"we\" or \"us\") is responsible for SoulAtlys. For questions or requests about personal data, please write to this email address.",
          { rows: [["Operator", "{operator}"], ["Address", "{address}"], ["Email", "{email}"]] },
        ],
      },
      {
        id: "collect",
        title: "2. What we collect",
        body: [
          {
            rows: [
              ["Account", "Email, display name, usual language (used for reminder emails), and the times you agreed to the terms and registered. If you register by email, the display name is the part before the @ (up to 12 characters). If you register with Google or Apple, it is generated at random."],
              ["Sign-in", "Codes, sign-in sessions and the password you may choose to set are stored only as hashes, which are computed values that cannot be turned directly back into the original. We also record when codes were sent and the number of wrong attempts."],
              ["When you are not signed in", "A device ID generated at random by your browser; the date, count and results of daily divination; and for self-checks, the time, the counts or total scores, and any feedback you send. Individual answers stay only in the current tab. If you then sign in from that tab, they are saved to your account with the results."],
              ["Divination", "When you are signed in, the date, count and results of daily divination and tarot spreads, questions you write for a spread, the cards kept in your tarot calendar (you can turn on automatic saving), and whether a card resonated with you. Fortune wheel options, astro dice and the birth details for charts are processed only on your device and are not uploaded."],
              ["Ask a question", "When you are signed in, the situation you choose, the question you write, the cards you draw, the date you ask us to check in, and what you write when you come back. When you are not signed in, your question stays only in the current tab."],
              ["Birthday", "Numerology is calculated on your device. Your birthday is saved to your account only if you tick \"Remember my birthday\"."],
              ["Notes and moods", "The title, topic, facts, feelings and next step you write, how you reviewed them and any reminder time, which reading or self-check a note came from, and your daily mood, today's feeling and comment. If you tell us how you feel after a self-help exercise, we save which exercise it was, your answer and the time. What you write in an exercise is only kept if you choose to save it to your notes. Only you can see the feeling you save in the community, and it is never posted automatically."],
              ["Self-checks", "When you are signed in, your answer to each question, the results and your feedback. My self-portrait and in-depth reports are generated from these records. Quick check and Patterns are calculated only in your browser and are not uploaded. We also save anything you reword or hide in My self-portrait and the one thing you want to improve. If you start a seven-day plan, we save whether you did each day, how it felt, what you wrote and your reminder time. For the five self-checks about life in Japan, if you separately agree on the result page to be counted in our report, we also save when you agreed and the page language at that time."],
              ["“Two of Us” relationship test", "The relationship you choose, the name you write, your answer to each question, and whether you agree to the shared report. Until you finish, your answers stay only in the current tab. Anyone with the invitation link can see the name you wrote and the relationship you chose."],
              ["Community", "Nickname, icon, posts, answers to daily topics, the status of your request, updates, replies, reactions, saved posts, follows, blocks and reports. If you apply to be a companion, we also save your languages, topics, introduction, when you finished the training, whether you are free, and the posts you pick up. If you post anonymously, others cannot see your nickname, but the system still keeps the link between the post and your account."],
              ["Listeners and counseling", "Who you booked, the time, language, format, topic and price, waitlist conditions, the message you choose to share, when you entered and left the room, text messages, your rating afterwards, the date you ask us to check in and your reply, and the status of orders and refunds."],
              ["Payments and unlocks", "Your Growth membership status and the customer ID that Stripe gives you; the item, amount, time and refund status of one-time purchases; and which item you unlocked with an ad and when you finished it. You enter card details on Stripe's page, and we do not receive them."],
              ["Provider and reader applications", "If you apply to be a listener or counselor, the name, languages, formats, topics, introduction, limits of your service, qualification and issuing body you enter. While the reader pilot is open, the field and language you submit. Both include the review status."],
              ["Access data", "Opening the site produces technical data such as your IP address, browser type and access time, which Cloudflare and the server process. Our code does not store IP addresses in the database."],
              ["Visit totals", "We count how many people come each day from each kind of place (such as Google or another site), in which language, which public page they open first, how many of them use a tool and how many sign up. We only add one to that day's total in the database. No device ID, account, IP address or referring address is stored with it, so it cannot show who you are. How far you got is noted in your current browser tab and disappears when you close it. If your browser sends “Do Not Track” or Global Privacy Control, we do not count you."],
            ],
          },
          "Some of this may be sensitive, such as information about your health, emotions or relationships. Please write only what you are willing to have stored, and do not include details that identify other people.",
        ],
      },
      {
        id: "purpose",
        title: "3. What we use it for",
        body: [
          [
            "Creating your account, sending codes and confirming that it is you",
            "Saving and showing your records, and working out daily limits and self-check results",
            "Arranging the bookings, sessions, refunds and waitlists you ask for, and reminding you on the dates you set, including for a seven-day plan",
            "Handling payments, membership and unlocks, and reconciling accounts",
            "Running the community: showing content, automatic checks, moderator review, handling reports, and asking companions to reply to waiting posts. We count totals such as the reply rate, without listing who is behind them",
            "Checking text for words about suicide or self-harm so that we can show help resources. If a session message or community post contains such words, or someone tells us they are worried about a person's safety, on-duty support staff are also notified. If they appear in your notes or in something you asked about, nobody is notified",
            "Preventing misuse, for example by limiting attempts with codes and passwords",
            "Using daily visit totals to learn which pages and tools help people, not to target ads",
          ],
          "Your self-check answers are not used to match you with listeners or counselors. A saved birthday is not used for recommendations or matching.",
          "Only if you separately agree on the result page, we use your results from the self-checks about life in Japan to work out overall numbers and averages for our Life in Japan report. We do not publish individual results, answers, display names or email addresses. Results without consent, results from visits without signing in, and records from before this choice existed are not counted.",
        ],
      },
      {
        id: "social",
        title: "4. Signing in with Google or Apple",
        body: [
          "These options are available only when the sign-in page shows their buttons.",
          "We request only your email address and account identifier (the openid and email scopes from Google, and the email scope from Apple). We do not request your name, photo, contacts, calendar, files or other data.",
          "We use the email address to create your account, find an account you already have, and send codes. We use the account identifier to recognize you the next time you sign in. We store only its hash, with the time it was linked.",
          "We do not store access tokens from Google or Apple, and we do nothing there with your account. Information received from Google is used only for signing in to SoulAtlys and is not used for advertising. Apart from the mail service that sends codes and the server hosting provider, it is not given to anyone else.",
          "Closing your SoulAtlys account deletes this link. You can also withdraw permission in your Google or Apple account settings.",
        ],
      },
      {
        id: "browser",
        title: "5. Data kept in your browser",
        body: [
          "The site uses your browser's local storage for your sign-in session, device ID, theme, session language and display preferences, and temporary storage for things like unfinished self-checks. Temporary storage is cleared when you close the tab.",
          "Our own code sets only one cookie: when you switch the language on the Me page, it remembers your choice for one year. If you have never switched, this cookie does not exist. The first time you open the site, we choose the language from the order your browser sends. Cloudflare may set its own cookies for security. When ads load, Google and other ad vendors use cookies. See section 6.",
          "You can clear this data in your browser settings. You will then need to sign in again, and your device ID will change.",
        ],
      },
      {
        id: "ads",
        title: "6. Ads and cookies",
        body: [
          "Ads on the site are provided by Google. They appear in two places:",
          [
            "When you tap \"Watch an ad\" to unlock an item",
            "After the main text on three kinds of pages, in a space labelled \"Advertisements\": the tarot guide, weekly and monthly horoscopes, and zodiac signs",
          ],
          "Google's ad code loads only at these times. Google then receives your IP address, browser and device information, and the address of the page you are on. The address can show which self-check you opened or which zodiac sign you are reading.",
          "Once loaded, the ad code stays while you move between these public pages, and Google also receives their addresses: the tarot guide, the card and spread explanations, the zodiac pages, the moon and planet pages, and the library. When you open any other page, the whole page reloads and the ad code is gone.",
          "Third-party vendors, including Google, use cookies to serve ads based on your earlier visits to this site or other sites. Google's advertising cookies let it and its partners do this. We ask Google only for non-personalized ads, which are not chosen from your browsing history. They still use cookies to limit repeats, measure results and prevent fraud.",
          "Your cards, what you write, your self-check answers and results, your email and your nickname are never sent to advertisers.",
          "You can turn off personalized ads in [Google ad settings](https://www.google.com/settings/ads), opt out of other vendors' personalized ads at [aboutads.info](https://www.aboutads.info), or clear and block cookies in your browser. See [how Google uses this data](https://policies.google.com/technologies/partner-sites), and [Ads and privacy](/ads) for more.",
        ],
      },
      {
        id: "share",
        title: "7. Who comes into contact with this data",
        body: [
          {
            rows: [
              ["Listeners and counselors", "They can see the time, language and format of your booking, the text messages during the session, and the message you choose to share. They cannot see your email, notes, moods, divination or self-check history. After the session ends, they can no longer open the text messages."],
              ["Other users and visitors", "The nickname, icon, posts, request status, updates and replies you publish in the community. If you reply as a companion, that role is shown. When a companion is writing you a reply, you are told so, but not who it is. Visitors who are not signed in can see them too."],
              ["The other person in a relationship test", "They can see the name you wrote. Once you both agree, they can also see roughly which way you lean on each topic, but not which answers you chose. You can withdraw your agreement at any time, and then neither of you can see the shared report."],
              ["Moderators, support and finance staff", "Community content that is waiting for review, has been reported or shows signs of a crisis; bookings where an absence must be confirmed; provider applications; companion applications; and account closure tickets. If someone is worried about your safety, on-duty support staff can see that content and what the person wrote. If a session shows signs of a crisis, support staff see only which session it is, not the messages. Finance staff can see orders, amounts and refund status. When handling a risk, moderators can find the account behind an anonymous post."],
              ["Mail service", "Code and reminder emails are sent through [Resend](https://resend.com/legal/privacy-policy) or an SMTP mail service such as Gmail, which receives your email address and the content of the email. Reminder emails contain only what is needed, such as the time, and never what you wrote."],
              ["Cloudflare", "Traffic to the site passes through [Cloudflare](https://www.cloudflare.com/privacypolicy/), including your IP address."],
              ["Stripe", "When you pay, we give [Stripe](https://stripe.com/privacy) the order number, item name, amount and interface language, and for Growth membership your account number. The item name does not say which self-check it is. You enter payment details on Stripe's page."],
              ["OpenAI", "Involved only if you agree to and use AI follow-up. The question you type, the last few turns of the conversation, and the card of the day (or, for a spread, those cards and the question you wrote when drawing them) are sent to [OpenAI](https://openai.com/policies/privacy-policy/), without your notes, self-checks or birth details. Our database does not store the conversation."],
              ["Google (ads)", "Involved only when ads load. See section 6."],
              ["Google and Apple (sign-in)", "Involved only if you choose to sign in with them. See the privacy policies of [Google](https://policies.google.com/privacy) and [Apple](https://www.apple.com/legal/privacy/) for how they handle data."],
              ["Servers and database", "{hosting}"],
            ],
          },
          "Resend, Cloudflare, Stripe, OpenAI, Google and Apple are all US companies and may process data outside Japan.",
          "Apart from the ad requests described in section 6, the site's code has no function that gives data to advertisers. Where the law requires it, we may have to provide data to an authority.",
        ],
      },
      {
        id: "future",
        title: "8. Features that are not open yet",
        body: [
          "Payments, Growth membership, AI follow-up and Google ads open in stages. Until one opens, no data of yours is sent to the company concerned.",
          "Before Google ads open, \"Watch an ad\" plays a short introduction to our own features and does not connect to Google.",
        ],
      },
      {
        id: "retention",
        title: "9. How long we keep it",
        body: [
          {
            rows: [
              ["Notes, things you asked about, spreads, moods, how exercises felt, self-check history, seven-day plans, relationship tests and notifications", "Until you delete them or close your account."],
              ["Relationship test invitation links", "They expire after 14 days. A link stops working at once when the other person finishes or you replace it."],
              ["The last day of the period for each spread you drew", "Only the spread name and a date. It stays after you delete the draw, so that each spread can be drawn once per period. It is deleted within about an hour after the period ends, or when you close your account."],
              ["Codes", "Valid for 10 minutes. The record of sending (email, hash and time) is deleted after about one day, or when you close your account."],
              ["Sign-in sessions", "They expire after 30 days and are deleted when you sign out or close your account."],
              ["Number of wrong passwords", "Deleted about one day after the last attempt."],
              ["Session text messages", "Deleted 30 days after the booked time ends."],
              ["Export files", "They expire after 24 hours. The file is generated when you download it, and the server keeps no separate copy."],
              ["Bookings, payments and refunds", "Includes one-time purchases. Kept as accounting records. You cannot delete them yourself, and they have no automatic deletion date at present."],
              ["Unlock and ad records, membership status", "Deleted when you close your account."],
              ["Provider applications", "Deleted when you withdraw the application or close your account. Once approved, your public introduction stays in use by your provider account."],
              ["Companion applications and details", "Deleted when you withdraw, stop being a companion or close your account. If the role was stopped by us, deleted when you close your account."],
              ["Divination and self-check records made without signing in", "Deleted after 30 days. Anything saved to your account when you signed in is kept as an account record."],
              ["Content deleted in the community", "No automatic deletion date at present."],
            ],
          },
        ],
      },
      {
        id: "rights",
        title: "10. Viewing, exporting and deleting",
        body: [
          "After signing in, you can do the following in the [Privacy center](/privacy):",
          [
            "See how many items of each kind there are",
            "Clear your notes and tarot calendar (including things you asked about and spreads), mood calendar and how exercises felt, assessment history (including seven-day plans, relationship tests and what you changed in My self-portrait) or notifications. They are deleted from the database at once and cannot be restored. Only a note of which spreads you drew in the current period stays, and it is deleted automatically when the period ends",
            "Delete your saved birthday",
            "Export a JSON file. You first confirm your identity with an email code, you can choose categories and dates, and the file can be downloaded only while signed in to your account",
          ],
          "You can take back your consent to being counted in the report at any time, under “What I've allowed” in the [privacy center](/privacy), even after the questions have been updated. After you take it back, delete the record or close your account, new totals no longer include your result. We cannot take your part out of a report that has already been published.",
          "Relationship tests: one that you started is deleted completely when you clear your data or close your account, and the other person can no longer see it. In one that the other person started, only your name and answers are deleted, and the shared report disappears.",
          "The export contains your account details and the categories you choose. It does not contain session messages, moderation reasons, or your saved posts, follows, blocks and reactions.",
          "Posts and replies are deleted one at a time in the community. Others stop seeing them at once, but the content stays in the database for handling reports and disputes.",
          "Under Japan's Act on the Protection of Personal Information, you can also ask us to disclose, correct, stop using or delete your data. Please write to {email}.",
        ],
      },
      {
        id: "close",
        title: "11. Closing your account",
        body: [
          "Request closure in the [Privacy center](/privacy) and confirm with an email code. It takes effect at once and cannot be undone.",
          {
            rows: [
              ["Deleted at once", "Notes, things you asked about, moods, how exercises felt, self-checks, seven-day plans, your part of relationship tests, what you changed in My self-portrait, notifications, divination records, birthday, password, Google and Apple links, saved posts, follows, blocks, reactions, waitlists, your replies after sessions, membership status, unlock and ad records, provider applications, companion details and export links. All devices are signed out, and the email on the account is replaced with a placeholder."],
              ["Hidden from the public at once", "Your posts and replies. Your community nickname is replaced with a placeholder."],
              ["Kept", "Booking, payment and refund records (one-time purchases no longer show which self-check they were for); posts and replies that are now hidden; reports you filed and related review records; records of how crisis alerts were handled; and the closure ticket, which includes a hash of your original email so that you can check progress. These have no automatic deletion date at present. Session text messages are still deleted after 30 days."],
            ],
          },
          "Before closing, you need to cancel Growth membership renewal and wait for any payment to be confirmed. If you have bookings or refunds that are not settled, the closure shows as \"Closure in progress\" and support staff handle them. You can [check progress](/privacy/ticket) with the ticket number and your original email. Listeners and counselors need to contact us first.",
        ],
      },
      {
        id: "security",
        title: "12. How we protect data",
        body: [
          "The site is accessed over an encrypted HTTPS connection. Codes, sign-in sessions and third-party account identifiers are stored only as hashes, and passwords are processed with BCrypt.",
          "Notes and similar content are not end-to-end encrypted in the database. The site has no page that lets staff view your notes, but people who maintain the database could technically access them.",
          "No system can be guaranteed to be completely secure.",
        ],
      },
      {
        id: "age",
        title: "13. People under 18",
        body: ["SoulAtlys is for people aged 18 or over. The site does not check ages at present. If you find that someone under 18 has registered, please write to {email}."],
      },
      {
        id: "changes",
        title: "14. Changes to this policy",
        body: ["We publish the changed policy on this page and update the effective date at the top. The site has no automatic notice of changes at present, so please check this page."],
      },
    ],
  },
};

export default en;
