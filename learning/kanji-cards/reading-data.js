// Reading practice: short passages with questions. Written for this app.
// { level, title, text, en (translation), questions: [[question, answer, [3 wrong answers], English note]] }
const READING = [
{
  level: 5, title: "私の一日",
  text: "私は毎朝六時に起きます。朝ご飯はパンと卵です。七時半に家を出て、電車で会社へ行きます。昼ご飯は会社の近くの店で食べます。夜は七時ごろ家に帰ります。晩ご飯の後で、テレビを見ます。十一時に寝ます。",
  en: "I get up at six every morning. Breakfast is bread and eggs. I leave home at 7:30 and go to work by train. I eat lunch at a shop near the office. I get home around seven in the evening. After dinner I watch TV. I go to bed at eleven.",
  questions: [
    ["この人は何で会社へ行きますか。", "電車で行きます。", ["バスで行きます。", "歩いて行きます。", "車で行きます。"], "How does this person get to work? By train: 電車で会社へ行きます."],
    ["昼ご飯はどこで食べますか。", "会社の近くの店で食べます。", ["家で食べます。", "会社の中で食べます。", "駅の店で食べます。"], "Where do they eat lunch? At a shop near the office: 会社の近くの店."],
    ["晩ご飯の後で、何をしますか。", "テレビを見ます。", ["散歩をします。", "本を読みます。", "会社へ行きます。"], "What do they do after dinner? Watch TV: 晩ご飯の後で、テレビを見ます."],
  ],
},
{
  level: 5, title: "週末",
  text: "土曜日に友達の田中さんと山へ行きました。天気がとてもよかったです。山の上で、田中さんが作ったおにぎりを食べました。おいしかったです。日曜日は雨でしたから、どこへも行きませんでした。家で日本語を勉強しました。",
  en: "On Saturday I went to the mountains with my friend Tanaka. The weather was very good. At the top we ate rice balls that Tanaka had made. They were delicious. On Sunday it rained, so I didn't go anywhere. I studied Japanese at home.",
  questions: [
    ["土曜日の天気はどうでしたか。", "とてもよかったです。", ["雨でした。", "雪でした。", "あまりよくなかったです。"], "What was the weather like on Saturday? Very good: 天気がとてもよかったです."],
    ["おにぎりは誰が作りましたか。", "田中さんです。", ["私です。", "私の母です。", "店の人です。"], "Who made the rice balls? Tanaka: 田中さんが作ったおにぎり."],
    ["日曜日に何をしましたか。", "家で日本語を勉強しました。", ["山へ行きました。", "友達と映画を見ました。", "買い物に行きました。"], "What did they do on Sunday? Studied Japanese at home, because it rained."],
  ],
},
{
  level: 5, title: "デパートで",
  text: "きのう、デパートで青いセーターを買いました。三千円でした。赤いセーターもありましたが、五千円でしたから、買いませんでした。それから、一階のカフェでコーヒーを飲みました。",
  en: "Yesterday I bought a blue sweater at a department store. It was 3,000 yen. There was a red sweater too, but it was 5,000 yen, so I didn't buy it. Then I had coffee at the café on the first floor.",
  questions: [
    ["この人は何を買いましたか。", "青いセーター", ["赤いセーター", "青いセーターと赤いセーター", "コーヒーカップ"], "What did they buy? The blue sweater."],
    ["赤いセーターはいくらでしたか。", "五千円", ["三千円", "八千円", "千円"], "How much was the red sweater? 5,000 yen."],
    ["どうして赤いセーターを買いませんでしたか。", "高かったからです。", ["色が好きじゃなかったからです。", "小さかったからです。", "店が閉まっていたからです。"], "Why didn't they buy the red one? It was expensive: 五千円でしたから."],
  ],
},
{
  level: 4, title: "先生へのメール",
  text: "山田先生\n来週の月曜日の授業を休んでもいいでしょうか。母が入院することになったので、病院へ行かなければなりません。宿題は金曜日までに出します。どうぞよろしくお願いします。\nリン",
  en: "Professor Yamada, may I miss class next Monday? My mother is going into hospital, so I have to go there. I will hand in the homework by Friday. Thank you. — Lin",
  questions: [
    ["リンさんはどうして授業を休みますか。", "お母さんの病院へ行くからです。", ["リンさんが病気だからです。", "宿題が終わらないからです。", "旅行に行くからです。"], "Why is Lin missing class? To go to the hospital, where their mother is being admitted."],
    ["宿題はいつまでに出しますか。", "金曜日までに出します。", ["月曜日までに出します。", "今日出します。", "授業の後で出します。"], "When will the homework be handed in? By Friday: 金曜日までに."],
    ["リンさんは先生に何を聞いていますか。", "授業を休んでもいいか", ["宿題は何か", "病院はどこか", "授業は何時からか"], "What is Lin asking? Whether they may miss class: 休んでもいいでしょうか."],
  ],
},
{
  level: 4, title: "引っ越し",
  text: "先月、駅の近くのアパートに引っ越しました。前のアパートより狭いですが、駅まで歩いて五分しかかからないので、とても便利です。前は毎朝バスに乗らなければならなかったので、大変でした。でも、近くに公園がないのは少し残念です。",
  en: "Last month I moved to an apartment near the station. It's smaller than my old one, but it only takes five minutes to walk to the station, so it's very convenient. Before, I had to take a bus every morning, which was hard. But it's a bit of a shame there's no park nearby.",
  questions: [
    ["新しいアパートはどうですか。", "前のより狭いですが、便利です。", ["前のより広くて、便利です。", "前のより狭くて、不便です。", "前のより広いですが、不便です。"], "What is the new apartment like? Smaller than before, but convenient."],
    ["新しいアパートから駅までどうやって行きますか。", "歩いて行きます。", ["バスで行きます。", "自転車で行きます。", "電車で行きます。"], "How do they get to the station now? On foot: 歩いて五分."],
    ["この人が残念だと思っていることは何ですか。", "近くに公園がないこと", ["部屋が狭いこと", "駅から遠いこと", "毎朝バスに乗ること"], "What do they find a shame? That there's no park nearby."],
  ],
},
{
  level: 4, title: "図書館のお知らせ",
  text: "図書館からのお知らせです。来月から、図書館は月曜日が休みになります。火曜日から金曜日は朝九時から夜八時まで、土曜日と日曜日は朝十時から夕方五時まで開いています。本は一人十冊まで、二週間借りることができます。",
  en: "A notice from the library. From next month the library will be closed on Mondays. Tuesday to Friday it is open from 9am to 8pm, and Saturday and Sunday from 10am to 5pm. Each person can borrow up to ten books for two weeks.",
  questions: [
    ["来月から、図書館が休みなのは何曜日ですか。", "月曜日", ["日曜日", "土曜日", "金曜日"], "Which day will it be closed? Monday."],
    ["来月の土曜日の夜七時に図書館へ行きました。どうなりますか。", "閉まっていて、入れません。", ["開いています。", "八時まで入れます。", "一時間だけ入れます。"], "What happens at 7pm on a Saturday? It's closed: weekends end at 5pm."],
    ["本は一人何冊まで借りられますか。", "十冊", ["二冊", "五冊", "十四冊"], "How many books can one person borrow? Up to ten."],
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
