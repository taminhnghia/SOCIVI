import QRCode from "qrcode";

export interface VietBankOption {
  bin: string;
  shortName: string;
  fullName: string;
}

export const VIETNAM_BANKS: VietBankOption[] = [
  { bin: "970436", shortName: "VCB", fullName: "Vietcombank (Ngoại thương)" },
  { bin: "970407", shortName: "TCB", fullName: "Techcombank (Kỹ thương)" },
  { bin: "970422", shortName: "MB", fullName: "MB Bank (Quân đội)" },
  { bin: "970416", shortName: "ACB", fullName: "ACB (Á Châu)" },
  { bin: "970418", shortName: "BIDV", fullName: "BIDV (Đầu tư & Phát triển)" },
  { bin: "970415", shortName: "VTB", fullName: "VietinBank (Công thương)" },
  { bin: "970423", shortName: "TPB", fullName: "TPBank (Tiên Phong)" },
  { bin: "970432", shortName: "VPB", fullName: "VPBank (Việt Nam Thịnh Vượng)" },
  { bin: "970403", shortName: "STB", fullName: "Sacombank (Sài Gòn Thương Tín)" },
  { bin: "970405", shortName: "AGR", fullName: "Agribank (NN & PTNT)" },
  { bin: "970441", shortName: "VIB", fullName: "VIB (Quốc tế)" },
  { bin: "970437", shortName: "HDB", fullName: "HDBank (Phát triển TP.HCM)" },
];

export interface BankVietQrConfig {
  bankBin: string;
  bankShortName: string;
  accountNo: string;
  accountName: string;
}

const VIETQR_STORAGE_KEY = "socialflow_bank_vietqr_v1";

export const DEFAULT_VIETQR_CONFIG: BankVietQrConfig = {
  bankBin: "970407",
  bankShortName: "TCB",
  accountNo: "19038888999901",
  accountName: "CONG TY TNHH ROAR COFFEE VIETNAM",
};

export function loadBankVietQrConfig(): BankVietQrConfig {
  if (typeof window === "undefined") return DEFAULT_VIETQR_CONFIG;
  try {
    const raw = window.localStorage.getItem(VIETQR_STORAGE_KEY);
    if (!raw) return DEFAULT_VIETQR_CONFIG;
    const parsed = JSON.parse(raw) as Partial<BankVietQrConfig>;
    return {
      bankBin: /^\d{6}$/.test(String(parsed.bankBin || ""))
        ? String(parsed.bankBin)
        : DEFAULT_VIETQR_CONFIG.bankBin,
      bankShortName: String(parsed.bankShortName || DEFAULT_VIETQR_CONFIG.bankShortName).slice(0, 16),
      accountNo: String(parsed.accountNo || DEFAULT_VIETQR_CONFIG.accountNo)
        .replace(/[^A-Za-z0-9]/g, "")
        .slice(0, 24),
      accountName: String(parsed.accountName || DEFAULT_VIETQR_CONFIG.accountName)
        .trim()
        .slice(0, 64),
    };
  } catch {
    return DEFAULT_VIETQR_CONFIG;
  }
}

export function saveBankVietQrConfig(cfg: BankVietQrConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(VIETQR_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage quota errors
  }
}

function tlv(tag: string, value: string): string {
  const len = String(value.length).padStart(2, "0");
  return `${tag}${len}${value}`;
}

function crc16CcittFalse(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i += 1) {
    crc ^= input.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function sanitizeAsciiNote(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^A-Za-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 50);
}

/**
 * Generates an official NAPAS 247 / EMVCo VietQR payload string (works offline across all VN banking apps).
 */
export function buildVietQrPayload(
  cfg: BankVietQrConfig,
  amountVnd: number,
  description: string,
): string {
  const cleanBin = cfg.bankBin.replace(/\D/g, "").slice(0, 6) || "970407";
  const cleanAccount = cfg.accountNo.replace(/[^A-Za-z0-9]/g, "").slice(0, 24) || "19038888999901";
  const cleanAmount = Math.max(0, Math.round(amountVnd));
  const cleanDesc = sanitizeAsciiNote(description);

  // Tag 38: Merchant Account Information (NAPAS VietQR)
  const beneficiary = tlv("00", cleanBin) + tlv("01", cleanAccount);
  const merchantAccountInfo =
    tlv("00", "A000000727") + tlv("01", beneficiary) + tlv("02", "QRIBFTTA");

  const segments: string[] = [
    tlv("00", "01"), // Payload Format Indicator
    tlv("01", cleanAmount > 0 ? "12" : "11"), // 12 = dynamic amount, 11 = static
    tlv("38", merchantAccountInfo),
    tlv("53", "704"), // VND ISO 4217
  ];

  if (cleanAmount > 0) {
    segments.push(tlv("54", String(cleanAmount)));
  }

  segments.push(tlv("58", "VN"));

  if (cleanDesc) {
    segments.push(tlv("62", tlv("08", cleanDesc)));
  }

  const bodyWithoutCrc = `${segments.join("")}6304`;
  const crc = crc16CcittFalse(bodyWithoutCrc);
  return `${bodyWithoutCrc}${crc}`;
}

export async function renderVietQrDataUrl(params: {
  cfg?: BankVietQrConfig;
  amountVnd: number;
  description: string;
  width?: number;
}): Promise<{ payload: string; dataUrl: string; cfg: BankVietQrConfig }> {
  const cfg = params.cfg || loadBankVietQrConfig();
  const payload = buildVietQrPayload(cfg, params.amountVnd, params.description);
  const dataUrl = await QRCode.toDataURL(payload, {
    width: params.width || 280,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#0F172A", light: "#FFFFFF" },
  });
  return { payload, dataUrl, cfg };
}
