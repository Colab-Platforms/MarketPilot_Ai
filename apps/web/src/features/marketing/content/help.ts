// Copy from the approved website design (docs/designs). "[[key|label]]" links to another page.
export const helpTopics = [
  {'id':'start','title':'Getting started','summary':'Sign up, set up your business and see your first week of posts.'},
  {'id':'connect','title':'Instagram and Facebook','summary':'Connect your accounts, fix a disconnected one and sort out posts that did not go out.'},
  {'id':'create','title':'Making posts','summary':'Images, reels, captions, your own photos and your Brand profile.'},
  {'id':'calendar','title':'Calendar and approvals','summary':'Weekly posts, scheduling and what goes live when.'},
  {'id':'billing','title':'Plans, credits and billing','summary':'What things cost, how credits work and changing your plan.'},
  {'id':'account','title':'Account, team and data','summary':'Language, privacy and deleting your data.'},
] as const;

export type HelpTopicId = (typeof helpTopics)[number]['id'];

export const helpQuestions: { topic: HelpTopicId; q: string; a: string }[] = [
  {'topic':'start','q':'What is MarketPilot?','a':'MarketPilot is an AI marketing assistant for small businesses, creators and agencies in India. It plans a week of social media posts at a time, writes them in your brand\'s voice, makes the images, and publishes them to Instagram and Facebook once you approve. [[about|More about why we built it]].'},
  {'topic':'start','q':'What do I need to get started?','a':'An email address or a Google account, and a few minutes. After you sign in, share your website link so MarketPilot can learn about your business, or answer a few short questions.'},
  {'topic':'start','q':'How long does setup take?','a':'Most shops are set up in a few minutes. MarketPilot reads your website or Instagram page, then shows you what it understood about your products, prices and the way you talk to customers. You correct anything that is not right before the first posts are made.'},
  {'topic':'start','q':'Do I need a website to use MarketPilot?','a':'No. An Instagram page is enough. If you have neither, you can answer a few short questions about what you sell, your prices and the area you serve, and MarketPilot works from that.'},
  {'topic':'start','q':'Does MarketPilot write posts in Hindi?','a':'Yes. Posts can be in Hindi, English or a mix of both, which is how a lot of local businesses actually talk to their customers. You pick the languages during setup and can change them later in your Brand profile.'},
  {'topic':'start','q':'Can I use MarketPilot on my phone?','a':'Yes. MarketPilot works on your phone and on your computer, and everything stays in sync. Most people approve posts on their phone between customers and do the bigger planning at a desk.'},
  {'topic':'start','q':'Is MarketPilot only for businesses in India?','a':'It is built for India first. Prices are in rupees, you pay by UPI, card or net banking, posts are planned around Indian festivals and seasons, and everything works in English and Hindi.'},
  {'topic':'connect','q':'How do I connect my Instagram account?','a':'Open Settings, then Channels, and tap Connect. You sign in on Meta\'s own page and choose what to allow. Your Instagram needs to be a business or creator account linked to a Facebook Page, which is how Meta lets any outside tool publish for you.'},
  {'topic':'connect','q':'Why does my Instagram have to be a business or creator account?','a':'Meta only allows outside tools to publish to business and creator accounts, so this is not something MarketPilot can work around. Switching is free and takes about a minute in the Instagram app, and you keep your followers and all your old posts.'},
  {'topic':'connect','q':'My account disconnected. What do I do?','a':'This usually happens when you change your Facebook password or Meta asks you to sign in again. Open Settings, then Channels, and tap Reconnect. Your scheduled posts wait where they are and go out once you are connected again.'},
  {'topic':'connect','q':'Why are my posts not going out?','a':'Check these in order. The post may still be waiting for your approval in the Calendar. The channel may have disconnected, which Settings will show. Or the post may be scheduled for later in the day. If all three look fine, [[contact|send us a screenshot]] and we will look at your account.'},
  {'topic':'connect','q':'Do you need my Instagram password?','a':'No, and we never see it. You sign in on Meta\'s own page and Meta tells us only that you allowed it. See [[security|Data and security]] for exactly what we can and cannot do with your accounts.'},
  {'topic':'connect','q':'Which platforms can I post to?','a':'Instagram and Facebook. Other platforms are not available yet.'},
  {'topic':'connect','q':'Can I post to Instagram and Facebook at the same time?','a':'Yes. Make the post once and MarketPilot publishes it to both accounts at the time you pick, so you are not copying captions from one app to the other.'},
  {'topic':'create','q':'How do I make a post?','a':'Open Create and either pick one of the ideas made for your business or describe what you want in your own words. MarketPilot makes the image and writes the caption in your brand\'s voice. Change anything you like, then approve it.'},
  {'topic':'create','q':'Can I edit a post before it goes out?','a':'Yes. You can change the caption, the headline and the image of any post right up until it is published, and nothing goes out until you approve it.'},
  {'topic':'create','q':'How do I make a reel?','a':'Open Create and choose Reel. Pick an idea or describe your own, check the storyboard, then MarketPilot makes the clips and puts them together with music and voiceover. Reels need a paid plan and use credits.'},
  {'topic':'create','q':'Can I use my own photos?','a':'Yes. Upload your own photos in Library and use them in any post, instead of the images MarketPilot makes. Real photos of your shop, your team and your food usually do better than anything else.'},
  {'topic':'create','q':'How does MarketPilot know my brand\'s voice?','a':'It reads your website and Instagram during setup and saves what it learns in your Brand profile: your products, your prices, the words you use and the tone you write in. Every post is written from that, which is why the first thing to fix is your Brand profile, not the post.'},
  {'topic':'create','q':'How do I change my brand colours, logo or tone?','a':'Open Brand profile. There you can change your colours, logo, products, prices and how your posts should sound. New posts follow the change straight away; posts already made stay as they are until you edit them.'},
  {'topic':'create','q':'Who owns the posts MarketPilot makes?','a':'What MarketPilot makes for your business is yours to use, on social media or anywhere else.'},
  {'topic':'calendar','q':'Will MarketPilot post without asking me?','a':'No. Each post waits for your approval in the Calendar before it is published. A post you schedule yourself, as an owner or admin, counts as approved.'},
  {'topic':'calendar','q':'How do the weekly posts work?','a':'On every paid plan, MarketPilot plans a week of posts for you each week, around festivals and the days your business is busiest. They arrive in your Calendar as drafts, and you approve the ones you want and throw away the rest.'},
  {'topic':'calendar','q':'How do I schedule a post?','a':'Pick a day and time when you create or approve a post. Everything coming up sits in your Calendar, so you can see the whole week at a glance.'},
  {'topic':'calendar','q':'How do I move or cancel a scheduled post?','a':'Open Calendar and tap the post. You can change the day and time, or move it back to drafts so it does not go out at all.'},
  {'topic':'billing','q':'How much does MarketPilot cost?','a':'There is a Free plan. Starter is ₹1,499 and Growth ₹2,499 a month, before 18% GST. Enterprise is priced on request. [[pricing|See what each one includes]].'},
  {'topic':'billing','q':'What is a credit?','a':'Credits are used when AI does work for you, such as a chat reply, an image or a reel, and are counted from what the AI really cost. A chat reply is a fraction of a credit; a reel costs more. Ideas and captions do not use credits.'},
  {'topic':'billing','q':'What happens if I run out of credits?','a':'New AI work pauses until you have credits again. Paid plans can top up from Settings or move to a higher plan, and your scheduled posts stay in place.'},
  {'topic':'billing','q':'How do I change or cancel my plan?','a':'Each payment covers 30 days and nothing renews automatically. You can move to a higher plan at any time, and it starts straight away. To move to a lower plan, buy it after your current period ends. If you do not pay again, your account moves to Free. Payments already made are covered in our [[terms|terms of service]].'},
  {'topic':'billing','q':'Which payment methods can I use?','a':'UPI, debit and credit cards, and net banking, all in Indian rupees.'},
  {'topic':'account','q':'How do I use MarketPilot in Hindi?','a':'Open Settings and switch the app between English and Hindi at any time. This is separate from the language your posts are written in, which lives in your Brand profile.'},
  {'topic':'account','q':'Is my business data safe?','a':'Your data is encrypted, only the people who need it can see it, and we never sell it. Read [[security|Data and security]] and our [[privacy|privacy policy]] for the full details.'},
  {'topic':'account','q':'How do I raise a complaint or ask for help?','a':'Sign in, open the account menu at the top and choose Help desk. Write your question or complaint and we reply within 2 days, both in the app and with an email telling you to look. If you cannot sign in, use the [[contact|contact page]].'},
  {'topic':'account','q':'How do I delete my account and data?','a':'To remove what we hold from Facebook and Instagram, open Settings, then Channels, and choose Delete my Meta data. It happens straight away. To delete your whole account, the owner opens Settings, then Delete account, and enters the code we email. The account closes at once and is permanently deleted after 30 days. Sign in before then to restore it. The steps are on the [[dataDeletion|data deletion page]].'},
];

export const popularSearches = [
  {'label':'Connect Instagram','query':'connect instagram'},
  {'label':'Posts not going out','query':'not going out'},
  {'label':'Credits','query':'credit'},
  {'label':'Cancel my plan','query':'cancel'},
  {'label':'Hindi','query':'hindi'},
] as const;
