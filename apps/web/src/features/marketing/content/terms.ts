import type { LegalDocument } from './legal-types';

export const terms: LegalDocument = {
  eyebrow: 'Terms of service',
  title: 'The terms for using MarketPilot',
  description: 'The rules for using MarketPilot, in plain language. By creating an account or using the service you agree to them.',
  sections: [
    {
      id: 'service',
      heading: 'The service',
      body: [
        'MarketPilot is an AI marketing assistant. It plans, writes and, with your approval, publishes social media posts for your business. We may improve, change or retire features, and we will give notice of changes that matter to you.',
      ],
    },
    {
      id: 'account',
      heading: 'Your account',
      body: [
        [
          'You must be 18 or older and able to enter a contract, or be acting for a business that is.',
          'Give accurate details and keep your sign-in safe. You are responsible for what happens under your account, including what your team members do.',
          'If you use MarketPilot for a client, you confirm you have the right to manage their accounts and content.',
        ],
      ],
    },
    {
      id: 'content',
      heading: 'Your content and AI output',
      body: [
        'You own your business data and the posts you publish. You give us permission to store, process and display them only to run the service for you.',
        'AI can make mistakes, such as a wrong price, offer or claim. You are responsible for checking a post before you approve it. MarketPilot does not publish a post that has not been approved.',
        'You promise that what you upload and publish is lawful, does not infringe anyone’s rights, and is not misleading, hateful or harmful.',
      ],
    },
    {
      id: 'platforms',
      heading: 'Instagram, Facebook and other platforms',
      body: [
        'Publishing runs through Meta. You must follow Meta’s terms and policies, and your accounts stay subject to them. Meta may limit, reject or remove a post or account, and we are not responsible for what Meta does. You can disconnect your accounts at any time in Settings.',
      ],
    },
    {
      id: 'payments',
      heading: 'Plans, credits and payment',
      body: [
        'Plans, prices and what a credit buys are shown on the [[pricing|pricing page]]. Prices are in Indian rupees. GST is added at checkout. Payments are handled by Cashfree, cover 30 days and do not renew automatically. Credits are used when AI makes something for you, as the pricing page explains. Once a payment is made it is not refunded, including for unused days or credits, except where the law requires it.',
      ],
    },
    {
      id: 'rules',
      heading: 'What you must not do',
      body: [
        [
          'Break the law, or use MarketPilot to send spam, scams or deceptive content.',
          'Try to get into other people’s accounts or data, or disrupt the service.',
          'Copy, resell or reverse-engineer MarketPilot, except where the law allows it.',
          'Use the service to train a competing AI product.',
        ],
        'We may pause or close an account that breaks these rules, and we will say why where we can.',
      ],
    },
    {
      id: 'ending',
      heading: 'Ending your use',
      body: [
        'You can stop at any time and delete your account in Settings, as the [[privacy|privacy policy]] describes. We may suspend or end service if you break these terms or if we have to by law.',
      ],
    },
    {
      id: 'liability',
      heading: 'Our responsibility',
      body: [
        'We work to keep MarketPilot available and accurate, but we provide it “as is”, without a promise that it will be uninterrupted or error-free. To the extent the law allows, we are not liable for indirect or lost profits, and our total liability for a claim is limited to what you paid us in the 12 months before it.',
      ],
    },
    {
      id: 'law',
      heading: 'Governing law',
      body: ['These terms are governed by the laws of India. Courts in India have jurisdiction over any dispute.'],
    },
    {
      id: 'changes',
      heading: 'Changes',
      body: ['We may update these terms. If a change matters, we will tell you before it takes effect. Using MarketPilot after that means you accept it.'],
    },
  ],
};
