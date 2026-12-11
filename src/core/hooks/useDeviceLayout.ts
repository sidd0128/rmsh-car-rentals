import { useWindowDimensions } from 'react-native';
import { getDeviceLayout } from '@core/helpers/deviceLayout';

export const useDeviceLayout = () => {
  const { width, height, fontScale } = useWindowDimensions();
  return getDeviceLayout(width, height, fontScale);
};
