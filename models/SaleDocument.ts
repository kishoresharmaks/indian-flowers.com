import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ISaleDocItem {
  productId: string;
  name: string;
  variantName?: string;
  price: number;
  quantity: number;
  isTaxable?: boolean;
  taxCode?: string;
  taxRate?: number;
  lineTax?: number;
  gst?: number;
  lineSubtotal: number;
  lineGst?: number;
  lineTotal: number;
}

export interface ISaleDocRevision {
  revisionNumber: number;
  revisedAt: Date;
  revisedBy?: string;
  reason: string;
  previousTotal: number;
  newTotal: number;
  snapshot: {
    items: ISaleDocItem[];
    subtotal: number;
    totalTax?: number;
    totalGst?: number;
    discountAmount?: number;
    grandTotal: number;
    paidAmount?: number;
    balanceAmount?: number;
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    billingAddress?: string;
    notes?: string;
  };
  changeSummary?: string;
}

export interface ISaleDocument extends Document {
  docType: 'SALE_INVOICE' | 'QUOTATION' | 'PROFORMA' | 'SALE_ORDER' | 'SALE_RETURN';
  docNumber: string;
  partyId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  billingAddress?: string;
  items: ISaleDocItem[];
  subtotal: number;
  totalTax?: number;
  totalGst?: number;
  taxSnapshot?: any;
  discountType?: 'FLAT' | 'PERCENTAGE';
  discountValue?: number;
  discountAmount?: number;
  grandTotal: number;
  paidAmount: number;
  balanceAmount: number;
  paymentMethod?: 'CASH' | 'RAZORPAY' | 'CREDIT_CARD' | 'CreditCard' | 'BANK_TRANSFER' | 'CHEQUE' | 'CREDIT' | 'UPI';
  paymentStatus: 'Pending' | 'Partial' | 'Paid';
  status: 'Draft' | 'Active' | 'Converted' | 'Completed' | 'Cancelled';
  convertedToDocId?: string;
  notes?: string;
  revision?: number;
  revisions?: ISaleDocRevision[];
  isFinalized?: boolean;
  createdBy?: string;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const SaleDocItemSchema = new Schema({
  productId: { type: String, required: true },
  name: { type: String, required: true },
  variantName: { type: String, default: '' },
  price: { type: Number, required: true },
  quantity: { type: Number, required: true, min: 1 },
  isTaxable: { type: Boolean, default: true },
  taxCode: { type: String, default: '' },
  taxRate: { type: Number, default: 0 },
  lineTax: { type: Number, default: 0 },
  gst: { type: Number, default: 0 },
  lineSubtotal: { type: Number, required: true },
  lineGst: { type: Number, default: 0 },
  lineTotal: { type: Number, required: true },
});

const SaleDocRevisionSchema = new Schema({
  revisionNumber: { type: Number, required: true },
  revisedAt: { type: Date, default: Date.now },
  revisedBy: { type: String, default: 'Admin' },
  reason: { type: String, default: 'Document updated' },
  previousTotal: { type: Number, required: true },
  newTotal: { type: Number, required: true },
  snapshot: { type: Schema.Types.Mixed, required: true },
  changeSummary: { type: String, default: '' },
});

const SaleDocumentSchema: Schema = new Schema(
  {
    docType: {
      type: String,
      enum: ['SALE_INVOICE', 'QUOTATION', 'PROFORMA', 'SALE_ORDER', 'SALE_RETURN'],
      required: true,
      index: true,
    },
    docNumber: { type: String, required: true, unique: true },
    partyId: { type: String, default: '' },
    customerName: { type: String, required: true, trim: true },
    customerPhone: { type: String, required: true, trim: true },
    customerEmail: { type: String, default: '', trim: true },
    billingAddress: { type: String, default: '' },
    items: [SaleDocItemSchema],
    subtotal: { type: Number, required: true },
    totalTax: { type: Number, default: 0 },
    totalGst: { type: Number, default: 0 },
    taxSnapshot: { type: Schema.Types.Mixed },
    discountType: { type: String, enum: ['FLAT', 'PERCENTAGE'], default: 'FLAT' },
    discountValue: { type: Number, default: 0 },
    discountAmount: { type: Number, default: 0 },
    grandTotal: { type: Number, required: true },
    paidAmount: { type: Number, default: 0 },
    balanceAmount: { type: Number, required: true },
    paymentMethod: {
      type: String,
      enum: ['CASH', 'RAZORPAY', 'CREDIT_CARD', 'CreditCard', 'BANK_TRANSFER', 'CHEQUE', 'CREDIT', 'UPI'],
      default: 'CASH',
    },
    paymentStatus: {
      type: String,
      enum: ['Pending', 'Partial', 'Paid'],
      default: 'Pending',
    },
    status: {
      type: String,
      enum: ['Draft', 'Active', 'Converted', 'Completed', 'Cancelled'],
      default: 'Active',
    },
    convertedToDocId: { type: String, default: '' },
    notes: { type: String, default: '' },
    revision: { type: Number, default: 0 },
    revisions: [SaleDocRevisionSchema],
    isFinalized: { type: Boolean, default: false },
    createdBy: { type: String, default: '' },
    updatedBy: { type: String, default: '' },
  },
  { timestamps: true }
);

SaleDocumentSchema.index({ createdAt: -1 });
SaleDocumentSchema.index({ docType: 1, createdAt: -1 });

const SaleDocument: Model<ISaleDocument> =
  mongoose.models.SaleDocument || mongoose.model<ISaleDocument>('SaleDocument', SaleDocumentSchema);

export default SaleDocument;
