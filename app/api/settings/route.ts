import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import connectToDatabase from '@/lib/db';
import Settings, { DEFAULT_DELIVERY_MODES, DEFAULT_PICKUP_HUBS } from '@/models/Settings';
import {
  getOptionalAdminActor,
  requireAdminPermission,
  unauthenticatedResponse,
} from '@/lib/authCheck';
import { hasModulePermission } from '@/lib/adminModules';
import { STORE_CURRENCY, STORE_LOCALE } from '@/lib/currency';
import { recordAdminAudit, redactSensitiveKeys } from '@/lib/adminAudit';

const MASK_SENTINEL = '••••••••';

const SENSITIVE_SETTINGS_FIELDS = [
  'razorpayKeySecret',
  'fedexSecretKey',
  'fedexAuthKey',
  'bankAccountNo',
  'bankRoutingNo',
  'bankHolder',
  'bankName',
  'companyTaxId',
  'stateTaxPermitId',
] as const;

type SensitiveFieldKey = (typeof SENSITIVE_SETTINGS_FIELDS)[number];

function buildPublicSettingsDto(settings: any) {
  return {
    _id: settings._id,
    key: settings.key,
    siteName: settings.siteName,
    tagline: settings.tagline,
    businessName: settings.businessName,
    domain: settings.domain,
    contactEmail: settings.contactEmail,
    contactPhone: settings.contactPhone,
    whatsappPhone: settings.whatsappPhone,
    currency: settings.currency,
    locale: settings.locale,
    timezone: settings.timezone,
    theme: settings.theme,
    logoDataUrl: settings.logoDataUrl,
    faviconDataUrl: settings.faviconDataUrl,
    companyAddress: settings.companyAddress,
    companyCity: settings.companyCity,
    companyState: settings.companyState,
    companyZip: settings.companyZip,
    companyCountry: settings.companyCountry,
    activePaymentGateway: settings.activePaymentGateway,
    enableRazorpay: settings.enableRazorpay,
    razorpayKeyId: settings.razorpayKeyId,
    enableCOD: settings.enableCOD,
    deliveryModes: settings.deliveryModes,
    pickupHubs: settings.pickupHubs,
    loyaltyEnabled: settings.loyaltyEnabled,
    loyaltySpendAmount: settings.loyaltySpendAmount,
    loyaltyPointsEarned: settings.loyaltyPointsEarned,
    loyaltyRedemptionEnabled: settings.loyaltyRedemptionEnabled,
    loyaltyPointsPerDollar: settings.loyaltyPointsPerDollar,
    loyaltyMinPointsToRedeem: settings.loyaltyMinPointsToRedeem,
    loyaltyMaxRedemptionPercent: settings.loyaltyMaxRedemptionPercent,
    fedexEnabled: settings.fedexEnabled,
    fedexEnvironment: settings.fedexEnvironment,
    tawkEnabled: settings.tawkEnabled,
    tawkPropertyId: settings.tawkPropertyId,
    tawkWidgetId: settings.tawkWidgetId,
    gaEnabled: settings.gaEnabled !== false,
    gaMeasurementId: settings.gaMeasurementId || 'G-SBXHZ889KH',
    // Keep public DTO free of gateway/bank/tax credentials
    razorpayKeySecret: undefined,
    fedexSecretKey: undefined,
    fedexAuthKey: undefined,
    bankAccountNo: undefined,
    bankRoutingNo: undefined,
    bankHolder: undefined,
    bankName: undefined,
    companyTaxId: undefined,
    stateTaxPermitId: undefined,
  };
}

function buildMaskedAdminSettingsDto(settings: any) {
  const plain = typeof settings?.toObject === 'function' ? settings.toObject() : { ...settings };
  const result: Record<string, any> = { ...plain };

  for (const field of SENSITIVE_SETTINGS_FIELDS) {
    const rawVal = typeof plain[field] === 'string' ? plain[field].trim() : '';
    const hasField = Boolean(rawVal);
    const hasFlagName = `has${field.charAt(0).toUpperCase()}${field.slice(1)}`;
    result[hasFlagName] = hasField;
    result[field] = hasField ? MASK_SENTINEL : '';
  }

  return result;
}

