// Copy from the approved website design (docs/designs). "[[key|label]]" links to another page.
export const helpTopics = [
  {'id':'start','title':'Getting started','summary':'Sign up, set up your business and see your first week of posts.'},
  {'id':'connect','title':'Instagram and Facebook','summary':'Connect your accounts, fix a disconnected one and sort out posts that did not go out.'},
  {'id':'create','title':'Making posts','summary':'Images, reels, captions, your own photos and your Brand profile.'},
  {'id':'calendar','title':'Calendar and approvals','summary':'Weekly posts, scheduling, the best time to post and what goes live when.'},
  {'id':'billing','title':'Plans, credits and billing','summary':'What things cost, how credits work, GST invoices and changing your plan.'},
  {'id':'account','title':'Account, team and data','summary':'Seats, more than one brand, language, privacy and deleting your data.'},
] as const;

export type HelpTopicId = (typeof helpTopics)[number]['id'];

export const helpQuestions: { topic: HelpTopicId; q: string; a: string }[] = [
  {'topic':'start','q':'What is MarketPilot?','a':'MarketPilot is an AI marketing assistant for small businesses, creators and agencies in India. It plans a week of social media posts at a time, writes them in your brand\'s voice, makes the images, and publishes them to Instagram and Facebook once you approve. [[about|More about why we built it]].'},
  {'topic':'start','q':'What do I need to get started?','a':'Just your mobile number and a few minutes. We send a one-time code to sign in, then ask for your website or Instagram link so MarketPilot can learn about your business. Once it has read that, your first week of posts is planned for you.'},
  {'topic':'start','q':'How long does setup take?','a':'Most shops are set up in a few minutes. MarketPilot reads your website or Instagram page, then shows you what it understood about your products, prices and the way you talk to customers. You correct anything that is not right before the first posts are made.'},
  {'topic':'start','q':'Do I need a website to use MarketPilot?','a':'No. An Instagram page is enough. If you have neither, you can answer a few short questions about what you sell, your prices and the area you serve, and MarketPilot works from that.'},
  {'topic':'start','q':'Does MarketPilot write posts in Hindi?','a':'Yes. Posts can be in Hindi, English or a mix of both, which is how a lot of local businesses actually talk to their customers. You pick the languages during setup and can change them later in your Brand profile.'},
  {'topic':'start','q':'Can I use MarketPilot on my phone?','a':'Yes. MarketPilot works on your phone and on your computer, and everything stays in sync. Most people approve posts on their phone between customers and do the bigger planning at a desk.'},
  {'topic':'start','q':'Is MarketPilot only for businesses in India?','a':'It is built for India first. Prices are in rupees with GST included, you pay by UPI, card or net banking, posts are planned around Indian festivals and seasons, and everything works in English and Hindi.'},
  {'topic':'connect','q':'How do I connect my Instagram account?','a':'Open Settings, then Channels, and tap Connect. You sign in on Meta\'s own page and choose what to allow. Your Instagram needs to be a business or creator account linked to a Facebook Page, which is how Meta lets any outside tool publish for you.'},
  {'topic':'connect','q':'Why does my Instagram have to be a business or creator account?','a':'Meta only allows outside tools to publish to business and creator accounts, so this is not something MarketPilot can work around. Switching is free and takes about a minute in the Instagram app, and you keep your followers and all your old posts.'},
  {'topic':'connect','q':'My account disconnected. What do I do?','a':'This usually happens when you change your Facebook password or Meta asks you to sign in again. Open Settings, then Channels, and tap Reconnect. Your scheduled posts wait where they are and go out once you are connected again.'},
  {'topic':'connect','q':'Why are my posts not going out?','a':'Four things to check, in this order. The post may still be sitting in your Calendar waiting for your approval. The channel may have disconnected, which Settings will show. The post may be scheduled for later in the day. Or you may be out of credits. If all four look fine, [[contact|send us a screenshot]] and we will look at your account.'},
  {'topic':'connect','q':'Do you need my Instagram password?','a':'No, and we never see it. You sign in on Meta\'s own page and Meta tells us only that you allowed it. See [[security|Data and security]] for exactly what we can and cannot do with your accounts.'},
  {'topic':'connect','q':'Which platforms can I post to?','a':'Instagram and Facebook are on every plan. Google Business, LinkedIn and YouTube come with Growth and above, and WhatsApp and email with Pro. [[compare|Compare what each plan includes]].'},
  {'topic':'connect','q':'Can I post to Instagram and Facebook at the same time?','a':'Yes. Make the post once and MarketPilot publishes it to both accounts at the time you pick, so you are not copying captions from one app to the other.'},
  {'topic':'create','q':'How do I make a post?','a':'Open Create and either pick one of the ideas made for your business or describe what you want in your own words. MarketPilot makes the image and writes the caption in your brand\'s voice. Change anything you like, then approve it.'},
  {'topic':'create','q':'Can I edit a post before it goes out?','a':'Yes. You can change the caption, the headline and the image of any post right up until it is published, and nothing goes out until you approve it.'},
  {'topic':'create','q':'How do I make a reel?','a':'Open Create and choose Reel. Pick your photos or clips and MarketPilot puts them together with text and music. A short reel uses 20 credits, and you see the cost before you confirm.'},
  {'topic':'create','q':'Can I use my own photos?','a':'Yes. Upload your own photos in Library and use them in any post, instead of the images MarketPilot makes. Real photos of your shop, your team and your food usually do better than anything else.'},
  {'topic':'create','q':'How does MarketPilot know my brand\'s voice?','a':'It reads your website and Instagram during setup and saves what it learns in your Brand profile: your products, your prices, the words you use and the tone you write in. Every post is written from that, which is why the first thing to fix is your Brand profile, not the post.'},
  {'topic':'create','q':'How do I change my brand colours, logo or tone?','a':'Open Brand profile. There you can change your colours, logo, products, prices and how your posts should sound. New posts follow the change straight away; posts already made stay as they are until you edit them.'},
  {'topic':'create','q':'Who owns the posts MarketPilot makes?','a':'What MarketPilot makes for your business is yours to use, on social media or anywhere else.'},
  {'topic':'calendar','q':'Will MarketPilot post without asking me?','a':'Not unless you choose that. Every account starts at Suggest, where each post waits for your approval in the Calendar. On Pro and Agency you can turn on Autopilot, and even then it posts only inside the limits you set, and you can switch it off at any time.'},
  {'topic':'calendar','q':'How do the weekly posts work?','a':'On every paid plan, MarketPilot plans a week of posts for you each week, around festivals and the days your business is busiest. They arrive in your Calendar as drafts, and you approve the ones you want and throw away the rest.'},
  {'topic':'calendar','q':'How do I schedule a post?','a':'When you approve a post, pick a day and time, or let MarketPilot pick the time your followers are most active. Everything coming up sits in your Calendar, so you can see the whole week at a glance.'},
  {'topic':'calendar','q':'When is the best time to post on Instagram?','a':'There is no single answer; it depends on when your own followers are online. MarketPilot looks at your account and suggests a slot for each post, so a bakery posting before the morning rush and a salon posting on a Friday evening both get times that suit them.'},
  {'topic':'calendar','q':'How do I move or cancel a scheduled post?','a':'Open Calendar and tap the post. You can change the day and time, or move it back to drafts so it does not go out at all.'},
  {'topic':'billing','q':'How much does MarketPilot cost?','a':'Plans start at ₹1,499 a month for Starter and go up to ₹19,999 for Agency, with GST included on every plan. [[pricing|See all plans and what each one includes]].'},
  {'topic':'billing','q':'What is a credit?','a':'Credits are how MarketPilot counts the heavier work: an image post uses 4 credits, a short reel 20 and a product photoshoot 15. Every action shows its cost before you confirm, so nothing is spent by surprise. [[credits|Work out how many you would use in a month]].'},
  {'topic':'billing','q':'What happens if I run out of credits?','a':'Nothing is spent without your OK. You can top up from Settings at any time or move to a bigger plan, and your scheduled posts stay exactly where they are.'},
  {'topic':'billing','q':'How do I change or cancel my plan?','a':'Open Settings, then Plan and billing. You can move up, move down or cancel from there, and you keep your posts and your Brand profile either way. See our [[refunds|refund policy]] for what happens to money already paid.'},
  {'topic':'billing','q':'Do I get a GST invoice?','a':'Yes. Every payment comes with a GST invoice made out to your business, and you can download past invoices from Settings, under Plan and billing.'},
  {'topic':'billing','q':'Which payment methods can I use?','a':'UPI, debit and credit cards, and net banking, all in Indian rupees. Yearly plans are paid once for the year and work out cheaper than paying each month.'},
  {'topic':'account','q':'Can I add my team?','a':'Yes, on Growth and above. Growth includes 3 seats, Pro 8 and Agency 20. Invite people from Settings, and they can make posts or send them to you for approval before anything is published.'},
  {'topic':'account','q':'Can I manage more than one brand?','a':'Starter covers 1 brand, Growth 3, Pro 10 and Agency 25 or more. On Agency, credits are pooled across every client brand and reports can carry your own name. [[agency|See the Agency plan]].'},
  {'topic':'account','q':'How do I use MarketPilot in Hindi?','a':'Open Settings and switch the app between English and Hindi at any time. This is separate from the language your posts are written in, which lives in your Brand profile.'},
  {'topic':'account','q':'Is my business data safe?','a':'Your data is encrypted, only the people who need it can see it, and we never sell it. Read [[security|Data and security]] and our [[privacy|privacy policy]] for the full details.'},
  {'topic':'account','q':'How do I delete my account and data?','a':'To remove what we hold from Facebook and Instagram, open Settings, then Channels, and choose Delete my Meta data. It happens straight away. To close your whole account, ask us from the [[contact|contact page]] and we confirm by email once it is done. The steps are on the [[dataDeletion|data deletion page]].'},
];

export const popularSearches = [
  {'label':'Connect Instagram','query':'connect instagram'},
  {'label':'Posts not going out','query':'not going out'},
  {'label':'Credits','query':'credit'},
  {'label':'Cancel my plan','query':'cancel'},
  {'label':'Hindi','query':'hindi'},
] as const;
