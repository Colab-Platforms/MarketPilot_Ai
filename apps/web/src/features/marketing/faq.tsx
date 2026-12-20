import { FaqSection } from './faq-section';

const questions = [
  {
    q: 'Will it post without asking me?',
    a: 'Not unless you choose that. Every account starts at Suggest, where each post waits for your approval. You can move to Autopilot later, inside limits you set.',
  },
  {
    q: 'Do I need marketing or design skills?',
    a: 'No. If you can check a post on your phone and tap Approve, you can use MarketPilot. It learns your business from your website or Instagram.',
  },
  {
    q: 'Which platforms does it support?',
    a: 'Instagram and Facebook from the start. WhatsApp, Google Business Profile, and Meta and Google ads are coming next.',
  },
  {
    q: 'Does it write in Hindi?',
    a: 'Yes. Posts can be in Hindi, English or a mix of both, with more Indian languages on the way.',
  },
  {
    q: 'How does pricing work?',
    a: 'Each plan includes credits every month, and prices are before 18% GST. Credits are used only when AI does work for you, like a chat reply, an image or a reel, and cost what the AI really used. Chat replies are a fraction of a credit; a reel costs more. You pay in rupees, with UPI, cards or net banking, and get a GST invoice.',
  },
];

export function Faq() {
  return <FaqSection id="faq" title="Questions, answered." questions={questions} className="bg-surface" />;
}
