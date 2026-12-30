import { Platform } from 'react-native';

/** Guidebook palette from the design prototype (mobile/design), light theme. */
export const colors = {
  paper: '#F3F5F2',
  surface: '#FFFFFF',
  surface2: '#EEF1ED',
  ink: '#1A231F',
  inkSoft: '#55605A',
  inkFaint: '#8A938D',
  line: '#E0E4DF',
  pine: '#1A6B5A',
  pineTint: '#E6F1ED',
  brass: '#B8873B',
  scoreHigh: '#B8873B',
  scoreMid: '#317D67',
  scoreLow: '#727B75',
  danger: '#DC2626',
};

export const serif = Platform.select({
  web: '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif',
  ios: 'Georgia',
  default: 'serif',
});
