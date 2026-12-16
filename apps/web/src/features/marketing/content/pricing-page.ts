// Copy from the approved website design (docs/designs). "[[key|label]]" links to another page.
export const comparison: { group: string; rows: { feature: string; values: (string | boolean)[] }[] }[] = [
  {'group':'Your account','rows':[{'feature':'Brands','values':['1','3','10','25+']},{'feature':'Team seats','values':['1','3','8','20']},{'feature':'Credits every month','values':['300','1,200','3,500','10,000']},{'feature':'Credits pooled across brands','values':[false,false,false,true]}]},
  {'group':'Channels','rows':[{'feature':'Instagram and Facebook','values':[true,true,true,true]},{'feature':'Google Business, LinkedIn, YouTube','values':[false,true,true,true]},{'feature':'WhatsApp and email','values':[false,false,true,true]}]},
  {'group':'Create and publish','rows':[{'feature':'A week of posts, made for you','values':[true,true,true,true]},{'feature':'Create and Calendar','values':[true,true,true,true]},{'feature':'Brand profile','values':[true,true,true,true]},{'feature':'Meta and Google ads','values':[false,true,true,true]},{'feature':'Landing pages','values':[false,false,true,true]}]},
  {'group':'Approvals and automation','rows':[{'feature':'You approve every post first','values':[true,true,true,true]},{'feature':'Team approvals','values':[false,true,true,true]},{'feature':'Autopilot, inside limits you set','values':[false,false,true,true]},{'feature':'Client approvals','values':[false,false,false,true]}]},
  {'group':'Results and replies','rows':[{'feature':'Basic analytics','values':[true,true,true,true]},{'feature':'Weekly AI note','values':[false,true,true,true]},{'feature':'Inbox and AI replies','values':[false,false,true,true]},{'feature':'White-label reports','values':[false,false,false,true]}]},
];

export const pricingQuestions = [
  {'q':'What is a credit?','a':'Credits are how MarketPilot counts the heavier work, like making image posts (4 credits), short reels (20) and product photoshoots (15). Every action shows its cost before you confirm.'},
  {'q':'What happens if I run out of credits?','a':'Nothing is spent without your OK. You can top up from Settings at any time or move to a bigger plan, and your scheduled posts stay in place.'},
  {'q':'Are prices inclusive of GST?','a':'Yes. The prices shown include GST, and every payment comes with a GST invoice for your business.'},
  {'q':'Can I change or cancel my plan later?','a':'Yes. Move up, move down or cancel from Settings, under Plan and billing. See our [[refunds|refund policy]] for the details.'},
  {'q':'How does yearly billing work?','a':'Pay once for the year and get 12 months for the price of 10. Refunds on yearly plans follow our [[refunds|refund policy]].'},
  {'q':'Which payment methods can I use?','a':'UPI, debit and credit cards, and net banking, all in Indian rupees.'},
];
