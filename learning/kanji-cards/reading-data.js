// Reading practice: short passages with questions. Written for this app.
// { level, title, text, en (translation), questions: [[question, answer, [3 wrong answers], English note]] }
// N5/N4 follow the official short-passage format (about 80 and 100-200 characters, words spaced out).
// [漢字|かんじ] shows furigana; used for kanji above the passage level.
const READING = [
{
  level: 5, title: "メモ",
  text: "キムさんへ\nあしたの 十時に えきの 前で [会|あ]いましょう。いっしょに [昼|ひる]ごはんを 食べてから、えいがを 見ます。\nたなか",
  en: "To Kim: Let's meet in front of the station at ten tomorrow. We'll have lunch together and then see a movie. — Tanaka",
  questions: [
    ["キムさんは あした 何時に どこへ 行きますか。", "十時に えきの 前へ 行きます。", ["十時に えいがかんへ 行きます。", "[昼|ひる]に えきの 前へ 行きます。", "[昼|ひる]に たなかさんの [家|いえ]へ 行きます。"], "Where and when does Kim go tomorrow? To the front of the station at ten."],
  ],
},
{
  level: 5, title: "[日記|にっき]",
  text: "きのうは 雨でした。わたしは うちで 本を 読みました。[夜|よる]、友だちから 電話が ありました。あしたは 友だちと 山へ 行きます。",
  en: "Yesterday it rained. I read a book at home. In the evening a friend called me. Tomorrow I'm going to the mountains with my friend.",
  questions: [
    ["この人は あした 何を しますか。", "友だちと 山へ 行きます。", ["うちで 本を 読みます。", "友だちに 電話を します。", "一人で 山へ 行きます。"], "What will this person do tomorrow? Go to the mountains with a friend."],
  ],
},
{
  level: 5, title: "学校の お[知|し]らせ",
  text: "学生の みなさんへ\n[来週|らいしゅう]の [月曜日|げつようび]は 休みです。[火曜日|かようび]は 九時から 日本語の テストが あります。えんぴつを もって きて ください。",
  en: "To all students: Next Monday is a holiday. On Tuesday there is a Japanese test from nine. Please bring a pencil.",
  questions: [
    ["[火曜日|かようび]に 学生は 何を しますか。", "九時から テストを うけます。", ["学校を 休みます。", "九時に えんぴつを [買|か]います。", "九時まで 日本語を べんきょうします。"], "What do students do on Tuesday? Take a test from nine."],
  ],
},
{
  level: 5, title: "わたしの かぞく",
  text: "わたしは 父と 母と あにの 四人かぞくです。あには 大学生で、今 [東京|とうきょう]に すんで います。毎年 八月に [家|いえ]に かえって きます。",
  en: "There are four of us in my family: my father, my mother, my older brother and me. My brother is a university student and lives in Tokyo now. He comes home every August.",
  questions: [
    ["この人の あには 今 どこに いますか。", "[東京|とうきょう]に います。", ["外国に います。", "この人の [家|いえ]に います。", "大学の 先生の [家|いえ]に います。"], "Where is the older brother now? In Tokyo."],
    ["あには いつ [家|いえ]に かえって きますか。", "毎年 八月に", ["毎月", "[毎週|まいしゅう] [土曜日|どようび]に", "毎年 一月に"], "When does he come home? Every August."],
  ],
},
{
  level: 5, title: "かいもの",
  text: "わたしは きのう デパートへ 行きました。白い シャツを 一まい [買|か]いました。二千円でした。それから、本やさんで 日本語の 本を [買|か]いました。",
  en: "Yesterday I went to a department store. I bought one white shirt. It was 2,000 yen. Then I bought a Japanese book at a bookshop.",
  questions: [
    ["この人は きのう 何を [買|か]いましたか。", "シャツと 本", ["シャツだけ", "本だけ", "くつと 本"], "What did this person buy? A shirt and a book."],
  ],
},
{
  level: 4, title: "パーティー",
  text: "マリアさん\nあしたの パーティーですが、わたしは 仕事が 終わってから 行くので、七時ごろに なると 思います。先に 始めて いて ください。飲み物を 買って 行きますね。\nけん",
  en: "Maria, about tomorrow's party: I'll come after work, so I think I'll get there around seven. Please start without me. I'll bring some drinks. — Ken",
  questions: [
    ["けんさんは どうして おそく 行きますか。", "仕事が 終わってから 行くから", ["パーティーが 七時に 始まるから", "飲み物を 作るから", "マリアさんの 家が [遠|とお]いから"], "Why will Ken be late? He's coming after work."],
  ],
},
{
  level: 4, title: "図書館の お知らせ",
  text: "図書館の お知らせ\n来月から、月曜日は 休みに なります。[火曜日|かようび]から 金曜日は 朝 九時から 夜 八時まで、土曜日と 日曜日は 朝 十時から 夕方 五時まで 開いて います。",
  en: "Library notice: From next month the library is closed on Mondays. Tuesday to Friday it is open 9am to 8pm, and Saturday and Sunday 10am to 5pm.",
  questions: [
    ["来月から、図書館が 休みの 日は 何曜日ですか。", "月曜日", ["日曜日", "土曜日", "金曜日"], "Which day is it closed? Monday."],
    ["来月の 土曜日の 夜 七時に 図書館へ 行きました。どう なりますか。", "[閉|し]まって いて、入れません。", ["開いて います。", "八時まで 入れます。", "九時まで 入れます。"], "What happens at 7pm on a Saturday? It's closed: weekends end at 5pm."],
  ],
},
{
  level: 4, title: "ひっこし",
  text: "先月、駅の 近くの アパートに ひっこしました。前の アパートより せまいですが、駅まで 歩いて 五分なので、とても [便利|べんり]です。でも、近くに [公園|こうえん]が ないのは 少し ざんねんです。",
  en: "Last month I moved to an apartment near the station. It's smaller than my old one, but it's a five-minute walk to the station, so it's very convenient. But it's a bit of a shame there's no park nearby.",
  questions: [
    ["新しい アパートは どうですか。", "前より せまいですが、[便利|べんり]です。", ["前より 広くて、[便利|べんり]です。", "前より せまくて、[不便|ふべん]です。", "前より 広いですが、[不便|ふべん]です。"], "What is the new apartment like? Smaller than before, but convenient."],
    ["この人が ざんねんだと 思って いる ことは 何ですか。", "近くに [公園|こうえん]が ない こと", ["へやが せまい こと", "駅から [遠|とお]い こと", "駅まで 歩く こと"], "What do they find a shame? That there's no park nearby."],
  ],
},
{
  level: 4, title: "先生への メール",
  text: "山田先生\nかぜを ひいて しまったので、今日の 日本語の クラスを 休みます。しゅくだいは あした 先生の [部屋|へや]へ 持って 行きます。すみません。\nリン",
  en: "Professor Yamada, I've caught a cold, so I'll miss today's Japanese class. I'll bring my homework to your office tomorrow. I'm sorry. — Lin",
  questions: [
    ["リンさんは あした 何を しますか。", "しゅくだいを 持って 行きます。", ["クラスを 休みます。", "病院へ 行きます。", "先生に 電話を します。"], "What will Lin do tomorrow? Bring the homework to the teacher."],
  ],
},
{
  level: 4, title: "カレー",
  text: "日曜日に 友だちが [家|いえ]に 来たので、いっしょに カレーを 作りました。わたしは 料理が あまり 上手では ありませんが、友だちが 教えて くれたので、おいしく できました。こんどは 一人で 作って みたいです。",
  en: "On Sunday a friend came over, so we made curry together. I'm not very good at cooking, but my friend taught me, so it turned out delicious. Next time I want to try making it on my own.",
  questions: [
    ["この人は こんど 何を したいですか。", "一人で カレーを 作りたい。", ["友だちに 料理を 教えたい。", "友だちの 家へ 行きたい。", "料理を 習いに 行きたい。"], "What do they want to do next time? Make curry on their own."],
  ],
},
{
  level: 3, title: "コンビニで",
  text: "日本に来たばかりのころ、私は日本語がほとんど話せなかった。コンビニで店員に何か聞かれても、意味が分からず、いつも「はい」と答えていた。ある日、「温めますか」と聞かれて「はい」と言ったら、アイスクリームを温められてしまった。それ以来、分からないときは、恥ずかしくても聞き返すようにしている。",
  en: "When I had just come to Japan, I could hardly speak Japanese. Even when a convenience store clerk asked me something, I didn't understand and always answered \"yes\". One day I was asked \"Shall I heat this up?\", said \"yes\", and they heated my ice cream. Since then, when I don't understand, I make a point of asking again, even if it's embarrassing.",
  questions: [
    ["この人はどうしていつも「はい」と答えていましたか。", "店員の言うことが分からなかったから", ["店員が好きだったから", "早く帰りたかったから", "日本語が上手だったから"], "Why did they always say yes? They didn't understand the clerk."],
    ["アイスクリームはどうなりましたか。", "温められてしまった。", ["冷たいままだった。", "店員が食べてしまった。", "買えなかった。"], "What happened to the ice cream? It got heated up (温められてしまった)."],
    ["その後、この人はどうするようにしていますか。", "分からないときは聞き返す。", ["いつも「はい」と答える。", "コンビニへ行かない。", "アイスクリームを買わない。"], "What do they do now? Ask again when they don't understand: 聞き返すようにしている."],
  ],
},
{
  level: 3, title: "早起き",
  text: "最近、早起きを始めた。以前は夜遅くまでスマホを見ていたので、朝はいつも眠くて、会社に遅れそうになることもあった。今は夜十一時までに寝て、朝五時半に起きている。朝の時間に散歩をしたり、本を読んだりできるようになった。早起きは大変だと思っていたが、慣れたら、むしろ一日が長く感じられて得をした気分だ。",
  en: "Recently I started getting up early. Before, I looked at my phone until late at night, so I was always sleepy in the morning and was sometimes almost late for work. Now I go to bed by 11 and get up at 5:30. I can now take walks and read in the morning. I thought getting up early would be hard, but once I got used to it, the day actually feels longer and I feel I've gained something.",
  questions: [
    ["以前、朝いつも眠かったのはどうしてですか。", "夜遅くまでスマホを見ていたから", ["仕事が忙しかったから", "朝五時半に起きていたから", "毎朝散歩をしていたから"], "Why were they always sleepy before? They used their phone until late at night."],
    ["今、この人は朝の時間に何をしていますか。", "散歩をしたり、本を読んだりしている。", ["スマホを見ている。", "会社で仕事をしている。", "もう一度寝ている。"], "What do they do in the mornings now? Walk and read."],
    ["早起きについて、この人は今どう思っていますか。", "一日が長く感じられて、いいと思っている。", ["大変なので、やめたいと思っている。", "眠くて、会社に遅れると思っている。", "なかなか慣れないと思っている。"], "How do they feel about it now? Good: the day feels longer (得をした気分)."],
  ],
},
{
  level: 3, title: "ごみの出し方",
  text: "この町では、来年四月からごみの出し方が変わる。今までは燃えるごみを週に三回出すことができたが、四月からは週二回になる。その代わりに、プラスチックは毎週水曜日に別に集めることになった。市は「ごみを減らすために、ご協力をお願いします」と言っている。",
  en: "In this town, the way garbage is put out changes from next April. Until now, burnable garbage could be put out three times a week, but from April it will be twice a week. Instead, plastic will be collected separately every Wednesday. The city says: \"Please help us reduce garbage.\"",
  questions: [
    ["四月から、燃えるごみは週に何回出せますか。", "二回", ["三回", "一回", "毎日"], "How often can burnable garbage go out from April? Twice a week."],
    ["プラスチックはどうなりますか。", "毎週水曜日に別に集められる。", ["燃えるごみと一緒に出す。", "もう集められなくなる。", "週に三回集められる。"], "What happens to plastic? It's collected separately every Wednesday."],
    ["市がこの変更をするのは何のためですか。", "ごみを減らすため", ["お金を集めるため", "水曜日を休みにするため", "プラスチックを増やすため"], "Why is the city doing this? To reduce garbage: ごみを減らすために."],
  ],
},
];
