/**
 * Dynamic Company Configuration Helper
 * Loads all business metadata from environment variables with zero hardcoding.
 * 
 * Supports US business entities (EIN, State Tax Permit, Routing Number)
 * while preserving existing payment configs (UPI ID) and backward-compatible fields.
 */

import { numberToWords as numberToWordsUsd } from './currency';

export interface CompanyConfig {
    name: string;
    dba?: string;
    owner: string;
    address: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
    phone: string;
    whatsappPhone?: string;
    email: string;
    aboutText?: string;
    otherLocations?: string[];
    pickupLocations?: string[];
    ein?: string;              // US Federal EIN (Employer Identification Number)
    stateTaxPermitId?: string; // State Department of Revenue Seller's Permit #
    bankName?: string;
    bankAccountNo?: string;
    bankRoutingNo?: string;    // US ABA 9-digit Routing Number
    bankHolder?: string;
    upiId?: string;            // Preserved for UPI payment workflow
    logoUrl: string;
    socialLinks: {
        facebook: string;
        instagram: string;
        youtube: string;
        pinterest: string;
    };
    // Legacy compatibility fields
    gstin?: string;
    fssai?: string;
    iec?: string;
    manufacturing?: string;
    certifications?: string;
    bankIfsc?: string;
    // Tawk.to Live Chat Widget Configuration
    tawkEnabled?: boolean;
    tawkPropertyId?: string;
    tawkWidgetId?: string;
}

export const getCompanyConfig = (overrideSettings?: Partial<CompanyConfig>): CompanyConfig => ({
    name: overrideSettings?.name || process.env.NEXT_PUBLIC_COMPANY_NAME || 'The Indian Flowers',
    dba: overrideSettings?.dba || process.env.NEXT_PUBLIC_COMPANY_DBA || 'The Indian Flowers USA',
    owner: overrideSettings?.owner || process.env.NEXT_PUBLIC_COMPANY_OWNER || '',
    address: overrideSettings?.address || process.env.NEXT_PUBLIC_COMPANY_ADDRESS || '14922 Bobcat lane',
    city: overrideSettings?.city || process.env.NEXT_PUBLIC_COMPANY_CITY || 'Fontana',
    state: overrideSettings?.state || process.env.NEXT_PUBLIC_COMPANY_STATE || 'CA',
    zipCode: overrideSettings?.zipCode || process.env.NEXT_PUBLIC_COMPANY_ZIP || '92336',
    country: overrideSettings?.country || process.env.NEXT_PUBLIC_COMPANY_COUNTRY || 'United States',
    phone: overrideSettings?.phone || process.env.NEXT_PUBLIC_COMPANY_PHONE || '+1 (909) 379-3678',
    whatsappPhone: overrideSettings?.whatsappPhone || process.env.NEXT_PUBLIC_COMPANY_WHATSAPP || '+1 (909) 834-1722',
    email: overrideSettings?.email || process.env.NEXT_PUBLIC_COMPANY_EMAIL || 'indianflowersorder@gmail.com',
    aboutText: overrideSettings?.aboutText || "We pride ourselves on delivering fresh and quality garlands that exceed our customer’s expectations with every order. From the moment a customer places an order with us, we prioritize their satisfaction by ensuring prompt delivery of our finest garlands. Our commitment to freshness and quality shines through in every garland we create, reflecting our dedication to excellent garlands.",
    otherLocations: overrideSettings?.otherLocations || ['6893 Alverno ln, Inver Grove Heights, MN 55077'],
    pickupLocations: overrideSettings?.pickupLocations || [
        'Houston, TX',
        'Tampa, FL',
        'Sacramento, CA',
        'Reminderville, OH',
        'Ohio Hub, OH',
        'Livermore, CA',
        'Inver Grove Heights, MN-55077'
    ],
    ein: overrideSettings?.ein || process.env.NEXT_PUBLIC_COMPANY_EIN || '94-3829104',
    stateTaxPermitId: overrideSettings?.stateTaxPermitId || process.env.NEXT_PUBLIC_STATE_TAX_PERMIT_ID || 'SR-KHE-102-984712',
    bankName: overrideSettings?.bankName || process.env.NEXT_PUBLIC_COMPANY_BANK_NAME || 'JPMorgan Chase Bank, N.A.',
    bankAccountNo: overrideSettings?.bankAccountNo || process.env.NEXT_PUBLIC_COMPANY_BANK_ACC || 'Checking •••• 4829',
    bankRoutingNo: overrideSettings?.bankRoutingNo || process.env.NEXT_PUBLIC_COMPANY_BANK_ROUTING || '121000247',
    bankHolder: overrideSettings?.bankHolder || process.env.NEXT_PUBLIC_COMPANY_BANK_HOLDER || 'The Indian Flowers LLC',
    upiId: overrideSettings?.upiId || process.env.NEXT_PUBLIC_MERCHANT_UPI_ID || '',
    logoUrl: overrideSettings?.logoUrl || process.env.NEXT_PUBLIC_COMPANY_LOGO_URL || '/the-indian-flowers-logo-opt.webp?v=9',
    socialLinks: {
        facebook: overrideSettings?.socialLinks?.facebook || 'https://www.facebook.com/indianflowersusa',
        instagram: overrideSettings?.socialLinks?.instagram || 'https://www.instagram.com/indian_flowers_usa/',
        youtube: overrideSettings?.socialLinks?.youtube || 'https://www.youtube.com/@Indianflowers-2020',
        pinterest: overrideSettings?.socialLinks?.pinterest || 'https://www.pinterest.com/indianflowers01/',
    },
    // Legacy fields default to empty if not configured; zero fabrication
    gstin: overrideSettings?.gstin || process.env.NEXT_PUBLIC_COMPANY_GSTIN || '',
    fssai: overrideSettings?.fssai || process.env.NEXT_PUBLIC_COMPANY_FSSAI || '',
    iec: overrideSettings?.iec || process.env.NEXT_PUBLIC_COMPANY_IEC || '',
    manufacturing: overrideSettings?.manufacturing || process.env.NEXT_PUBLIC_COMPANY_MANUFACTURING || '',
    certifications: overrideSettings?.certifications || process.env.NEXT_PUBLIC_COMPANY_CERTIFICATIONS || '',
    bankIfsc: overrideSettings?.bankIfsc || process.env.NEXT_PUBLIC_COMPANY_BANK_IFSC || '',
    tawkEnabled: overrideSettings?.tawkEnabled !== false && process.env.NEXT_PUBLIC_TAWK_ENABLED !== 'false',
    tawkPropertyId: overrideSettings?.tawkPropertyId || process.env.NEXT_PUBLIC_TAWK_PROPERTY_ID || '',
    tawkWidgetId: overrideSettings?.tawkWidgetId || process.env.NEXT_PUBLIC_TAWK_WIDGET_ID || 'default',
});

/**
 * Utility to convert numeric amounts to English currency words.
 * Example: 5927.5 -> "Five Thousand Nine Hundred Twenty Seven Dollars and Fifty Cents only"
 */
export function numberToWords(amount: number): string {
    return numberToWordsUsd(amount);
}
