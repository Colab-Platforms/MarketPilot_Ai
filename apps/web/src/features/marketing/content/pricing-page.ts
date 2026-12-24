// Copy from the approved website design (docs/designs). "[[key|label]]" links to another page.
export const comparison: { group: string; rows: { feature: string; values: (string | boolean)[] }[] }[] = [
  {'group':'Your account','rows':[{'feature':'Brands','values':['1','3','10','25+']},{'feature':'Team seats','values':['1','3','8','20']},{'feature':'Credits every month','values':['300','1,200','3,500','10,000']},{'feature':'Credits pooled across brands','values':[false,false,false,true]}]},
  {'group':'Channels','rows':[{'feature':'Instagram and Facebook','values':[true,true,true,true]},{'feature':'Google Business, LinkedIn, YouTube','values':[false,true,true,true]},{'feature':'WhatsApp and email','values':[false,false,true,true]}]},
  {'group':'Create and publish','rows':[{'feature':'A week of posts, made for you','values':[true,true,true,true]},{'feature':'Create and Calendar','values':[true,true,true,true]},{'feature':'Brand profile','values':[true,true,true,true]},{'feature':'Meta and Google ads','values':[false,true,true,true]},{'feature':'Landing pages','values':[false,false,true,true]}]},
  {'group':'Approvals and automation','rows':[{'feature':'You approve every post first','values':[true,true,true,true]},{'feature':'Team approvals','values':[false,true,true,true]},{'feature':'Autopilot, inside limits you set','values':[false,false,true,true]},{'feature':'Client approvals','values':[false,false,false,true]}]},
  {'group':'Results and replies','rows':[{'feature':'Basic analytics','values':[true,true,true,true]},{'feature':'Weekly AI note','values':[false,true,true,true]},{'feature':'Inbox and AI replies','values':[false,false,true,true]},{'feature':'White-label reports','values':[false,false,false,true]}]},
];

export const pricingQuestions = [
  {'q':'What is a credit?','a':'Credits are used when AI does work for you, such as a chat reply, an image or a reel, and are counted from what the AI really cost. A chat reply is a fraction of a credit; a reel costs more. Ideas and captions do not use credits.'},
  {'q':'What happens if I run out of credits?','a':'New AI work pauses until you have credits again. Paid plans can top up from Settings or move to a higher plan, and your scheduled posts stay in place.'},
  {'q':'Are prices inclusive of GST?','a':'No. Prices are before 18% GST, which is added at checkout.'},
  {'q':'Can I change or cancel my plan later?','a':'Each payment covers 30 days and nothing renews automatically. You can move to a higher plan at any time, and it starts straight away. To move to a lower plan, buy it after your current period ends. If you do not pay again, your account moves to Free. Payments already made are covered in our [[terms|terms of service]].'},
  {'q':'Which payment methods can I use?','a':'UPI, debit and credit cards, and net banking, all in Indian rupees.'},
];