function mapDeliveryModes(rawModes: any[]) {
  return rawModes.map((dm: any, idx: number) => ({
    id: String(dm.id || `dm-${Date.now()}-${idx}`),
    name: String(dm.name || 'Delivery Method').trim().slice(0, 100),
    type: dm.type === 'pickup' ? 'pickup' : 'shipping',
    price: Math.max(0, Number(dm.price) || 0),
    description: String(dm.description || '').trim().slice(0, 300),
    pickupLocation: String(dm.pickupLocation || '').trim().slice(0, 200),
    estimatedDays: String(dm.estimatedDays || '').trim().slice(0, 100),
    active: dm.active !== false,
    order: Number(dm.order ?? idx),
  }));
}

function mapPickupHubs(rawHubs: any[]) {
  return rawHubs.map((hub: any, idx: number) => ({
    id: String(hub.id || `hub-${Date.now()}-${idx}`),
    title: String(hub.title || 'Location Hub').trim().slice(0, 100),
    address: String(hub.address || '').trim().slice(0, 250),
    hours: String(hub.hours || '').trim().slice(0, 100),
    active: hub.active !== false,
    order: Number(hub.order ?? idx),
  }));
}

export async function GET(request: NextRequest) {
  try {
    await connectToDatabase();
    let settings: any = await Settings.findOne({ key: 'global' }).lean();
    if (!settings) {
      const created = await Settings.create({
        key: 'global',
        activePaymentGateway: 'stripe',
        enableRazorpay: true,
        enableCOD: true,
        currency: STORE_CURRENCY,
        locale: STORE_LOCALE,
      });
      settings = created.toObject();
    } else if (settings.currency !== STORE_CURRENCY || settings.locale !== STORE_LOCALE) {
      await Settings.updateOne(
        { key: 'global' },
        { $set: { currency: STORE_CURRENCY, locale: STORE_LOCALE } }
      );
      settings = await Settings.findOne({ key: 'global' }).lean();
    }
    if (!settings.deliveryModes || settings.deliveryModes.length === 0) {
      await Settings.updateOne({ key: 'global' }, { $set: { deliveryModes: DEFAULT_DELIVERY_MODES } });
      settings.deliveryModes = DEFAULT_DELIVERY_MODES;
    }
    if (!settings.pickupHubs || settings.pickupHubs.length === 0) {
      await Settings.updateOne({ key: 'global' }, { $set: { pickupHubs: DEFAULT_PICKUP_HUBS } });
      settings.pickupHubs = DEFAULT_PICKUP_HUBS;
    }

    const actor = await getOptionalAdminActor(request);
    const canViewAdminSettings = Boolean(actor && hasModulePermission(actor, 'settings'));

    return NextResponse.json(
      {
        success: true,
        data: canViewAdminSettings
          ? buildMaskedAdminSettingsDto(settings)
          : buildPublicSettingsDto(settings),
      },
      {
        headers: canViewAdminSettings
          ? {
              Vary: 'Cookie',
              'Cache-Control': 'private, no-store',
            }
          : {
              Vary: 'Cookie',
              'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300',
            },
      }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to fetch settings' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminPermission(request, { anyOf: ['settings', 'cms'] });
    if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();

    const { actor } = auth;
    const hasFullSettingsAccess = hasModulePermission(actor, 'settings');
    const body = await request.json().catch(() => ({}));

    const updateFields: Record<string, any> = {};

    if (!hasFullSettingsAccess) {
      // CMS role may update ONLY deliveryModes and pickupHubs
      const incomingKeys = Object.keys(body || {});
      const disallowedKeys = incomingKeys.filter(
        (k) => k !== 'deliveryModes' && k !== 'pickupHubs'
      );
      if (disallowedKeys.length > 0) {
        return NextResponse.json(
          {
            success: false,
            code: 'RBAC_FORBIDDEN_MODULE',
            message: 'CMS access may update only deliveryModes and pickupHubs.',
            requiredModule: 'settings',
            requestId: actor.requestId,
          },
          { status: 403 }
        );
      }

      if (Array.isArray(body.deliveryModes)) {
        updateFields.deliveryModes = mapDeliveryModes(body.deliveryModes);
      }
      if (Array.isArray(body.pickupHubs)) {
        updateFields.pickupHubs = mapPickupHubs(body.pickupHubs);
      }

      if (Object.keys(updateFields).length === 0) {
        return NextResponse.json(
          { success: false, message: 'No deliveryModes or pickupHubs updates supplied.' },
          { status: 400 }
        );
      }

      await connectToDatabase();
      const updated = await Settings.findOneAndUpdate(
        { key: 'global' },
        { $set: updateFields },
        { new: true, upsert: true }
      ).lean();

      await recordAdminAudit({
        req: request,
        actor,
        action: 'settings.updated',
        module: 'cms',
        targetId: 'global',
        summary: `Updated storefront delivery configuration: ${Object.keys(updateFields).join(', ')}.`,
      });

      try {
        revalidatePath('/');
      } catch {}

      return NextResponse.json({
        success: true,
        data: buildPublicSettingsDto(updated),
      });
    }

    await connectToDatabase();
    const { enableRazorpay, enableCOD, razorpayKeyId } = body;

    if (body.activePaymentGateway === 'stripe' || body.activePaymentGateway === 'razorpay') {
      updateFields.activePaymentGateway = body.activePaymentGateway;
    }
    if (typeof enableRazorpay === 'boolean') updateFields.enableRazorpay = enableRazorpay;
    if (typeof enableCOD === 'boolean') updateFields.enableCOD = enableCOD;
    if (typeof razorpayKeyId === 'string') updateFields.razorpayKeyId = razorpayKeyId.trim();

    // FedEx Web Integration Solutions (WIS) Non-Secret Configuration
    if (typeof body.fedexEnabled === 'boolean') updateFields.fedexEnabled = body.fedexEnabled;
    if (typeof body.fedexAccountNumber === 'string') {
      updateFields.fedexAccountNumber = body.fedexAccountNumber.trim();
    }
    if (typeof body.fedexProductionMeterNumber === 'string') {
      updateFields.fedexProductionMeterNumber = body.fedexProductionMeterNumber.trim();
    }
    if (typeof body.fedexTestMeterNumber === 'string') {
      updateFields.fedexTestMeterNumber = body.fedexTestMeterNumber.trim();
    }
    if (body.fedexEnvironment === 'production' || body.fedexEnvironment === 'test') {
      updateFields.fedexEnvironment = body.fedexEnvironment;
    }
    if (typeof body.fedexOriginZip === 'string') updateFields.fedexOriginZip = body.fedexOriginZip.trim();
    if (typeof body.fedexCompanyName === 'string') updateFields.fedexCompanyName = body.fedexCompanyName.trim();
    if (typeof body.fedexContactName === 'string') updateFields.fedexContactName = body.fedexContactName.trim();
    if (typeof body.fedexEmail === 'string') updateFields.fedexEmail = body.fedexEmail.trim();

    // Tawk.to Live Chat Configuration
    if (typeof body.tawkEnabled === 'boolean') updateFields.tawkEnabled = body.tawkEnabled;
    if (typeof body.tawkPropertyId === 'string') updateFields.tawkPropertyId = body.tawkPropertyId.trim();
    if (typeof body.tawkWidgetId === 'string') updateFields.tawkWidgetId = body.tawkWidgetId.trim();

    // Google Analytics (GA4) Configuration
    if (typeof body.gaEnabled === 'boolean') updateFields.gaEnabled = body.gaEnabled;
    if (typeof body.gaMeasurementId === 'string') updateFields.gaMeasurementId = body.gaMeasurementId.trim();

    if (Array.isArray(body.deliveryModes)) {
      updateFields.deliveryModes = mapDeliveryModes(body.deliveryModes);
    }
    if (Array.isArray(body.pickupHubs)) {
      updateFields.pickupHubs = mapPickupHubs(body.pickupHubs);
    }

    // Loyalty System Configurations
    if (typeof body.loyaltyEnabled === 'boolean') updateFields.loyaltyEnabled = body.loyaltyEnabled;
    if (typeof body.loyaltyRedemptionEnabled === 'boolean') {
      updateFields.loyaltyRedemptionEnabled = body.loyaltyRedemptionEnabled;
    }
    if (body.loyaltySpendAmount !== undefined) {
      updateFields.loyaltySpendAmount = Math.max(1, Number(body.loyaltySpendAmount) || 100);
    }
    if (body.loyaltyPointsEarned !== undefined) {
      updateFields.loyaltyPointsEarned = Math.max(1, Number(body.loyaltyPointsEarned) || 10);
    }
    if (body.loyaltyPointsPerDollar !== undefined) {
      updateFields.loyaltyPointsPerDollar = Math.max(0.1, Number(body.loyaltyPointsPerDollar) || 10);
    }
    if (body.loyaltyMinPointsToRedeem !== undefined) {
      updateFields.loyaltyMinPointsToRedeem = Math.max(0, Number(body.loyaltyMinPointsToRedeem) || 0);
    }
    if (body.loyaltyMaxRedemptionPercent !== undefined) {
      updateFields.loyaltyMaxRedemptionPercent = Math.min(
        100,
        Math.max(1, Number(body.loyaltyMaxRedemptionPercent) || 100)
      );
    }

    const nonSecretCompanyFields = [
      'siteName',
      'tagline',
      'businessName',
      'domain',
      'contactEmail',
      'contactPhone',
      'whatsappPhone',
      'companyAddress',
      'companyCity',
      'companyState',
      'companyZip',
      'companyCountry',
      'logoDataUrl',
      'faviconDataUrl',
      'timezone',
    ];
    for (const field of nonSecretCompanyFields) {
      if (typeof body[field] === 'string') {
        const limit =
          field === 'logoDataUrl' || field === 'faviconDataUrl'
            ? 1000000
            : field === 'tagline'
            ? 180
            : 254;
        updateFields[field] = body[field].trim().slice(0, limit);
      }
    }

    // Preserve DB secrets whenever omitted or exact sentinel `'••••••••'`; allow explicit clear on `""`
    for (const secretField of SENSITIVE_SETTINGS_FIELDS as readonly SensitiveFieldKey[]) {
      if (typeof body[secretField] === 'string') {
        const trimmed = body[secretField].trim();
        if (trimmed !== MASK_SENTINEL) {
          updateFields[secretField] = trimmed.slice(0, 254);
        }
      }
    }

    const settings = await Settings.findOneAndUpdate(
      { key: 'global' },
      { $set: updateFields },
      { new: true, upsert: true }
    );

    const safeUpdatedKeys = redactSensitiveKeys(Object.keys(updateFields));
    const touchedSecretCount = Object.keys(updateFields).filter((k) =>
      (SENSITIVE_SETTINGS_FIELDS as readonly string[]).includes(k)
    ).length;

    await recordAdminAudit({
      req: request,
      actor,
      action: 'settings.updated',
      module: 'settings',
      targetId: 'global',
      summary: `Updated store settings fields: ${safeUpdatedKeys.join(', ') || 'none'}${
        touchedSecretCount > 0 ? ` (+${touchedSecretCount} credential fields)` : ''
      }.`,
    });

    try {
      revalidatePath('/');
    } catch {}

    return NextResponse.json({
      success: true,
      data: buildMaskedAdminSettingsDto(settings),
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to update settings' },
      { status: 500 }
    );
  }
}
