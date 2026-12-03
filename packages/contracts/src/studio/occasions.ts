// Occasions and seasons that marketing in India plans around (docs/DAILY_IDEAS.md). Data, not AI:
// the ideas task may only cite an occasion from this list, so it can never invent a festival.

export interface Occasion {
  id: string;
  name: string;
  // YYYY-MM-DD, the brand's local date.
  date: string;
  // What it means for a business, for the ideas prompt.
  note: string;
}

export interface Season {
  id: string;
  name: string;
  note: string;
}

// Same date every year.
const FIXED: { id: string; name: string; month: number; day: number; note: string }[] = [
  { id: 'new-year', name: 'New Year', month: 1, day: 1, note: 'Fresh starts, resolutions, new-year offers.' },
  { id: 'lohri', name: 'Lohri', month: 1, day: 13, note: 'Punjabi harvest festival: bonfires, sweets, gifting.' },
  { id: 'makar-sankranti', name: 'Makar Sankranti and Pongal', month: 1, day: 14, note: 'Harvest festival across India: til-gud, kites, family meals.' },
  { id: 'republic-day', name: 'Republic Day', month: 1, day: 26, note: 'National pride; long-weekend sales.' },
  { id: 'valentines-day', name: "Valentine's Day", month: 2, day: 14, note: 'Gifting for partners, couples, self-love.' },
  { id: 'womens-day', name: "International Women's Day", month: 3, day: 8, note: 'Celebrating women customers, founders and staff.' },
  { id: 'baisakhi', name: 'Baisakhi', month: 4, day: 14, note: 'Harvest new year in Punjab and North India.' },
  { id: 'independence-day', name: 'Independence Day', month: 8, day: 15, note: 'National pride; freedom sales; made-in-India stories.' },
  { id: 'teachers-day', name: "Teachers' Day", month: 9, day: 5, note: 'Thanking teachers; gifts from students and parents.' },
  { id: 'gandhi-jayanti', name: 'Gandhi Jayanti', month: 10, day: 2, note: 'National holiday; simplicity, khadi, local makers.' },
  { id: 'childrens-day', name: "Children's Day", month: 11, day: 14, note: 'Kids, families, treats and school moments.' },
  { id: 'christmas', name: 'Christmas', month: 12, day: 25, note: 'Gifting, cakes and plum cake, year-end celebrations.' },
  { id: 'new-years-eve', name: "New Year's Eve", month: 12, day: 31, note: 'Parties, year in review, last offers of the year.' },
];

// Lunar and religious dates move every year. Each year's dates are checked against a panchang
// before they are added here.
const DATED: Occasion[] = [
  { id: 'vasant-panchami', name: 'Vasant Panchami', date: '2027-02-11', note: 'Spring, yellow, Saraswati puja; students and learning.' },
  { id: 'maha-shivratri', name: 'Maha Shivratri', date: '2027-03-06', note: 'Fasting and night prayers; fasting-friendly food.' },
  { id: 'eid-al-fitr', name: 'Eid al-Fitr', date: '2027-03-10', note: 'End of Ramadan: feasts, sweets, new clothes, gifting.' },
  { id: 'holi', name: 'Holi', date: '2027-03-22', note: 'Colours, gujiya and thandai, skin and hair care, parties.' },
  { id: 'gudi-padwa', name: 'Gudi Padwa and Ugadi', date: '2027-04-07', note: 'New year in Maharashtra and the South: new purchases.' },
  { id: 'ram-navami', name: 'Ram Navami', date: '2027-04-15', note: 'Prayers and fasting in many homes.' },
  { id: 'eid-al-adha', name: 'Eid al-Adha', date: '2027-05-17', note: 'Feasts, family gatherings, gifting.' },
  { id: 'raksha-bandhan', name: 'Raksha Bandhan', date: '2027-08-17', note: 'Rakhi gifting between siblings; sweets and hampers.' },
  { id: 'janmashtami', name: 'Janmashtami', date: '2027-08-25', note: 'Krishna celebrations; makhan and sweets; kids dressing up.' },
  { id: 'ganesh-chaturthi', name: 'Ganesh Chaturthi', date: '2027-09-04', note: 'Ten days of Ganpati: modak, decor, family visits.' },
  { id: 'navratri', name: 'Navratri begins', date: '2027-09-30', note: 'Nine nights: garba, fasting food, festive wear.' },
  { id: 'dussehra', name: 'Dussehra', date: '2027-10-09', note: 'Victory of good; auspicious day for new purchases.' },
  { id: 'karwa-chauth', name: 'Karwa Chauth', date: '2027-10-18', note: 'Married women fast; gifting, mehendi, festive looks.' },
  { id: 'dhanteras', name: 'Dhanteras', date: '2027-10-27', note: 'Auspicious buying: gold, utensils, electronics.' },
  { id: 'diwali', name: 'Diwali', date: '2027-10-29', note: 'Biggest festival of the year: gifting, sweets, decor, offers.' },
  { id: 'bhai-dooj', name: 'Bhai Dooj', date: '2027-10-31', note: 'Sibling gifting after Diwali.' },
  { id: 'chhath', name: 'Chhath Puja', date: '2027-11-04', note: 'Sun worship in Bihar and UP; thekua and offerings.' },
  { id: 'guru-nanak-jayanti', name: 'Guru Nanak Jayanti', date: '2027-11-14', note: 'Gurpurab: prayers, langar, community.' },
];

// Month ranges, inclusive. A season can wrap the year end (November to February).
const SEASONS: { id: string; name: string; from: number; to: number; note: string }[] = [
  { id: 'winter', name: 'Winter', from: 12, to: 2, note: 'Cold weather: warm food, woollens, skin care, immunity.' },
  { id: 'wedding-season', name: 'Wedding season', from: 11, to: 2, note: 'Weddings and gifting: outfits, jewellery, sweets, beauty.' },
  { id: 'exam-season', name: 'Exam season', from: 2, to: 3, note: 'Board exams: students, parents, focus and energy.' },
  { id: 'summer', name: 'Summer', from: 4, to: 6, note: 'Heat: cool drinks, sun care, light clothes, holidays.' },
  { id: 'monsoon', name: 'Monsoon', from: 7, to: 9, note: 'Rain: chai and snacks, hygiene, home delivery.' },
  { id: 'festive-season', name: 'Festive season', from: 9, to: 11, note: 'Navratri to Diwali: the biggest buying months.' },
];

const iso = (date: Date) => date.toISOString().slice(0, 10);

function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return iso(date);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

// Occasions from `today` (YYYY-MM-DD) up to `withinDays` ahead, soonest first.
export function upcomingOccasions(today: string, withinDays: number): Occasion[] {
  const end = addDays(today, withinDays);
  const year = Number(today.slice(0, 4));
  const fixed = [year, year + 1].flatMap((y) =>
    FIXED.map((o) => ({
      id: `${o.id}-${y}`,
      name: o.name,
      date: `${y}-${String(o.month).padStart(2, '0')}-${String(o.day).padStart(2, '0')}`,
      note: o.note,
    })),
  );
  return [...fixed, ...DATED]
    .filter((o) => o.date >= today && o.date <= end)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function currentSeasons(today: string): Season[] {
  const month = Number(today.slice(5, 7));
  return SEASONS.filter((s) => (s.from <= s.to ? month >= s.from && month <= s.to : month >= s.from || month <= s.to)).map(
    ({ id, name, note }) => ({ id, name, note }),
  );
}

// Salary credits at the start of the month make the first week a buying week.
export function isPayWeek(today: string): boolean {
  return Number(today.slice(8, 10)) <= 7;
}
