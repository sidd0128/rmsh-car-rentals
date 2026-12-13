import { NativeModules } from 'react-native';

interface PdfRenderer {
  open(id: string, uri: string): Promise<number>;
  render(id: string, index: number): Promise<string>;
  close(id: string): void;
}

export const androidAgreementPdf: PdfRenderer | null =
  NativeModules.AgreementPdf ?? null;
