export const patterns = {
  "zh-Hans": {
    "mode": "多维自评",
    "question": "过去两周，我有多常这样做？",
    "na": "不适用",
    "report": "查看报告",
    "review": "作答回顾",
    "rate": "经常 / 有效题数",
    "empty": "本维度没有适用的情境",
    "pick": "选择一件想练习的小事",
    "goal": "下次遇到类似情境，我想尝试",
    "selected": "已选择",
    "privacy": "频率只描述最近的做法，不代表好坏。关闭后清空本次作答。",
    "restart": "重新作答",
    "required": "至少选择一项适用的情境才能生成报告。",
    "edit": "返回修改",
    "plan": "已选行动",
    "note": "原创自我观察，未经量表验证。",
    "summary": ["这两周做得最多的是{names}。", "做得比较少的是{names}，可以从里面挑一件试试。", "几个方面做得差不多，没有哪一项特别多或特别少。"],
    "sets": [
      {
        "group": 1,
        "title": "亲密关系中的沟通",
        "axes": [
          {
            "name": "表达需要",
            "items": [
              "想见面时，我会明确说出合适的时间。",
              "不开心时，我会说出具体原因。",
              "想被倾听时，我会提前告诉对方。",
              "计划有变时，我会说出自己的感受。",
              "不想聊的时候，我会直接说，不会闷着不回应。"
            ]
          },
          {
            "name": "倾听确认",
            "items": [
              "我会等对方说完再回应。",
              "没听懂时，我会问对方的意思。",
              "提建议前，我会问对方是否想听。",
              "对方倾诉时，我会把手机放到一边。",
              "听完后，我会用自己的话复述一遍。"
            ]
          },
          {
            "name": "分歧修复",
            "items": [
              "争执升温时，我会提出暂停。",
              "冷静后，我会提议再聊一次。",
              "达成约定后，我会回顾执行情况。",
              "说了重话后，我会主动道歉。",
              "争论时，我会只谈眼前这一件事。"
            ]
          }
        ]
      },
      {
        "group": 5,
        "title": "我怎样守住人际边界",
        "axes": [
          {
            "name": "察觉余力",
            "items": [
              "答应帮忙前，我会查看日程。",
              "收到请求时，我会估算需要的时间。",
              "疲惫时，我会重新考虑新增安排。",
              "一周排得太满时，我会空出一个晚上。",
              "答应之后觉得勉强，我会尽早说出来。"
            ]
          },
          {
            "name": "清楚拒绝",
            "items": [
              "不方便时，我会直接说这次不行。",
              "被催促时，我会给自己留出考虑时间。",
              "只能帮一部分时，我会说清能做到哪一步。",
              "拒绝时，我会说得简短，不另找借口。",
              "对方再三请求时，我会重复同样的回答。"
            ]
          },
          {
            "name": "尊重彼此",
            "items": [
              "别人拒绝时，我会停止追问。",
              "转发私聊内容前，我会征求同意。",
              "约定有变时，我会主动通知对方。",
              "想临时拜访时，我会先问方不方便。",
              "聊到私人话题时，我会留意对方想不想说。"
            ]
          }
        ]
      },
      {
        "group": 8,
        "title": "忙碌后的恢复节奏",
        "axes": [
          {
            "name": "压力觉察",
            "items": [
              "忙起来时，我会留意身体是否紧绷。",
              "烦躁时，我会回想刚才发生了什么。",
              "注意力下降时，我会检查自己是否需要休息。",
              "肩膀发紧时，我会停下来活动一下。",
              "一天结束时，我会想想今天哪里最累。"
            ]
          },
          {
            "name": "留出间歇",
            "items": [
              "两件任务之间，我会留一点空档。",
              "吃饭时，我会暂时放下手头的事。",
              "连续久坐后，我会换个姿势。",
              "出门办事时，我会多留十分钟。",
              "盯着屏幕久了，我会看看远处。"
            ]
          },
          {
            "name": "睡前过渡",
            "items": [
              "睡前，我会把未完成的事记下来。",
              "准备睡觉时，我会关闭非必要通知。",
              "我会用熟悉的小习惯结束一天。",
              "睡前半小时，我会把灯调暗。",
              "躺下以后，我会把手机放到够不着的地方。"
            ]
          }
        ]
      },
      {
        "group": 6,
        "title": "我的职场节奏",
        "axes": [
          {
            "name": "任务排序",
            "items": [
              "开工前，我会选出今天最重要的一件事。",
              "新任务插入时，我会确认哪件事可以延期。",
              "接到任务时，我会问清截止时间。",
              "事情太多时，我会先删掉一件。",
              "估算时间时，我会留一点余地。"
            ]
          },
          {
            "name": "协作沟通",
            "items": [
              "分工时，我会确认谁负责最后交付。",
              "遇到阻碍时，我会及时告诉相关同事。",
              "会议结束时，我会确认下一步。",
              "交接工作时，我会写清做到哪一步。",
              "同事帮了忙，我会具体地道谢。"
            ]
          },
          {
            "name": "工作收尾",
            "items": [
              "下班前，我会记录明天的第一步。",
              "休息时，我会暂停非紧急工作消息。",
              "工作超时时，我会回顾原因。",
              "一件事做完后，我会记下可以改进的地方。",
              "快下班时，我不再开始新的大任务。"
            ]
          }
        ]
      },
      {
        "group": 3,
        "title": "情绪上来时，我怎样回应",
        "axes": [
          {
            "name": "觉察信号",
            "items": [
              "心烦时，我会留意身体哪里绷紧了。",
              "心情突然变化时，我会回想刚才发生了什么。",
              "感到难受时，我会试着给这种感受起个名字。",
              "说话变急时，我会发觉自己有点烦。",
              "胃口变了的时候，我会想想最近的心情。"
            ]
          },
          {
            "name": "缓一缓",
            "items": [
              "收到刺耳的消息时，我会等一会儿再回复。",
              "争论时声音变大，我会主动放慢语速。",
              "思绪很乱时，我会找个安静的地方待一会儿。",
              "想发火时，我会先喝口水或走几步。",
              "心里发慌时，我会慢慢呼吸几次。"
            ]
          },
          {
            "name": "事后整理",
            "items": [
              "平静下来后，我会想想当时最需要什么。",
              "情绪缓和后，我会留意什么对我有帮助。",
              "说了后悔的话，我会想一句更合适的表达。",
              "心情平复后，我会把经过写下来。",
              "情绪过去后，我会和当事人说说当时的感受。"
            ]
          }
        ]
      },
      {
        "group": 4,
        "title": "家里的事，我们怎么商量",
        "axes": [
          {
            "name": "说出期待",
            "items": [
              "安排家庭活动前，我会说出自己方便的时间。",
              "希望家人帮忙时，我会说清具体是哪件事。",
              "需要独处时，我会告诉家人。",
              "家务让我吃不消时，我会开口说。",
              "有对我重要的日子时，我会提前告诉家人。"
            ]
          },
          {
            "name": "听懂彼此",
            "items": [
              "家人不同意时，我会问对方在意什么。",
              "听到家人抱怨时，我会先让对方讲完。",
              "涉及多人安排时，我会询问还没发言的家人。",
              "家人说累了，我会问今天发生了什么。",
              "意见不同时，我会先重复一遍家人的想法。"
            ]
          },
          {
            "name": "落实约定",
            "items": [
              "商量完分工后，我会确认谁负责哪一项。",
              "做不到约好的事时，我会提前告知家人。",
              "分工实行一段时间后，我会问是否需要调整。",
              "约好的事，我会写在家人都看得到的地方。",
              "家人做到约定时，我会说声谢谢。"
            ]
          }
        ]
      },
      {
        "group": 7,
        "title": "我如何把目标变成习惯",
        "axes": [
          {
            "name": "起步",
            "items": [
              "目标太大时，我会拆出一个今天能做的动作。",
              "开始新习惯时，我会选定一个固定的触发时刻。",
              "开始练习前，我会把要用的东西放在手边。",
              "开始之前，我会想好在哪里做。",
              "第一周，我会把目标定得低一点。"
            ]
          },
          {
            "name": "保持节奏",
            "items": [
              "时间紧时，我会尝试简短版的练习。",
              "练习结束后，我会留下完成记录。",
              "容易分心时，我会先移开一个干扰源。",
              "我会把新习惯接在已有的习惯后面。",
              "做到了，我会给自己一点小奖励。"
            ]
          },
          {
            "name": "中断后重启",
            "items": [
              "中断后，我会找出上次卡住的环节。",
              "错过一次计划后，我会重新定下开始时间。",
              "反复做不到时，我会调整目标的难度。",
              "停了几天后，我会从最简单的一步重新开始。",
              "断了一次时，我会提醒自己之前的练习仍然算数。"
            ]
          }
        ]
      },
      {
        "group": 10,
        "title": "我怎样核对自己的判断",
        "axes": [
          {
            "name": "辨认事实",
            "items": [
              "听到转述时，我会问原话是什么。",
              "猜测对方意图时，我会回想自己实际看到了什么。",
              "看到惊人的数字时，我会查看数据来源。",
              "转发消息前，我会确认是什么时候发布的。",
              "和别人争论时，我会分清事实和看法。"
            ]
          },
          {
            "name": "寻找其他解释",
            "items": [
              "消息没得到回复时，我会想另一种可能的原因。",
              "很确定自己正确时，我会找一个反例。",
              "出现分歧时，我会试着复述对方的理由。",
              "第一印象不好时，我会多观察几次。",
              "觉得都是对方的错时，我会想想自己的部分。"
            ]
          },
          {
            "name": "更新判断",
            "items": [
              "拿不准时，我会说出还缺哪条信息。",
              "新信息和预想不同时，我会重看最初的判断。",
              "结果出来后，我会对照之前的预测。",
              "发现自己错了，我会直接说出来。",
              "做重要决定前，我会写下什么情况说明自己看错了。"
            ]
          }
        ]
      },
      {
        "group": 2,
        "title": "我怎样照顾自己",
        "axes": [
          {
            "name": "日常照料",
            "items": [
              "忙的时候，我也会按时吃饭。",
              "白天有空时，我会到户外走一走。",
              "我会在差不多的时间上床睡觉。",
              "坐久了，我会起来倒杯水。",
              "身体不舒服时，我会早点休息。"
            ]
          },
          {
            "name": "寻求支持",
            "items": [
              "心里难受时，我会告诉一个信任的人。",
              "需要帮忙时，我会说清希望对方做什么。",
              "一个人应付不来时，我会去查可以求助的地方。",
              "需要陪伴时，我会主动约人见面。",
              "信任的人问我好不好时，我会说实话。"
            ]
          },
          {
            "name": "善待自己",
            "items": [
              "没做好一件事时，我会像安慰朋友那样对自己说话。",
              "累了的时候，我会允许自己少做一点。",
              "一天结束时，我会记得自己做成了什么。",
              "犯错以后，我会想想下次怎么做。",
              "被夸奖时，我会说声谢谢，不急着否认。"
            ]
          }
        ]
      },
      {
        "group": 9,
        "title": "我和钱怎么相处",
        "axes": [
          {
            "name": "花钱之前",
            "items": [
              "想买计划外的东西时，我会先等一天。",
              "看到打折时，我会想想原本需不需要它。",
              "付款前，我会看一眼加上运费的总价。",
              "买大件之前，我会比较两三家。",
              "心情不好时，我会先不逛购物网站。"
            ]
          },
          {
            "name": "心里有数",
            "items": [
              "我会查看这周花了多少钱。",
              "订阅快续费时，我会想想还用不用。",
              "收到工资或生活费时，我会先留出固定开支。",
              "我会定期看一眼账户余额。",
              "花了一笔大钱后，我会调整这个月的安排。"
            ]
          },
          {
            "name": "谈到钱",
            "items": [
              "和朋友一起消费前，我会说出自己的预算。",
              "需要分摊费用时，我会主动说清怎么算。",
              "手头紧时，我会告诉需要知道的人。",
              "借钱给别人时，我会先说清什么时候还。",
              "觉得价格不合适时，我会开口问一问。"
            ]
          }
        ]
      },
      {
        "group": 11,
        "title": "我的好奇心去哪儿了",
        "axes": [
          {
            "name": "留意身边",
            "items": [
              "走在路上时，我会留意一样以前没注意过的东西。",
              "听到不认识的词时，我会查它的意思。",
              "看到有趣的招牌或菜单时，我会停下来看看。",
              "路过花和树时，我会留意它们有什么变化。",
              "坐车时，我会放下手机看看窗外。"
            ]
          },
          {
            "name": "动手尝试",
            "items": [
              "点餐时，我会试一道没吃过的。",
              "空闲时，我会做一件不为结果的事。",
              "遇到没玩过的游戏时，我会先玩一轮再说。",
              "看到感兴趣的做法，我会自己做一次。",
              "去常去的街区时，我会拐进一条没走过的路。"
            ]
          },
          {
            "name": "和人分享",
            "items": [
              "发现有意思的事时，我会讲给别人听。",
              "别人说起爱好时，我会多问一个问题。",
              "看完一部作品后，我会和人聊聊感想。",
              "学到新东西时，我会教给别人。",
              "朋友推荐的书或歌，我会试试再说说感想。"
            ]
          }
        ]
      }
    ],
    "actions": [
      "保持一件常做的事",
      "尝试一件较少做的事",
      "换一件"
    ]
  },
  "en": {
    "mode": "Patterns",
    "question": "How often in the last two weeks?",
    "na": "Not applicable",
    "report": "See report",
    "review": "Review answers",
    "rate": "Often / applicable items",
    "empty": "No applicable situations",
    "pick": "Choose one thing to practice",
    "goal": "Next time I want to try",
    "selected": "Selected",
    "privacy": "Frequency is descriptive, not a rating. Closing clears this session.",
    "restart": "Start over",
    "required": "Choose at least one applicable situation to see a report.",
    "edit": "Edit answers",
    "plan": "My action",
    "note": "Original reflection, not a validated scale.",
    "summary": ["Over these two weeks you did the most on {names}.", "You did less on {names}. You could pick one thing from there to try.", "You did about the same in each area. Nothing stands out as especially high or low."],
    "sets": [
      {
        "group": 1,
        "title": "Communication as a couple",
        "axes": [
          {
            "name": "Voicing needs",
            "items": [
              "I suggest a specific time to meet.",
              "When upset, I explain what bothered me.",
              "I say when I just want to be heard.",
              "When plans change, I say how I feel about it.",
              "When I don't feel like talking, I say so instead of going silent."
            ]
          },
          {
            "name": "Listening",
            "items": [
              "I let my partner finish before replying.",
              "I ask for clarification when unsure.",
              "I ask before offering advice.",
              "I put my phone away when my partner is opening up.",
              "After listening, I repeat it back in my own words."
            ]
          },
          {
            "name": "Repair after conflict",
            "items": [
              "I suggest a pause when tension rises.",
              "I suggest talking again once calm.",
              "I check how our agreement worked out.",
              "After saying something harsh, I'm the one to apologize.",
              "In an argument, I stick to the one issue at hand."
            ]
          }
        ]
      },
      {
        "group": 5,
        "title": "My interpersonal boundaries",
        "axes": [
          {
            "name": "Capacity",
            "items": [
              "I check my schedule before agreeing to help.",
              "I estimate how long a request will take.",
              "I reconsider extra plans when tired.",
              "When a week gets too full, I keep one evening free.",
              "If I regret saying yes, I say so early."
            ]
          },
          {
            "name": "Declining",
            "items": [
              "I say when I cannot help this time.",
              "I ask for time when pressed for an answer.",
              "I explain how much help I can offer.",
              "When I decline, I keep it short and don't invent excuses.",
              "When someone keeps asking, I repeat the same answer."
            ]
          },
          {
            "name": "Mutual respect",
            "items": [
              "I stop pressing after a refusal.",
              "I ask permission before forwarding private messages.",
              "I let others know when plans change.",
              "Before dropping by, I ask if it's a good time.",
              "With personal topics, I notice whether the other person wants to talk."
            ]
          }
        ]
      },
      {
        "group": 8,
        "title": "Unwinding after busy days",
        "axes": [
          {
            "name": "Noticing strain",
            "items": [
              "I notice physical tension during busy moments.",
              "When irritable, I recall what just happened.",
              "When focus drops, I check if I need a break.",
              "When my shoulders feel tight, I stop and move a little.",
              "At the end of the day, I think about what tired me most."
            ]
          },
          {
            "name": "Pauses",
            "items": [
              "I leave space between tasks.",
              "I put tasks aside at meals.",
              "I change position after sitting for a while.",
              "When I go out on errands, I allow ten extra minutes.",
              "After a long time at a screen, I look into the distance."
            ]
          },
          {
            "name": "Winding down",
            "items": [
              "I jot down unfinished tasks before bed.",
              "I silence optional notifications at bedtime.",
              "I end my day with a familiar routine.",
              "I dim the lights half an hour before bed.",
              "Once in bed, I put my phone out of reach."
            ]
          }
        ]
      },
      {
        "group": 6,
        "title": "My work rhythm",
        "axes": [
          {
            "name": "Priorities",
            "items": [
              "I choose a top priority before starting work.",
              "I check what can wait when new work arrives.",
              "I clarify deadlines for new tasks.",
              "When there's too much to do, I drop one thing first.",
              "When I estimate time, I leave some slack."
            ]
          },
          {
            "name": "Coordination",
            "items": [
              "I check who owns final delivery.",
              "I notify coworkers about blockers promptly.",
              "I confirm the next step at the end of meetings.",
              "When I hand work over, I write down how far I got.",
              "When a coworker helps, I thank them for something specific."
            ]
          },
          {
            "name": "Switching off",
            "items": [
              "I note tomorrow’s first step before leaving.",
              "I mute nonurgent work alerts during breaks.",
              "I look back at what led to overtime.",
              "After finishing something, I note what I could improve.",
              "Near the end of the day, I don't start a big new task."
            ]
          }
        ]
      },
      {
        "group": 3,
        "title": "How I respond to strong feelings",
        "axes": [
          {
            "name": "Noticing signals",
            "items": [
              "When upset, I notice where I tense up.",
              "When my mood shifts, I recall what just happened.",
              "When distressed, I try to name the feeling.",
              "When I start talking fast, I notice I'm getting irritated.",
              "When my appetite changes, I think about how I've been feeling."
            ]
          },
          {
            "name": "Taking a pause",
            "items": [
              "I wait before replying to a hurtful message.",
              "When my voice rises, I slow my speech.",
              "When my thoughts race, I spend a moment somewhere quiet.",
              "When I'm about to lose my temper, I drink some water or walk a little.",
              "When I feel uneasy, I take a few slow breaths."
            ]
          },
          {
            "name": "Looking back",
            "items": [
              "Once calm, I consider what I needed most.",
              "When I feel better, I notice what helped.",
              "If I regret my words, I think of another way to say it.",
              "Once I've settled, I write down what happened.",
              "After the feeling passes, I tell the person how I felt."
            ]
          }
        ]
      },
      {
        "group": 4,
        "title": "How I discuss family plans",
        "axes": [
          {
            "name": "Sharing expectations",
            "items": [
              "I share my availability before family plans are made.",
              "I specify the task when asking family for help.",
              "I tell my family when I need time alone.",
              "When housework is too much for me, I say so.",
              "I tell my family ahead of time about days that matter to me."
            ]
          },
          {
            "name": "Listening",
            "items": [
              "When family disagree, I ask what matters to them.",
              "When family complain, I let them finish.",
              "I ask for input from family members who have not spoken.",
              "When someone at home says they're tired, I ask about their day.",
              "When we disagree, I first repeat what my family member thinks."
            ]
          },
          {
            "name": "Following through",
            "items": [
              "After dividing tasks, I check who does what.",
              "I give notice if I cannot keep a family commitment.",
              "After trying a routine, I ask if it needs adjusting.",
              "I write down what we agreed where everyone can see it.",
              "When someone at home keeps an agreement, I say thank you."
            ]
          }
        ]
      },
      {
        "group": 7,
        "title": "Turning goals into habits",
        "axes": [
          {
            "name": "Starting",
            "items": [
              "I break a big goal into one action for today.",
              "I pick a regular cue for a new habit.",
              "I put materials within reach before practice.",
              "Before I start, I decide where I'll do it.",
              "In the first week, I set the bar a little low."
            ]
          },
          {
            "name": "Keeping pace",
            "items": [
              "When short on time, I try a shorter practice.",
              "I mark each practice session as done.",
              "When distracted, I remove one distraction.",
              "I add a new habit right after one I already have.",
              "When I manage it, I give myself a small reward."
            ]
          },
          {
            "name": "Restarting",
            "items": [
              "After a break, I identify where I got stuck.",
              "If I miss a session, I set a new start time.",
              "After repeated setbacks, I adjust the difficulty.",
              "After a few days off, I start again with the easiest step.",
              "When I miss once, I remind myself that earlier practice still counts."
            ]
          }
        ]
      },
      {
        "group": 10,
        "title": "How I check my assumptions",
        "axes": [
          {
            "name": "Checking facts",
            "items": [
              "When hearing a secondhand account, I ask for the original words.",
              "When guessing motives, I recall what I actually saw.",
              "I check the source of surprising figures.",
              "Before forwarding news, I check when it was published.",
              "In a debate, I separate facts from opinions."
            ]
          },
          {
            "name": "Considering alternatives",
            "items": [
              "When a message goes unanswered, I consider another explanation.",
              "When certain I am right, I look for a counterexample.",
              "In a disagreement, I try to restate the other person's reasoning.",
              "After a poor first impression, I watch a few more times.",
              "When it all seems to be their fault, I think about my part."
            ]
          },
          {
            "name": "Revising my view",
            "items": [
              "When uncertain, I name the missing information.",
              "When new evidence surprises me, I revisit my first judgment.",
              "I compare outcomes with my earlier predictions.",
              "When I find I was wrong, I say so plainly.",
              "Before a big decision, I write down what would show I was mistaken."
            ]
          }
        ]
      },
      {
        "group": 2,
        "title": "How I look after myself",
        "axes": [
          {
            "name": "Everyday care",
            "items": [
              "I eat at regular times even when I'm busy.",
              "I go for a walk outside when I have time during the day.",
              "I go to bed at about the same time.",
              "After sitting for a long time, I get up for some water.",
              "When I don't feel well, I rest early."
            ]
          },
          {
            "name": "Reaching out",
            "items": [
              "When I feel bad, I tell someone I trust.",
              "When I need help, I say what I'd like the person to do.",
              "When I can't manage alone, I look up where to get help.",
              "When I want company, I ask someone to meet up.",
              "When someone I trust asks how I am, I answer honestly."
            ]
          },
          {
            "name": "Being kind to myself",
            "items": [
              "When something goes wrong, I talk to myself as I would to a friend.",
              "When I'm tired, I let myself do less.",
              "At the end of the day, I remember what I got done.",
              "After a mistake, I think about what to do next time.",
              "When someone praises me, I say thank you and don't brush it off."
            ]
          }
        ]
      },
      {
        "group": 9,
        "title": "How I deal with money",
        "axes": [
          {
            "name": "Before spending",
            "items": [
              "I wait a day before buying something I hadn't planned.",
              "When something is on sale, I ask whether I needed it anyway.",
              "I check the total with shipping before I pay.",
              "Before a big purchase, I compare two or three places.",
              "When I'm feeling low, I stay off shopping sites."
            ]
          },
          {
            "name": "Keeping track",
            "items": [
              "I check how much I spent this week.",
              "Before a subscription renews, I ask whether I still use it.",
              "When money comes in, I set aside fixed costs first.",
              "I check my account balance regularly.",
              "After a big expense, I adjust my plans for the month."
            ]
          },
          {
            "name": "Talking about money",
            "items": [
              "I mention my budget before going out with friends.",
              "When costs are shared, I explain how we'll split them.",
              "When money is tight, I tell the people who need to know.",
              "When I lend money, I first agree on when it will be paid back.",
              "When a price doesn't seem right, I ask about it."
            ]
          }
        ]
      },
      {
        "group": 11,
        "title": "Where my curiosity goes",
        "axes": [
          {
            "name": "Noticing",
            "items": [
              "On my way somewhere, I notice something I hadn't seen before.",
              "When I hear a word I don't know, I look it up.",
              "I stop to look at an interesting sign or menu.",
              "When I pass flowers and trees, I notice how they've changed.",
              "On the train or bus, I put my phone down and look outside."
            ]
          },
          {
            "name": "Trying things",
            "items": [
              "I order a dish I've never had.",
              "In my free time, I do something just for its own sake.",
              "I play a round of a new game before I judge it.",
              "When I see an interesting way to make something, I try it myself.",
              "In a familiar area, I turn down a street I've never taken."
            ]
          },
          {
            "name": "Sharing",
            "items": [
              "When I find something interesting, I tell someone.",
              "When people mention a hobby, I ask one more question.",
              "After a book, film or show, I talk about it with someone.",
              "When I learn something new, I teach it to someone.",
              "I try what a friend recommends and tell them what I thought."
            ]
          }
        ]
      }
    ],
    "actions": [
      "Keep a frequent habit",
      "Try a less frequent habit",
      "Another idea"
    ]
  },
  "ja": {
    "mode": "多面チェック",
    "question": "この2週間でどのくらいありましたか？",
    "na": "該当なし",
    "report": "結果を見る",
    "review": "回答を確認",
    "rate": "よくある / 該当項目",
    "empty": "該当する場面なし",
    "pick": "試したいことを一つ選ぶ",
    "goal": "次に試したいこと",
    "selected": "選択済み",
    "privacy": "頻度は評価ではありません。閉じると回答は消えます。",
    "restart": "やり直す",
    "required": "該当する場面に一つ以上回答してください。",
    "edit": "回答を修正",
    "plan": "選んだ行動",
    "note": "独自の振り返りで、検証済みの尺度ではありません。",
    "summary": ["この2週間でいちばん多かったのは、{names}です。", "少なめだったのは、{names}です。ここからひとつ選んで試してみましょう。", "どの面も同じくらいで、特に多いものも少ないものもありませんでした。"],
    "sets": [
      {
        "group": 1,
        "title": "パートナーとの対話",
        "axes": [
          {
            "name": "希望を伝える",
            "items": [
              "会いたい時は具体的な時間を伝える。",
              "不満の理由を具体的に話す。",
              "聞いてほしい時は先に伝える。",
              "予定が変わったとき、自分の気持ちを伝える。",
              "話したくないときは、黙りこまずにそう伝える。"
            ]
          },
          {
            "name": "聞く姿勢",
            "items": [
              "相手が話し終わるまで待つ。",
              "わからない時は意味を尋ねる。",
              "助言が必要か先に聞く。",
              "相手が話しているときは、スマホを脇に置く。",
              "聞き終えたら、自分の言葉で言い直して確かめる。"
            ]
          },
          {
            "name": "仲直り",
            "items": [
              "言い争いが激しくなると休憩を提案する。",
              "落ち着いた後に話し合いを提案する。",
              "約束がどうなったか振り返る。",
              "きつい言い方をしたら、自分から謝る。",
              "言い争いでは、目の前の一件だけを話す。"
            ]
          }
        ]
      },
      {
        "group": 5,
        "title": "人との境界線",
        "axes": [
          {
            "name": "余裕の確認",
            "items": [
              "手伝う前に予定を確認する。",
              "依頼にかかる時間を見積もる。",
              "疲れた時は新しい予定を見直す。",
              "予定が詰まった週は、一晩空けておく。",
              "引き受けて無理だと感じたら、早めに伝える。"
            ]
          },
          {
            "name": "断り方",
            "items": [
              "難しい時は今回は無理と伝える。",
              "急かされても考える時間を求める。",
              "手伝える範囲を伝える。",
              "断るときは短く伝え、別の理由を作らない。",
              "何度頼まれても、同じ返事をくり返す。"
            ]
          },
          {
            "name": "互いの尊重",
            "items": [
              "断られたら追及をやめる。",
              "個人的な会話を転送する前に許可を取る。",
              "予定が変わったら相手に知らせる。",
              "急に訪ねたいときは、先に都合を聞く。",
              "個人的な話では、相手が話したいか気にかける。"
            ]
          }
        ]
      },
      {
        "group": 8,
        "title": "忙しい日の切り替え",
        "axes": [
          {
            "name": "負担に気づく",
            "items": [
              "忙しい時に体の緊張を確認する。",
              "イライラした時は直前の出来事を振り返る。",
              "集中が切れたら休憩が必要か考える。",
              "肩がこわばったら、手を止めて体を動かす。",
              "一日の終わりに、何に一番疲れたか考える。"
            ]
          },
          {
            "name": "小休憩",
            "items": [
              "作業の間に余白を作る。",
              "食事中は作業を中断する。",
              "長く座ったら姿勢を変える。",
              "用事で出かけるときは、10分余裕をみる。",
              "画面を長く見たら、遠くに目を向ける。"
            ]
          },
          {
            "name": "就寝前の切り替え",
            "items": [
              "寝る前に残った用事を書き出す。",
              "就寝時は不要な通知を切る。",
              "慣れた習慣で一日を終える。",
              "寝る30分前に、部屋の明かりを落とす。",
              "横になったら、スマホを手の届かない所に置く。"
            ]
          }
        ]
      },
      {
        "group": 6,
        "title": "仕事のペース",
        "axes": [
          {
            "name": "優先順位",
            "items": [
              "始業前に最優先の仕事を一つ選ぶ。",
              "急な仕事が入ったら延期できるものを確認する。",
              "仕事を受けたら期限を確認する。",
              "やることが多すぎるときは、まず一つ減らす。",
              "時間を見積もるとき、少し余裕を入れる。"
            ]
          },
          {
            "name": "連携",
            "items": [
              "最終提出の担当を確認する。",
              "作業が止まったら早めに関係者に伝える。",
              "会議の終わりに次の行動を確認する。",
              "引き継ぐとき、どこまで済んだか書いておく。",
              "手伝ってもらったら、何が助かったか伝えて礼を言う。"
            ]
          },
          {
            "name": "仕事の区切り",
            "items": [
              "退勤前に明日の最初の作業をメモする。",
              "休憩中は急ぎでない仕事の通知を切る。",
              "残業した日は理由を振り返る。",
              "ひと仕事終えたら、次に直したい点をメモする。",
              "終業間際には、大きな仕事を新しく始めない。"
            ]
          }
        ]
      },
      {
        "group": 3,
        "title": "感情が高まったときの対応",
        "axes": [
          {
            "name": "サインに気づく",
            "items": [
              "いら立つとき、体のどこに力が入るか意識する。",
              "気分が急に変わったら、直前の出来事を振り返る。",
              "つらいとき、気持ちを言葉にしてみる。",
              "早口になったとき、いら立っていると気づく。",
              "食欲が変わったら、最近の気分を振り返る。"
            ]
          },
          {
            "name": "ひと息つく",
            "items": [
              "傷つくメッセージには、少し待ってから返信する。",
              "口論で声が大きくなると、話す速度を落とす。",
              "頭が混乱したら、静かな場所で少し過ごす。",
              "怒りそうなときは、水を飲むか少し歩く。",
              "胸がざわつくときは、ゆっくり何度か呼吸する。"
            ]
          },
          {
            "name": "後から振り返る",
            "items": [
              "落ち着いてから、何が一番必要だったか考える。",
              "気持ちが和らいだら、何が役立ったか振り返る。",
              "言い方を後悔したら、別の伝え方を考える。",
              "落ち着いてから、起きたことを書き出す。",
              "気持ちがおさまったら、相手にそのときの気持ちを話す。"
            ]
          }
        ]
      },
      {
        "group": 4,
        "title": "家族との相談のしかた",
        "axes": [
          {
            "name": "希望を伝える",
            "items": [
              "家族の予定を決める前に、都合のよい時間を伝える。",
              "家族に頼むとき、何を手伝ってほしいか具体的に伝える。",
              "一人の時間が必要なとき、家族に伝える。",
              "家事がつらいときは、そう口に出す。",
              "自分にとって大事な日は、前もって家族に伝える。"
            ]
          },
          {
            "name": "相手を理解する",
            "items": [
              "家族と意見が違うとき、相手が大事にしたいことを聞く。",
              "家族が不満を話すとき、最後まで聞く。",
              "皆の予定を決めるとき、まだ話していない家族にも聞く。",
              "家族が「疲れた」と言ったら、今日のことを聞く。",
              "意見が違うとき、まず家族の考えを言い直してみる。"
            ]
          },
          {
            "name": "約束を実行する",
            "items": [
              "分担を決めた後、誰が何をするか確認する。",
              "家族との約束を守れないときは、前もって知らせる。",
              "分担を試した後、見直す必要があるか聞く。",
              "決めたことを、家族みんなが見える所に書く。",
              "家族が約束を守ったら、ありがとうと言う。"
            ]
          }
        ]
      },
      {
        "group": 7,
        "title": "目標を習慣にする工夫",
        "axes": [
          {
            "name": "始め方",
            "items": [
              "大きな目標を今日できる一つの行動に分ける。",
              "新しい習慣を始めるきっかけを決める。",
              "練習の前に必要な物を手元に置く。",
              "始める前に、どこでするか決めておく。",
              "最初の一週間は、目標を低めにする。"
            ]
          },
          {
            "name": "続け方",
            "items": [
              "時間がない日は短い練習に切り替える。",
              "練習が終わったら記録を残す。",
              "集中しにくいとき、気が散るものを一つ遠ざける。",
              "新しい習慣を、いつもの習慣のすぐ後に置く。",
              "できた日は、自分に小さなごほうびを用意する。"
            ]
          },
          {
            "name": "再開の工夫",
            "items": [
              "中断した後、どこでつまずいたか考える。",
              "予定を逃したら、再開する時間を決める。",
              "何度も続かないときは難易度を調整する。",
              "数日休んだら、一番簡単な一歩から再開する。",
              "一度途切れても、それまでの練習は無駄でないと思い出す。"
            ]
          }
        ]
      },
      {
        "group": 10,
        "title": "自分の判断を確かめる方法",
        "axes": [
          {
            "name": "事実の確認",
            "items": [
              "人づてに聞いたとき、元の言葉を尋ねる。",
              "相手の意図を推測するとき、実際に見たことを思い出す。",
              "驚くような数字を見たら出典を確認する。",
              "転送する前に、いつの情報か確かめる。",
              "人と議論するとき、事実と意見を分ける。"
            ]
          },
          {
            "name": "別の見方",
            "items": [
              "返信がないとき、別の理由も考える。",
              "自分が正しいと確信したとき、反例を探す。",
              "意見が割れたら相手の理由を自分の言葉で言い直す。",
              "第一印象がよくなくても、何度か様子を見る。",
              "全部相手のせいだと思うとき、自分の側も考える。"
            ]
          },
          {
            "name": "判断の見直し",
            "items": [
              "迷ったら足りない情報を言葉にする。",
              "予想外の情報を得たら最初の判断を見直す。",
              "結果が出たら以前の予想と比べる。",
              "間違いに気づいたら、そのまま認める。",
              "大事な決定の前に、どうなったら見込み違いかを書く。"
            ]
          }
        ]
      },
      {
        "group": 2,
        "title": "自分をどういたわっている？",
        "axes": [
          {
            "name": "毎日のケア",
            "items": [
              "忙しいときも、決まった時間に食事をとる。",
              "日中に時間があれば、外を少し歩く。",
              "だいたい同じ時間に布団に入る。",
              "長く座っていたら、立って水をくみに行く。",
              "体調がよくない日は、早めに休む。"
            ]
          },
          {
            "name": "人に頼る",
            "items": [
              "つらいとき、信頼できる人に話す。",
              "手伝ってほしいとき、何をしてほしいか伝える。",
              "ひとりで抱えきれないとき、相談できる場所を調べる。",
              "誰かといたいときは、自分から誘う。",
              "信頼できる人に「元気？」と聞かれたら、正直に答える。"
            ]
          },
          {
            "name": "自分にやさしく",
            "items": [
              "うまくいかなかったとき、友だちを励ますように自分に声をかける。",
              "疲れているとき、やることを減らしてもいいことにする。",
              "一日の終わりに、できたことを思い出す。",
              "失敗したら、次はどうするかを考える。",
              "ほめられたら、否定せずに「ありがとう」と言う。"
            ]
          }
        ]
      },
      {
        "group": 9,
        "title": "お金とのつきあい方",
        "axes": [
          {
            "name": "使う前に",
            "items": [
              "予定になかった物は、1日おいてから買う。",
              "セールを見たら、もともと必要だったか考える。",
              "支払う前に、送料を含めた合計を確かめる。",
              "大きな買い物の前に、二、三の店を比べる。",
              "気分が沈んでいるときは、通販サイトを見ないでおく。"
            ]
          },
          {
            "name": "把握する",
            "items": [
              "今週いくら使ったかを確かめる。",
              "サブスクの更新前に、まだ使うか考える。",
              "お金が入ったら、先に固定費を取り分ける。",
              "口座の残高を定期的に確かめる。",
              "大きな出費のあと、その月の予定を調整する。"
            ]
          },
          {
            "name": "お金の話をする",
            "items": [
              "友だちと出かける前に、予算を伝える。",
              "割り勘のとき、分け方を自分から説明する。",
              "お金に余裕がないとき、必要な人に伝える。",
              "お金を貸すときは、いつ返すかを先に決める。",
              "値段に納得できないときは、聞いてみる。"
            ]
          }
        ]
      },
      {
        "group": 11,
        "title": "わたしの好奇心はどこへ？",
        "axes": [
          {
            "name": "身近に気づく",
            "items": [
              "道を歩きながら、今まで気づかなかったものに目をとめる。",
              "知らない言葉を聞いたら、意味を調べる。",
              "おもしろい看板やメニューがあれば、立ち止まって見る。",
              "花や木のそばを通るとき、変化に目をとめる。",
              "電車やバスでは、スマホを置いて外を見る。"
            ]
          },
          {
            "name": "やってみる",
            "items": [
              "食べたことのない料理を注文する。",
              "空いた時間に、結果を気にしないことをする。",
              "初めてのゲームは、まず一度遊んでみる。",
              "気になる作り方を見つけたら、自分で一度やってみる。",
              "よく行く街で、通ったことのない道に入ってみる。"
            ]
          },
          {
            "name": "分かち合う",
            "items": [
              "おもしろいことを見つけたら、誰かに話す。",
              "人が趣味の話をしたら、もうひとつ質問する。",
              "作品を見終わったら、感想を誰かと話す。",
              "新しく覚えたことを、人に教える。",
              "友だちのおすすめを試して、感想を伝える。"
            ]
          }
        ]
      }
    ],
    "actions": [
      "よくすることを続ける",
      "少ない行動を試す",
      "別の候補"
    ]
  },
  "ko": {
    "mode": "다면 점검",
    "question": "지난 2주간 얼마나 자주 그랬나요?",
    "na": "해당 없음",
    "report": "결과 보기",
    "review": "답변 확인",
    "rate": "자주 / 해당 문항",
    "empty": "해당 상황 없음",
    "pick": "연습할 한 가지를 고르세요",
    "goal": "다음에 해 볼 일",
    "selected": "선택됨",
    "privacy": "빈도는 평가가 아닙니다. 닫으면 답변이 지워집니다.",
    "restart": "다시 시작",
    "required": "해당하는 상황에 하나 이상 답해 주세요.",
    "edit": "답변 수정",
    "plan": "선택한 행동",
    "note": "검증된 척도가 아닌 자체 성찰 활동입니다.",
    "summary": ["지난 2주 동안 가장 많이 한 것은 {names}이에요.", "비교적 적게 한 것은 {names}이에요. 여기서 하나를 골라 해 봐도 좋아요.", "여러 면이 비슷해서 특별히 많거나 적은 것은 없어요."],
    "sets": [
      {
        "group": 1,
        "title": "연인과의 소통",
        "axes": [
          {
            "name": "욕구 표현",
            "items": [
              "만나고 싶을 때 구체적인 시간을 제안한다.",
              "속상하면 그 이유를 구체적으로 말한다.",
              "그냥 들어 주길 원하면 미리 말한다.",
              "계획이 바뀌면 내 기분을 말한다.",
              "말하고 싶지 않을 때는 입을 닫지 않고 그렇게 말한다."
            ]
          },
          {
            "name": "경청",
            "items": [
              "상대가 말을 마칠 때까지 기다린다.",
              "이해가 안 되면 뜻을 다시 묻는다.",
              "조언하기 전에 필요한지 묻는다.",
              "상대가 속마음을 말할 때 휴대폰을 치워 둔다.",
              "다 듣고 나서 내 말로 다시 정리해 본다."
            ]
          },
          {
            "name": "갈등 회복",
            "items": [
              "언쟁이 격해지면 잠시 쉬자고 한다.",
              "진정한 뒤 다시 대화하자고 한다.",
              "약속이 잘 지켜졌는지 돌아본다.",
              "심한 말을 했으면 내가 먼저 사과한다.",
              "다툴 때는 눈앞의 한 가지 일만 이야기한다."
            ]
          }
        ]
      },
      {
        "group": 5,
        "title": "나의 대인관계 경계",
        "axes": [
          {
            "name": "여유 확인",
            "items": [
              "돕기로 하기 전에 일정을 확인한다.",
              "부탁받은 일에 걸릴 시간을 가늠한다.",
              "피곤하면 새 약속을 다시 생각한다.",
              "한 주가 너무 빡빡하면 하루 저녁은 비워 둔다.",
              "수락한 일이 무리다 싶으면 일찍 말한다."
            ]
          },
          {
            "name": "거절하기",
            "items": [
              "어려울 때는 이번엔 안 된다고 말한다.",
              "재촉받으면 생각할 시간을 요청한다.",
              "도울 수 있는 범위를 말한다.",
              "거절할 때 짧게 말하고 핑계를 만들지 않는다.",
              "거듭 부탁받아도 같은 대답을 한다."
            ]
          },
          {
            "name": "상호 존중",
            "items": [
              "거절하면 더 묻지 않는다.",
              "개인 메시지를 전달하기 전에 동의를 구한다.",
              "약속이 바뀌면 먼저 알린다.",
              "갑자기 찾아가고 싶으면 먼저 괜찮은지 묻는다.",
              "사적인 이야기에서는 상대가 말하고 싶은지 살핀다."
            ]
          }
        ]
      },
      {
        "group": 8,
        "title": "바쁜 날의 회복",
        "axes": [
          {
            "name": "부담 인식",
            "items": [
              "바쁠 때 몸의 긴장을 살핀다.",
              "짜증이 날 때 직전 상황을 돌아본다.",
              "집중이 안 되면 휴식이 필요한지 살핀다.",
              "어깨가 뻣뻣하면 멈추고 몸을 움직인다.",
              "하루가 끝나면 무엇이 가장 힘들었는지 생각한다."
            ]
          },
          {
            "name": "짧은 휴식",
            "items": [
              "일 사이에 여유를 둔다.",
              "식사 때 하던 일을 내려놓는다.",
              "오래 앉은 뒤 자세를 바꾼다.",
              "볼일을 보러 갈 때 10분 여유를 둔다.",
              "화면을 오래 봤으면 먼 곳을 본다."
            ]
          },
          {
            "name": "잠자리 준비",
            "items": [
              "자기 전 남은 일을 적어 둔다.",
              "자기 전 불필요한 알림을 끈다.",
              "익숙한 습관으로 하루를 마무리한다.",
              "자기 30분 전에 조명을 어둡게 한다.",
              "누우면 휴대폰을 손이 닿지 않는 곳에 둔다."
            ]
          }
        ]
      },
      {
        "group": 6,
        "title": "나의 업무 리듬",
        "axes": [
          {
            "name": "우선순위",
            "items": [
              "일을 시작하기 전 가장 중요한 일을 정한다.",
              "새 업무가 들어오면 미룰 일을 확인한다.",
              "새 일을 맡으면 기한을 확인한다.",
              "할 일이 너무 많으면 먼저 하나를 뺀다.",
              "시간을 어림잡을 때 조금 여유를 둔다."
            ]
          },
          {
            "name": "협업",
            "items": [
              "최종 제출 담당자를 확인한다.",
              "문제가 생기면 동료에게 바로 알린다.",
              "회의가 끝날 때 다음 단계를 확인한다.",
              "일을 넘길 때 어디까지 했는지 적어 둔다.",
              "동료가 도와주면 무엇이 고마운지 콕 집어 말한다."
            ]
          },
          {
            "name": "업무 마무리",
            "items": [
              "퇴근 전 내일 첫 업무를 적는다.",
              "쉴 때 급하지 않은 업무 알림을 끈다.",
              "초과 근무를 한 날에는 원인을 돌아본다.",
              "일을 끝낸 뒤 고칠 점을 적어 둔다.",
              "퇴근이 가까우면 큰일을 새로 시작하지 않는다."
            ]
          }
        ]
      },
      {
        "group": 3,
        "title": "감정이 커질 때 나의 반응",
        "axes": [
          {
            "name": "신호 알아차리기",
            "items": [
              "마음이 불편할 때 몸 어디에 힘이 들어가는지 살핀다.",
              "기분이 갑자기 바뀌면 직전에 있었던 일을 돌아본다.",
              "힘들 때 그 감정에 이름을 붙여 본다.",
              "말이 빨라지면 내가 짜증이 났다는 걸 안다.",
              "입맛이 달라지면 요즘 기분을 돌아본다."
            ]
          },
          {
            "name": "잠시 멈추기",
            "items": [
              "상처 주는 메시지를 받으면 잠시 뒤에 답한다.",
              "논쟁 중 목소리가 커지면 말의 속도를 늦춘다.",
              "생각이 복잡하면 조용한 곳에서 잠시 머문다.",
              "화가 나려 하면 먼저 물을 마시거나 조금 걷는다.",
              "마음이 불안하면 천천히 몇 번 숨을 쉰다."
            ]
          },
          {
            "name": "나중에 돌아보기",
            "items": [
              "진정한 뒤 당시 가장 필요했던 것을 생각한다.",
              "마음이 풀리면 무엇이 도움이 됐는지 살핀다.",
              "한 말이 후회되면 다른 표현을 생각해 본다.",
              "마음이 가라앉으면 있었던 일을 적어 본다.",
              "감정이 지나간 뒤 상대에게 그때 기분을 말한다."
            ]
          }
        ]
      },
      {
        "group": 4,
        "title": "가족과 상의하는 방식",
        "axes": [
          {
            "name": "기대 표현하기",
            "items": [
              "가족 일정을 정하기 전에 가능한 시간을 알린다.",
              "가족에게 도움을 청할 때 필요한 일을 구체적으로 말한다.",
              "혼자만의 시간이 필요하면 가족에게 말한다.",
              "집안일이 벅차면 벅차다고 말한다.",
              "나에게 중요한 날은 가족에게 미리 알린다."
            ]
          },
          {
            "name": "서로 이해하기",
            "items": [
              "의견이 다를 때 상대가 중요하게 여기는 것을 묻는다.",
              "가족이 불만을 이야기할 때 끝까지 듣는다.",
              "가족 일정을 정할 때 아직 말하지 않은 사람의 의견도 묻는다.",
              "가족이 피곤하다고 하면 오늘 무슨 일이 있었는지 묻는다.",
              "의견이 다르면 먼저 가족의 생각을 되짚어 말한다."
            ]
          },
          {
            "name": "약속 실천하기",
            "items": [
              "분담을 정한 뒤 각자 맡은 일을 확인한다.",
              "가족과의 약속을 지키기 어려우면 미리 알린다.",
              "역할을 나눠 해 본 뒤 조정이 필요한지 묻는다.",
              "정한 일을 온 가족이 볼 수 있는 곳에 적는다.",
              "가족이 약속을 지키면 고맙다고 말한다."
            ]
          }
        ]
      },
      {
        "group": 7,
        "title": "목표를 습관으로 만드는 방법",
        "axes": [
          {
            "name": "시작하기",
            "items": [
              "큰 목표를 오늘 할 수 있는 행동 하나로 나눈다.",
              "새 습관을 시작할 일정한 계기를 정한다.",
              "연습 전에 필요한 것을 손이 닿는 곳에 둔다.",
              "시작하기 전에 어디서 할지 정해 둔다.",
              "첫 주에는 목표를 조금 낮게 잡는다."
            ]
          },
          {
            "name": "이어 가기",
            "items": [
              "시간이 부족하면 짧게라도 연습한다.",
              "연습을 마치면 완료 기록을 남긴다.",
              "집중이 안 되면 방해 요소 하나를 치운다.",
              "새 습관을 이미 있는 습관 바로 뒤에 붙인다.",
              "해낸 날에는 나에게 작은 상을 준다."
            ]
          },
          {
            "name": "다시 시작하기",
            "items": [
              "중단한 뒤 어디서 막혔는지 살핀다.",
              "계획을 한 번 놓치면 다시 시작할 시간을 정한다.",
              "여러 번 실패하면 목표의 난이도를 조절한다.",
              "며칠 쉬었으면 가장 쉬운 단계부터 다시 한다.",
              "한 번 빠져도 그동안의 연습은 남아 있다고 되새긴다."
            ]
          }
        ]
      },
      {
        "group": 10,
        "title": "내 판단을 점검하는 방법",
        "axes": [
          {
            "name": "사실 확인",
            "items": [
              "전해 들은 이야기라면 원래 표현을 묻는다.",
              "상대 의도를 짐작할 때 실제로 본 것을 떠올린다.",
              "놀라운 수치를 보면 출처를 확인한다.",
              "소식을 전달하기 전에 언제 나온 것인지 확인한다.",
              "논쟁할 때 사실과 의견을 나눈다."
            ]
          },
          {
            "name": "다른 해석 찾기",
            "items": [
              "답장이 없을 때 다른 이유도 생각한다.",
              "내가 옳다고 확신할 때 반례를 찾아본다.",
              "의견이 갈릴 때 상대의 이유를 내 말로 다시 설명해 본다.",
              "첫인상이 안 좋아도 몇 번 더 지켜본다.",
              "다 상대 탓 같을 때 내 몫도 생각해 본다."
            ]
          },
          {
            "name": "판단 수정하기",
            "items": [
              "확신이 없을 때 부족한 정보가 무엇인지 말해 본다.",
              "새 정보가 예상과 다르면 처음 판단을 다시 살핀다.",
              "결과가 나오면 이전 예상과 비교한다.",
              "내가 틀린 걸 알면 그대로 인정한다.",
              "중요한 결정 전에 어떤 경우가 잘못 본 것인지 적어 둔다."
            ]
          }
        ]
      },
      {
        "group": 2,
        "title": "나를 어떻게 돌보고 있을까",
        "axes": [
          {
            "name": "일상 돌봄",
            "items": [
              "바쁠 때도 제때 식사한다.",
              "낮에 시간이 나면 밖에 나가 걷는다.",
              "비슷한 시간에 잠자리에 든다.",
              "오래 앉아 있었으면 일어나 물을 뜨러 간다.",
              "몸이 안 좋으면 일찍 쉰다."
            ]
          },
          {
            "name": "도움 청하기",
            "items": [
              "마음이 힘들 때 믿는 사람에게 말한다.",
              "도움이 필요할 때 무엇을 해 주면 좋을지 말한다.",
              "혼자 감당하기 어려울 때 도움받을 곳을 찾아본다.",
              "함께 있고 싶으면 먼저 만나자고 한다.",
              "믿는 사람이 잘 지내냐고 물으면 솔직하게 답한다."
            ]
          },
          {
            "name": "나에게 다정하기",
            "items": [
              "일이 잘 안됐을 때 친구를 위로하듯 나에게 말한다.",
              "지쳤을 때는 조금 덜 해도 된다고 허락한다.",
              "하루가 끝날 때 해낸 일을 떠올린다.",
              "실수한 뒤에는 다음에 어떻게 할지 생각한다.",
              "칭찬을 들으면 부인하지 않고 고맙다고 한다."
            ]
          }
        ]
      },
      {
        "group": 9,
        "title": "나는 돈을 어떻게 대할까",
        "axes": [
          {
            "name": "쓰기 전에",
            "items": [
              "계획에 없던 물건은 하루 뒤에 산다.",
              "할인을 보면 원래 필요했던 것인지 생각한다.",
              "결제하기 전에 배송비를 포함한 총액을 확인한다.",
              "큰 물건을 사기 전에 두세 곳을 비교한다.",
              "기분이 가라앉았을 때는 쇼핑몰을 보지 않는다."
            ]
          },
          {
            "name": "파악하기",
            "items": [
              "이번 주에 얼마를 썼는지 확인한다.",
              "구독이 갱신되기 전에 아직 쓰는지 생각한다.",
              "돈이 들어오면 고정 지출부터 떼어 둔다.",
              "통장 잔액을 주기적으로 확인한다.",
              "큰돈을 쓴 뒤에는 그달 계획을 조정한다."
            ]
          },
          {
            "name": "돈 이야기하기",
            "items": [
              "친구와 돈을 쓰기 전에 내 예산을 말한다.",
              "비용을 나눌 때 어떻게 계산할지 먼저 설명한다.",
              "여유가 없을 때 알아야 할 사람에게 말한다.",
              "돈을 빌려줄 때 언제 갚을지 먼저 정한다.",
              "가격이 맞지 않는 것 같으면 물어본다."
            ]
          }
        ]
      },
      {
        "group": 11,
        "title": "내 호기심은 어디로 향할까",
        "axes": [
          {
            "name": "주변 살피기",
            "items": [
              "길을 걸으며 전에 못 본 것을 하나 눈여겨본다.",
              "모르는 단어를 들으면 뜻을 찾아본다.",
              "재미있는 간판이나 메뉴가 있으면 멈춰 서서 본다.",
              "꽃과 나무 옆을 지날 때 달라진 점을 살핀다.",
              "버스나 전철에서 휴대폰을 내려놓고 창밖을 본다."
            ]
          },
          {
            "name": "해 보기",
            "items": [
              "안 먹어 본 음식을 주문한다.",
              "여유가 있을 때 결과를 바라지 않는 일을 한다.",
              "처음 보는 게임은 일단 한 판 해 본다.",
              "재미있는 방법을 보면 직접 한번 해 본다.",
              "자주 가는 동네에서 안 가 본 길로 들어가 본다."
            ]
          },
          {
            "name": "나누기",
            "items": [
              "재미있는 걸 발견하면 다른 사람에게 이야기한다.",
              "누가 취미 이야기를 하면 질문을 하나 더 한다.",
              "작품을 보고 나면 누군가와 감상을 나눈다.",
              "새로 배운 것을 다른 사람에게 가르쳐 준다.",
              "친구가 추천한 것을 해 보고 느낀 점을 말한다."
            ]
          }
        ]
      }
    ],
    "actions": [
      "자주 하는 일 유지하기",
      "덜 하는 일 시도하기",
      "다른 제안"
    ]
  }
};
