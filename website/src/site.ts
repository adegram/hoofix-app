import catalog from './catalog.json';
/** Things to fill in before launch. */
export const SITE = {
  company: import.meta.env.PUBLIC_COMPANY || 'Hoofix', // your registered company name
  email: import.meta.env.PUBLIC_SUPPORT_EMAIL || '',
  appStore: import.meta.env.PUBLIC_APP_STORE_URL || '',
  play: import.meta.env.PUBLIC_PLAY_URL || '',
  feePercent: Number(import.meta.env.PUBLIC_FEE_PERCENT || 10),
  policyDate: '21 December 2026',
};
export const trades = catalog.trades;
export const naira = (n: number) => '₦' + n.toLocaleString('en-NG');
export const look: Record<string, { bg: string; fg: string; sub: string; line: string; room?: string; slug: string; intro: string }> = {
  electric: { bg: '#4A1B46', fg: '#FFFFFF', sub: '#E5D6E3', line: 'Sockets, fans, wiring and lights.', room: 'electric', slug: 'electricians', intro: 'From one dead socket to wiring a new flat. See who is close, what they charge and what other clients say.' },
  hair: { bg: '#F7B7C5', fg: '#1E1420', sub: '#5B2A40', line: 'Braids, wigs and styling at your place.', room: 'hair', slug: 'hairdressers', intro: 'Braids, wash and set, or a wig install without leaving home. Pick your stylist and the time that suits you.' },
  carpenter: { bg: '#FFD3BA', fg: '#1E1420', sub: '#5F3A28', line: 'Doors, shelves, beds and wardrobes.', room: 'carpenter', slug: 'carpenters', intro: 'Loose hinges, new shelves, a bed that needs putting together. Send a photo and get a price.' },
  painter: { bg: '#FF6B2C', fg: '#1E1420', sub: '#3A1410', line: 'One wall or the whole house.', room: 'painter', slug: 'painters', intro: 'One bedroom, the front gate or the whole house. Say what you’d like to pay and compare offers.' },
  plumber: { bg: '#BFE3E0', fg: '#1E1420', sub: '#24504E', line: 'Leaks, blocked drains and new fittings.', room: 'plumber', slug: 'plumbers', intro: 'Leaking taps, blocked drains and new fittings. Post the job now and see who can come today.' },
  ac: { bg: '#2C4A8A', fg: '#FFFFFF', sub: '#D9E3F8', line: 'Servicing, gas and new units.', room: 'ac', slug: 'ac-repairers', intro: 'Servicing, gas refills and new units, from people who do it every day.' },
  tailor: { bg: '#FFE9BF', fg: '#1E1420', sub: '#5C4412', line: 'Adjustments, gowns and native wear.', slug: 'tailors', intro: 'A quick adjustment or a full outfit for the wedding. Find a tailor near you.' },
  tiler: { bg: '#D3E2B8', fg: '#1E1420', sub: '#3A4A20', line: 'Floors, bathrooms and broken tiles.', slug: 'tilers', intro: 'Five broken tiles or a whole bathroom. Get a price before anyone starts.' },
};
