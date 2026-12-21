import { render } from '@testing-library/react';
import { GarmentArt, parseArt } from '../features/studio/GarmentArt';
import { money } from '../lib/format';

describe('GarmentArt', () => {
  it('parses demo art URLs', () => {
    expect(parseArt('art:kurti:#6E1F2E:ikat')).toEqual({ avatar: false, spec: { garment: 'kurti', color: '#6E1F2E', pattern: 'ikat', view: 'front' } });
    expect(parseArt('art:saree:#111111:border:back')).toMatchObject({ spec: { view: 'back' } });
    expect(parseArt('art:avatar:#123456:K')).toEqual({ avatar: true, color: '#123456', letter: 'K' });
  });

  it('renders different geometry when the neckline or sleeve changes', () => {
    const a = render(<GarmentArt garment="kurti" color="#6E1F2E" neckline="round" sleeve="full" />).container.innerHTML;
    const b = render(<GarmentArt garment="kurti" color="#6E1F2E" neckline="v" sleeve="full" />).container.innerHTML;
    const c = render(<GarmentArt garment="kurti" color="#6E1F2E" neckline="round" sleeve="none" />).container.innerHTML;
    expect(a).not.toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('has an accessible label', () => {
    const { getByRole } = render(<GarmentArt garment="dress" color="#1F5E4A" title="Preview" />);
    expect(getByRole('img', { name: 'Preview' })).toBeInTheDocument();
  });
});

describe('format', () => {
  it('formats paise as rupees', () => {
    expect(money(500000)).toContain('5,000');
  });
});
