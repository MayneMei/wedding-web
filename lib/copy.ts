// Every piece of guest-facing text the admin can rewrite (Wedding settings → Website text), with its built-in
// English and Chinese. What the admin saves in settings.copy wins; an empty box falls back to these.
// {name}, {date} and {place} are filled in on the page; **text** is shown in bold.
export const copyEntries = [
  { key: "start.button", group: "Welcome & choosing a cat", label: "Start button", en: "Start the journey", zh: "出发吧" },
  { key: "start.invalid", group: "Welcome & choosing a cat", label: "Broken invitation link", en: "This link doesn’t work anymore. Ask Maggie or Mayne to send you a new one.", zh: "此链接已失效，请联系 Maggie 或 Mayne 获取新链接。" },
  { key: "home.kicker", group: "Welcome & choosing a cat", label: "Line above the names", en: "Welcome to the wedding of", zh: "欢迎参加我们的婚礼" },
  { key: "choose.title", group: "Welcome & choosing a cat", label: "Cat page title", en: "Pick a cat to walk with", zh: "选一只猫，陪你一路走" },
  { key: "choose.sample", group: "Welcome & choosing a cat", label: "Sample-journey note", en: "Sample journey · Make up any details to try it out.", zh: "试玩版 · 可填写任意信息体验。" },
  { key: "choose.bride", group: "Welcome & choosing a cat", label: "Black cat's side", en: "Bride’s side", zh: "女方亲友" },
  { key: "choose.groom", group: "Welcome & choosing a cat", label: "Tabby cat's side", en: "Groom’s side", zh: "男方亲友" },
  { key: "map.start", group: "Welcome & choosing a cat", label: "Map hint before the first stop", en: "Tap the glowing landmark to set off", zh: "点一下发光的地标，出发！" },
  { key: "map.next", group: "Welcome & choosing a cat", label: "Map hint for the next stop ({place} = the stop)", en: "Tap {place} to keep going", zh: "点「{place}」继续走" },
  { key: "map.again", group: "Welcome & choosing a cat", label: "Map hint to reopen a stop ({place} = the stop)", en: "Tap {place} to open it again", zh: "点「{place}」再看一次" },
  { key: "card1.personal", group: "Ann Arbor card: who you are", label: "Greeting on a personal link ({name} = guest)", en: "Hi {name}! We made this invitation just for you. Let’s RSVP as we go.", zh: "{name}，你好！这份请柬专为你准备，让我们一边走，一边完成回复。" },
  { key: "card1.name", group: "Ann Arbor card: who you are", label: "Name field", en: "Your name", zh: "你的姓名" },
  { key: "card1.email", group: "Ann Arbor card: who you are", label: "Email field", en: "Email", zh: "邮箱" },
  { key: "party.legend", group: "Guangzhou & Xiamen card: RSVP", label: "Party heading", en: "Your party", zh: "出席人员" },
  { key: "party.question", group: "Guangzhou & Xiamen card: RSVP", label: "Attendance question", en: "Will you be there?", zh: "能否出席？" },
  { key: "party.yes", group: "Guangzhou & Xiamen card: RSVP", label: "Attending option", en: "Joyfully attending", zh: "欣然出席" },
  { key: "party.no", group: "Guangzhou & Xiamen card: RSVP", label: "Not attending option", en: "Sadly, can’t make it", zh: "遗憾无法出席" },
  { key: "plusone.question", group: "Guangzhou & Xiamen card: RSVP", label: "Plus-one question", en: "Bringing a plus-one?", zh: "是否携带一位同伴（+1）？" },
  { key: "plusone.yes", group: "Guangzhou & Xiamen card: RSVP", label: "Plus-one yes", en: "Yes", zh: "携带" },
  { key: "plusone.no", group: "Guangzhou & Xiamen card: RSVP", label: "Plus-one no", en: "No", zh: "不携带" },
  { key: "plusone.hint", group: "Guangzhou & Xiamen card: RSVP", label: "Plus-one note", en: "Not sure yet? Say yes for now. Catering is booked by headcount, so we can always drop a seat later, but we can’t add one.", zh: "如果尚未确定，请先选择“携带”。餐食按人数预订，之后可以减少，但无法再增加。" },
  { key: "plusone.name", group: "Guangzhou & Xiamen card: RSVP", label: "Plus-one name field", en: "Your plus-one’s name", zh: "同伴姓名" },
  { key: "plusone.fallback", group: "Guangzhou & Xiamen card: RSVP", label: "Plus-one before a name is given", en: "Your plus-one", zh: "你的同伴" },
  { key: "meals.legend", group: "Guangzhou & Xiamen card: RSVP", label: "Meals heading", en: "Meals", zh: "用餐" },
  { key: "meals.question", group: "Guangzhou & Xiamen card: RSVP", label: "Dietary question", en: "Anything you can’t eat, or any allergies? (optional)", zh: "是否有饮食忌口或过敏？（选填）" },
  { key: "meals.example", group: "Guangzhou & Xiamen card: RSVP", label: "Dietary field example", en: "e.g. vegetarian, nut allergy", zh: "例如：素食、坚果过敏" },
  { key: "travel.legend", group: "Guangzhou & Xiamen card: RSVP", label: "Travel heading", en: "Getting there", zh: "交通" },
  { key: "travel.drive", group: "Guangzhou & Xiamen card: RSVP", label: "Drive times", en: "Napa is about a 1.5-hour drive from SFO and 2 hours from SJC.", zh: "从旧金山机场（SFO）开车到纳帕大约 1.5 小时，从圣何塞机场（SJC）大约 2 小时。" },
  { key: "travel.early", group: "Guangzhou & Xiamen card: RSVP", label: "Arrive early ({date} = day before the wedding)", en: "We’d suggest getting in at least a day early, by {date}.", zh: "建议至少提前一天抵达，即 {date} 或更早。" },
  { key: "travel.question", group: "Guangzhou & Xiamen card: RSVP", label: "Arrival question", en: "When are you getting in?", zh: "预计哪天抵达？" },
  { key: "photo.intro", group: "Japan card: photo", label: "Photo request", en: "A little surprise: we’re making something one-of-a-kind for every guest. Send us a clear photo of your face, looking at the camera, so we can make yours.", zh: "一个小惊喜：我们为每位来宾准备了一份独一无二的礼物。请上传一张清晰的正脸照，以便我们为你定制。" },
  { key: "photo.skip", group: "Japan card: photo", label: "When the guest can't come", en: "Since you can’t make it, you can skip this one.", zh: "无法出席的话，无需上传照片，直接继续即可。" },
  { key: "photo.note", group: "Japan card: photo", label: "Privacy note", en: "Optional, and only Maggie & Mayne will see it.", zh: "选填。照片仅 Maggie 和 Mayne 可见。" },
  { key: "song.question", group: "Europe card: song & note", label: "Song question", en: "A song you want to hear at our afterparty (please dance!)", zh: "afterparty 上想听哪首歌？（届时一起跳舞吧！）" },
  { key: "song.example", group: "Europe card: song & note", label: "Song field example", en: "Song and artist", zh: "歌名和歌手" },
  { key: "note.question", group: "Europe card: song & note", label: "Note question", en: "A note for Maggie & Mayne (optional)", zh: "想对 Maggie 和 Mayne 说的话（选填）" },
  { key: "fund.title", group: "Wedding fund (Los Angeles card and /fund page)", label: "Title", en: "Our Wedding Fund", zh: "我们的新婚基金" },
  { key: "fund.intro", group: "Wedding fund (Los Angeles card and /fund page)", label: "Opening paragraph", en: "Getting to celebrate with our favorite people means the world to us. Instead of traditional gifts, we’ve set up a wedding fund for the start of our married life together.", zh: "能与最爱的你们共度这一天，对我们而言已是最好的礼物。若你仍想表达心意，我们准备了一份新婚基金代替传统礼物，用于开启我们的婚后生活。" },
  { key: "fund.zelle", group: "Wedding fund (Los Angeles card and /fund page)", label: "Zelle line", en: "Scan with your bank’s app to send to Enpei Mei.", zh: "使用银行 app 扫码，转账给 Enpei Mei。" },
  { key: "fund.givingTitle", group: "Wedding fund (Los Angeles card and /fund page)", label: "Giving back heading", en: "Giving Back", zh: "回馈社区" },
  { key: "fund.giving", group: "Wedding fund (Los Angeles card and /fund page)", label: "Giving back paragraph (**text** shows in bold)", en: "The Bay Area is home now, and we’d like to give something back. In honor of our wedding, we’ll donate **10%** of every monetary gift we receive to these local nonprofits.", zh: "湾区是我们的家，我们也希望回馈这片社区。为纪念我们的婚礼，我们将把所收礼金的 **10%** 捐赠给以下本地公益组织。" },
  { key: "fund.partner1", group: "Wedding fund (Los Angeles card and /fund page)", label: "Dear Community", en: "Supporting local Asian communities and small businesses.", zh: "支持本地亚裔社区和小商家。" },
  { key: "fund.partner2", group: "Wedding fund (Los Angeles card and /fund page)", label: "Itty Bitty Orphan Kitty Rescue", en: "Caring for abandoned and orphaned kittens.", zh: "救助被遗弃和失去母猫照料的幼猫。" },
  { key: "fund.partner3", group: "Wedding fund (Los Angeles card and /fund page)", label: "Bay Area Cats", en: "Improving the lives of local community cats.", zh: "改善湾区社区猫的生活。" },
  { key: "fund.partner4", group: "Wedding fund (Los Angeles card and /fund page)", label: "Next Door Solutions", en: "Supporting survivors of domestic violence in rebuilding safe and independent lives.", zh: "帮助家暴幸存者重新过上安全、独立的生活。" },
  { key: "fund.other", group: "Wedding fund (Los Angeles card and /fund page)", label: "Other nonprofits", en: "Have another nonprofit you care about? Leave us a note and we’ll gladly donate in your name.", zh: "如果你有其他想支持的公益组织，欢迎留言告诉我们，我们将以你的名义捐赠。" },
  { key: "fund.noteLabel", group: "Wedding fund (Los Angeles card and /fund page)", label: "Note field (journey only)", en: "Your note to us (optional)", zh: "给我们留言（选填）" },
  { key: "fund.noteHint", group: "Wedding fund (Los Angeles card and /fund page)", label: "Note field hint", en: "This is the same note as in Europe; it’s saved with your RSVP.", zh: "与欧洲站的留言相同，将随回复一并保存。" },
  { key: "fund.thanks", group: "Wedding fund (Los Angeles card and /fund page)", label: "Closing line", en: "Thank you for being part of our story, and for joining us as the next chapter begins.", zh: "感谢你成为我们故事的一部分，陪我们开启人生的新篇章。" },
  { key: "review.contact", group: "Bay Area card: review", label: "Name row", en: "Name & contact", zh: "姓名和邮箱" },
  { key: "review.attendance", group: "Bay Area card: review", label: "Attendance row", en: "Attendance", zh: "出席情况" },
  { key: "review.attending", group: "Bay Area card: review", label: "Attending", en: "Attending", zh: "出席" },
  { key: "review.notAttending", group: "Bay Area card: review", label: "Not attending", en: "Can’t make it", zh: "无法出席" },
  { key: "review.song", group: "Bay Area card: review", label: "Song row", en: "Afterparty song", zh: "afterparty 点歌" },
  { key: "review.arriving", group: "Bay Area card: review", label: "Arrival row", en: "Arriving", zh: "到达日期" },
  { key: "review.submit", group: "Bay Area card: review", label: "Send button", en: "Finish & RSVP", zh: "提交回复" },
  { key: "end.flying", group: "After the RSVP", label: "Caption while the plane flies", en: "Your RSVP is on its way!", zh: "回复已送出！" },
  { key: "end.titleYes", group: "After the RSVP", label: "Title (attending)", en: "See you in April!", zh: "四月见！" },
  { key: "end.titleNo", group: "After the RSVP", label: "Title (not attending)", en: "Thank you!", zh: "谢谢你！" },
  { key: "end.thanks", group: "After the RSVP", label: "First line", en: "Thank you for walking through our story with us.", zh: "感谢你陪我们走过这段故事。" },
  { key: "end.yes", group: "After the RSVP", label: "Second line (attending)", en: "We can’t wait to celebrate with you.", zh: "期待与你在婚礼上相聚。" },
  { key: "end.no", group: "After the RSVP", label: "Second line (not attending)", en: "We’ll miss you. Love, Maggie & Mayne.", zh: "我们会想念你的。Maggie 和 Mayne 敬上" },
  { key: "end.saved", group: "After the RSVP", label: "RSVP saved", en: "Got it! Your RSVP is saved.", zh: "你的回复已保存。" },
  { key: "end.closed", group: "After the RSVP", label: "RSVP closed", en: "RSVPs are closed.", zh: "回复已经截止了。" },
  { key: "end.edit", group: "After the RSVP", label: "Edit link", en: "Edit your RSVP", zh: "修改回复" },
  { key: "home.more", group: "Home page", label: "Button under the names", en: "Wedding details", zh: "婚礼信息" },
  { key: "home.detailsTitle", group: "Home page", label: "Details title", en: "The details", zh: "婚礼信息" },
  { key: "home.rsvp", group: "Home page", label: "RSVP line", en: "Please RSVP using the personal link we sent you.", zh: "能不能来，请用我们发给你的专属链接告诉我们。" },
  { key: "home.rsvpHelp", group: "Home page", label: "RSVP help", en: "Can’t find it? Just ask Maggie or Mayne.", zh: "找不到链接的话，直接问 Maggie 或 Mayne 就好。" },
  { key: "home.whenTitle", group: "Home page", label: "When & where card title", en: "When & where", zh: "时间地点" },
  { key: "home.maps", group: "Home page", label: "Maps link", en: "Open in Maps", zh: "打开地图" },
  { key: "home.tip", group: "Home page", label: "Travel tip", en: "Traveling in? Try to get here at least a day early.", zh: "从外地来的话，最好提前一天到。" },
  { key: "home.scheduleTitle", group: "Home page", label: "Schedule card title", en: "Schedule", zh: "流程" },
  { key: "home.attireTitle", group: "Home page", label: "Dress code card title", en: "What to wear", zh: "着装" },
  { key: "home.parkingTitle", group: "Home page", label: "Parking card title", en: "Getting there & parking", zh: "交通与停车" },
  { key: "welcome.rsvpBy", group: "Welcome & choosing a cat", label: "RSVP deadline on invitation cover ({date} = deadline)", en: "Kindly RSVP by {date}", zh: "请最晚于{date}回复" },
  { key: "home.rsvpBy", group: "Home page", label: "RSVP card with a deadline ({date} = deadline)", en: "Please reply by {date} with the personal link we sent you.", zh: "请最晚于{date}通过专属链接告诉我们能不能来。" },
  { key: "home.rsvpOpen", group: "Home page", label: "RSVP card without a deadline", en: "Please reply with the personal link we sent you.", zh: "请通过专属链接告诉我们能不能来。" },
  { key: "home.fundTitle", group: "Home page", label: "Fund card title", en: "Wedding fund", zh: "新婚基金" },
  { key: "home.fund", group: "Home page", label: "Fund card text", en: "Having you there is the best gift. If you’d like to give something more, we’ve set up a wedding fund.", zh: "你能来，就是最好的礼物。如果还想表达心意，可以看看我们的新婚基金。" },
  { key: "home.fundLink", group: "Home page", label: "Fund card link", en: "See the wedding fund", zh: "去看看" },
  { key: "home.albumTitle", group: "Home page", label: "Album title", en: "Album", zh: "相册" },
  { key: "home.album", group: "Home page", label: "Album intro", en: "Our wedding photos will land here after the big day. Took some of your own? Add them, so everyone gets to see the day through your eyes too.", zh: "婚礼结束后，照片会陆续放到这里。你手机里也有好照片的话，欢迎传上来，让大家从你的角度再看一次那天。" },
  { key: "album.add", group: "Home page", label: "Upload button", en: "Add your photos", zh: "上传照片" },
  { key: "album.how", group: "Home page", label: "How to upload", en: "Want to add yours? Open the personal invitation link we sent you, just once, and you can upload right here.", zh: "也想传照片？先点开一次我们发给你的专属邀请链接，之后在这里就能传了。" },
  { key: "album.empty", group: "Home page", label: "Empty album", en: "Nothing here yet. Come back after the wedding!", zh: "这里还空着，婚礼之后再来看看吧！" },
  { key: "home.sign", group: "Home page", label: "Sign-off", en: "With love,", zh: "爱你们的" },
  { key: "end.album", group: "Home page", label: "Album button on the end page", en: "Photo album", zh: "相册" },
] as const;

export type CopyKey = typeof copyEntries[number]["key"];
export const copyKeys = copyEntries.map((entry) => entry.key) as [CopyKey, ...CopyKey[]];
const builtIn = new Map<string, { en: string; zh: string }>(copyEntries.map((entry) => [entry.key, entry]));

/** c(key, vars) for one language and one set of overrides. */
export function copyFor(overrides: Partial<Record<string, { en: string; zh: string }>> | undefined, zh: boolean) {
  return (key: CopyKey, vars?: Record<string, string>) => copyText(overrides, key, zh, vars);
}

/** One text in one language: the admin's override if it has one, else the built-in text, with {vars} filled in. */
export function copyText(overrides: Partial<Record<string, { en: string; zh: string }>> | undefined, key: CopyKey, zh: boolean, vars: Record<string, string> = {}) {
  const lang = zh ? "zh" : "en";
  const text = overrides?.[key]?.[lang]?.trim() || builtIn.get(key)![lang];
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => vars[name] ?? whole);
}
